"""Keep the words that make the structure of a request and put a numbered placeholder where a name or any
other unknown word stands: the first name of the message is 1, the next 2, and the same name has the same
number wherever it comes back, in the message, on the drawing and in the history. The structure words are
found in the data: every word of the written requests outside their name slots. The reading and the text
stay as they are, so a tool still reads the real name from the wire the policy points at.
usage: placeholder.py FOLDER     checks the arithmetic against one pack and prints examples
       placeholder.py --write    writes the structure words to tests/lineage/simulation/starts162/structure-words.json"""
from collections import Counter
from pathlib import Path
import hashlib, json, re, sys
import numpy as np
M = 0xffffffff
batch = Path(__file__).resolve().parents[4]/'sop-llm-dataset/datasets/common/simulation/batches/starts162/authored'
part = lambda p: int(hashlib.sha256(p.encode()).hexdigest()[:8], 16)
def seed(t):
    h = 2166136261
    for c in t.encode(): h = ((h ^ c)*16777619) & M
    return h or 1
WORD = re.compile(r"[A-Za-z0-9]+(?:[-'’][A-Za-z0-9]+)*")
def structure(least=3):
    """Words that come back in at least three different written requests, outside the name slots. A word met once
    or twice is as much an accident of one sentence as a name is. One request in twelve is kept apart for testing."""
    seen = Counter()
    for f in sorted(batch.glob('*.jsonl')):
        for l in f.open():
            r = json.loads(l)
            if part('starts162-'+r['id']) % 12 == 0: continue
            text = ' '.join([r['text']] if 'text' in r else [s['text'] for t in r['turns'] for s in t])
            seen.update({w.lower() for w in WORD.findall(re.sub(r'\{[A-H]\}', ' ', text)) if not re.search(r'\d', w)})
    return {w for w, n in seen.items() if n >= least}
def bits(ids):
    # The fixed code of an identifier, as in models/common/encoder.mjs: 32 words of 32 bits, as +1 and -1.
    ids = np.asarray(ids, np.uint64)[:, None]; j = np.arange(1, 33, dtype=np.uint64)[None]
    u = (ids ^ ((j*0x9e3779b9) & M)) & M
    u = ((u ^ (u >> 16))*0x7feb352d) & M
    u = ((u ^ (u >> 15))*0x846ca68b) & M
    w = u ^ (u >> 16)
    return (((w[:, :, None] >> np.arange(32, dtype=np.uint64)) & 1).astype(np.int16)*2-1).reshape(len(ids), 1024)
def roles():
    """Names of the roles that carry words of a request or of the drawing: the slots of the syntax reading,
    the text of a value the policy can point at, and the label of a node as stored and as shown."""
    names = {}
    kinds = [('syntax.'+t, k) for t in ('clause', 'nominal', 'relation', 'coordination')
             for k in ('verb', 'head', 'dependent', 'marker', 'conjunction', 'modifier', 'discourse', 'auxiliary', 'negation')]
    kinds += [('vm.value', 'text'), ('draw.node', 'label'), ('draw.view', 'label')]
    for t, k in kinds:
        for n in range(16):
            role = json.dumps([t, k, 'str', n], separators=(',', ':')); names[seed('r'+role)] = role
    return names
VALUE = seed('rvalue')      # every literal is also stored once more under the shared role "value", right after its own role
def texts(rows):
    known = {}
    def add(t): known.setdefault(seed('v'+t), t)
    for r in rows:
        for say in [r['say'], *[h['say'] for h in r['history']], r.get('reply') or '']:
            w = say.split()
            for a in range(len(w)):
                for b in range(a+1, min(len(w), a+7)+1):
                    t = ' '.join(w[a:b])
                    for x in {t, t.strip('.,;:!?"“”()'), t.rstrip('.,;:!?')}: add(x)
        for o in r['scene']['objects']+r['after']['objects']:
            if o.get('label'): add(o['label'])
    return known
MOST = 32       # placeholders; a message with more names shares the last one
def numbers(row, words):
    """Number per unknown word. Unknown words that follow each other with nothing between them are one name."""
    number, last = {}, [0]
    def read(text):
        run, end = None, 0
        for m in WORD.finditer(text):
            k = m[0].lower()
            if text[end:m.start()].strip() or k in words: run = None
            end = m.end()
            if k in words: continue
            if k not in number:
                if run is None: last[0] += 1; run = last[0]
                number[k] = min(run, MOST)
            else: run = number[k]
    read(row['say'])
    for o in row['scene']['objects']:
        if o.get('label'): read(o['label'])
    for h in row['history']: read(h['say'])
    for o in row['after']['objects']:
        if o.get('label'): read(o['label'])
    return number
def rewrite(text, number, words):
    return WORD.sub(lambda m: m[0] if m[0].lower() in words else 'P%d' % number.get(m[0].lower(), MOST), text)
def candidates(atoms, known, words, named):
    """Atoms that hold text with an unknown word, by table entry: (atom, the text, whether the shared copy follows)."""
    found = {}
    unknown = {}
    for n in np.flatnonzero(np.isin(atoms[:, 0], np.fromiter(named, np.uint32, len(named)))):
        v = int(atoms[n, 1])
        if v not in known: continue
        if v not in unknown: unknown[v] = any(w.lower() not in words for w in WORD.findall(known[v]))
        if unknown[v]: found[int(n)] = (known[v], n+1 < len(atoms) and int(atoms[n+1, 0]) == VALUE and int(atoms[n+1, 1]) == v)
    return found
