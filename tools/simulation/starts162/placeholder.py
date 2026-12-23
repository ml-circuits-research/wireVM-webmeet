"""Keep the words that make the structure of a request and put one placeholder where a name or any other
unknown word stands. The structure words are found in the data: every word of the written requests outside
their name slots. The reading and the text stay as they are; only the code of the word inside a wire changes.
usage: placeholder.py FOLDER     checks the arithmetic against one pack and prints what would change"""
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
def structure():
    # Only the written requests that are trained on: one in twelve is kept apart for testing.
    words = set()
    for f in sorted(batch.glob('*.jsonl')):
        for l in f.open():
            r = json.loads(l)
            if part('starts162-'+r['id']) % 12 == 0: continue
            for t in ([r['text']] if 'text' in r else [s['text'] for t in r['turns'] for s in t]):
                words.update(re.findall(r"[a-z]+(?:['’][a-z]+)?", re.sub(r'\{[A-H]\}', ' ', t).lower()))
    return words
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
def plan(atoms, known, words, named, bins):
    """For every word slot that holds an unknown word: the new value code and the new bucket of the learned table."""
    out = {}
    core = lambda t: t.strip('.,;:!?"“”()\'’').lower()
    cache = {}
    for n in np.flatnonzero(np.isin(atoms[:, 0], np.fromiter(named, np.uint32, len(named)))):
        r, v = int(atoms[n, 0]), int(atoms[n, 1])
        if v not in known: continue
        if v not in cache:
            t = known[v].split(); new = [x if core(x) in words or not re.search(r'[A-Za-z0-9]', x) else 'N' for x in t]     # an arrow sign stays
            cache[v] = None if new == t else ' '.join(new)
        if cache[v] is None: continue
        bucket = lambda role: 1+seed(json.dumps([role, cache[v]], separators=(',', ':'), ensure_ascii=False)) % (bins-1)
        out[int(n)] = (seed('v'+cache[v]), bucket(named[r]))
        if n+1 < len(atoms) and int(atoms[n+1, 0]) == VALUE and int(atoms[n+1, 1]) == v: out[int(n)+1] = (seed('v'+cache[v]), bucket('value'))
    return out
def apply(z, rows, words, named, bins):
    """New vectors and buckets for one pack. z: the arrays of input4.npz."""
    atoms, sizes = z['atoms'], z['sizes']; vectors, terms = z['vectors'].copy(), z['terms'].copy()
    owner = np.repeat(np.arange(len(sizes)), sizes); change = plan(atoms, texts(rows), words, named, bins)
    if change:
        n = np.fromiter(change, np.int64, len(change)); new = np.array([change[i][0] for i in n], np.uint32)
        for a in range(0, len(n), 20000):
            s = n[a:a+20000]
            delta = bits(atoms[s, 0])*(bits(new[a:a+20000])-bits(atoms[s, 1]))
            np.add.at(vectors, owner[s], delta)
        terms[n] = [change[i][1] for i in n]
    return vectors, terms, len(change)

if __name__ == '__main__':
    folder = Path(sys.argv[1]); p = folder/'pack-0'
    z = dict(np.load(p/'input4.npz')); menu = json.loads((p/'input4.json').read_bytes())['menu']
    rows = [json.loads(l) for l in (folder/'rows-0.jsonl').open()]
    atoms, sizes = z['atoms'], z['sizes']; cum = np.cumsum(sizes)-sizes; named = roles(); words = structure()
    for e in (5, 300, 4000, 20000, 60000):        # the stored vector is the sum of the bound codes of its atoms
        a = atoms[cum[e]:cum[e]+sizes[e]]; assert np.array_equal((bits(a[:, 0])*bits(a[:, 1])).sum(0), z['vectors'][e]), e
    known = texts(rows); ok = bad = 0; both = {**named, VALUE: 'value'}
    for n in np.flatnonzero(np.isin(atoms[:, 1], np.fromiter(known, np.uint32, len(known))))[:60000]:
        role = both.get(int(atoms[n, 0]))
        if role:
            b = 1+seed(json.dumps([role, known[int(atoms[n, 1])]], separators=(',', ':'), ensure_ascii=False)) % (menu['bins']-1)
            ok += b == z['terms'][n]; bad += b != z['terms'][n]
    change = plan(atoms, known, words, named, menu['bins'])
    slots = int(np.isin(atoms[:, 0], np.fromiter(named, np.uint32, len(named))).sum())
    print('vectors reproduced; buckets reproduced', ok, 'wrong', bad)
    print('word slots', slots, 'changed', sum(int(atoms[n, 0]) != VALUE for n in change), 'structure words', len(words))
    show = Counter(known[int(atoms[n, 1])]+' -> '+' '.join(x if x.strip('.,;:!?"“”()\'’').lower() in words or not re.search(r'[A-Za-z0-9]', x) else 'N' for x in known[int(atoms[n, 1])].split())
                   for n in change if int(atoms[n, 0]) != VALUE)
    for k, v in show.most_common(8): print('  ', v, k)
    for k, v in list(show.items())[2000:2012]: print('  ', v, k)