def number(z, b, rows, order, words, named, bins):
    """Rewrite one pack. z: atoms, sizes, vectors, terms of input4.npz. b: wire, starts, lens, sizes, types, offset, edges.
    rows: the source rows by id. order: the ids in pack order. Returns the new arrays; rows share an entry when their
    wire and their numbering are the same."""
    atoms, sizes = z['atoms'], z['sizes']; first = np.cumsum(sizes)-sizes
    owner = np.repeat(np.arange(len(sizes)), sizes); found = candidates(atoms, texts(rows.values()), words, named)
    by = {}
    for n in found: by.setdefault(int(owner[n]), []).append(n)
    wire = b['wire'].copy(); made, source, change = {}, [], []
    for i, rid in enumerate(order):
        num = numbers(rows[rid], words)
        for p in range(b['starts'][i], b['starts'][i]+b['lens'][i]):
            e = int(wire[p])
            if e not in by: continue
            new = tuple(rewrite(found[n][0], num, words) for n in by[e])
            k = made.get((e, new))
            if k is None:
                k = made[e, new] = len(sizes)+len(source); source.append(e)
                for n, t in zip(by[e], new):
                    role = named[int(atoms[n, 0])]
                    for m, name in ((n, role), (n+1, 'value'))[:2 if found[n][1] else 1]:
                        change.append((len(source)-1, m-first[e], int(atoms[m, 0]), int(atoms[m, 1]), seed('v'+t),
                                       1+seed(json.dumps([name, t], separators=(',', ':'), ensure_ascii=False)) % (bins-1)))
            wire[p] = k
    source = np.array(source, np.int64); width = int(max(sizes))
    def table(x):       # the buckets of an entry, padded
        big = np.zeros((len(x), width), np.int16)
        for k in range(width):
            some = sizes[x] > k; big[some, k] = z['terms'][first[x][some]+k]
        return big
    vectors, terms = z['vectors'][source].copy(), table(source)
    c = np.array(change, np.int64).reshape(-1, 6)
    for a in range(0, len(c), 20000):
        s = c[a:a+20000]; np.add.at(vectors, s[:, 0], bits(s[:, 2])*(bits(s[:, 4])-bits(s[:, 3])))
    terms[c[:, 0], c[:, 1]] = c[:, 5]
    counts = b['offset'][source+1]-b['offset'][source]
    pick = np.repeat(b['offset'][source]-(np.cumsum(counts)-counts), counts)+np.arange(counts.sum())
    return dict(wire=wire, vectors=np.concatenate((z['vectors'], vectors)), terms=np.concatenate((table(np.arange(len(sizes))), terms)),
                sizes=np.concatenate((b['sizes'], b['sizes'][source])), types=np.concatenate((b['types'], b['types'][source])),
                offset=np.concatenate((b['offset'], b['offset'][-1]+np.cumsum(counts))), edges=np.concatenate((b['edges'], b['edges'][pick])),
                rewritten=int((wire != b['wire']).sum()), entries=len(source))

words_file = Path(__file__).resolve().parents[3]/'tests/lineage/simulation/starts162/structure-words.json'
if __name__ == '__main__' and sys.argv[1] == '--write':
    # The list a model is trained and run with. models/common/encoder.mjs reads it through config.words.
    found = sorted(structure())
    words_file.write_text(json.dumps(dict(rule='lower-case words met in at least three written requests of starts162, outside the name slots; '
        'requests kept apart for testing are left out', least=3, words=found), indent=0)+'\n')
    print(len(found), 'words', hashlib.sha256(words_file.read_bytes()).hexdigest()); sys.exit()
if __name__ == '__main__':
    folder = Path(sys.argv[1]); p = folder/'pack-0'
    z = dict(np.load(p/'input4.npz')); menu = json.loads((p/'input4.json').read_bytes())['menu']
    rows = {r['id']: r for r in map(json.loads, (folder/'rows-0.jsonl').open())}
    order = [json.loads(l)['id'] for l in (p/'input4.jsonl').open()]
    atoms, sizes = z['atoms'], z['sizes']; cum = np.cumsum(sizes)-sizes; named = roles(); words = structure()
    for e in (5, 300, 4000, 20000, 60000):        # the stored vector is the sum of the bound codes of its atoms
        a = atoms[cum[e]:cum[e]+sizes[e]]; assert np.array_equal((bits(a[:, 0])*bits(a[:, 1])).sum(0), z['vectors'][e]), e
    known = texts(rows.values()); ok = bad = 0; both = {**named, VALUE: 'value'}
    for n in np.flatnonzero(np.isin(atoms[:, 1], np.fromiter(known, np.uint32, len(known))))[:60000]:
        role = both.get(int(atoms[n, 0]))
        if role:
            t = 1+seed(json.dumps([role, known[int(atoms[n, 1])]], separators=(',', ':'), ensure_ascii=False)) % (menu['bins']-1)
            ok += t == z['terms'][n]; bad += t != z['terms'][n]
    print('vectors reproduced; buckets reproduced', ok, 'wrong', bad, '; structure words', len(words))
    lens = z['lens']; edge = z['edges']
    b = dict(wire=z['wire'], lens=lens, starts=np.cumsum(lens)-lens, sizes=sizes, types=z['types'], offset=z['offset'], edges=edge)
    new = number(z, b, rows, order, words, named, menu['bins'])
    print('wire positions', len(z['wire']), 'rewritten', new['rewritten'], 'as', new['entries'], 'different wires; table', len(sizes), '->', len(new['sizes']))
    e = new['entries']; a = new['vectors'][len(sizes):]; check = np.random.default_rng(1).integers(0, e, 5)
    for k in check: assert np.abs(a[k]).max() <= max(sizes)
    for rid in order[:2500:420]:
        r = rows[rid]; print('  ', r['say'][:110]); print('     ', rewrite(r['say'], numbers(r, words), words)[:110])
