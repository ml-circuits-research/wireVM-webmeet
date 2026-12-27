"""chunk-messages.py PACKS OUT.jsonl CASES [CASES ...]: the messages of our training rows, for the labels of syntactic-chunk.
One line a message, {"text", "held", "copies"}: every written request once, with the names of its first copy, since the
copies differ only by the names. held: a request that the fits of the drawing models keep out (one in twelve, the rule of
whole.py), which must stay out of the fit of the chunks too, and every message that says the same as one of these or as an
evaluation case, whatever its source: CASES are folders of cases (nlu-demo/benchmarks/webmeet/cases, webmeet-dataset/syntax/eval), and two texts are the same
when their words are, without capitals and punctuation. chunk-messages.py --hold LIST.jsonl CASES ... marks the cases in a list
that exists and keeps its order, because the readings are found by the line number. Our written requests first, each part in the order of the hash of
the text, so that any beginning of the list is a fair sample."""
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from hashlib import sha256
from pathlib import Path
import csv, gzip, json, os, re, sys
csv.field_size_limit(10**9)
number = lambda s: int(sha256(s.encode()).hexdigest()[:8], 16)
words = lambda s: ' '.join(re.findall(r'\w+', s.lower()))
def said(x):
    if isinstance(x, str): yield x
    elif isinstance(x, dict):
        for v in x.values(): yield from said(v)
    elif isinstance(x, list):
        if x and all(isinstance(s, dict) and isinstance(s.get('text'), str) for s in x): yield ''.join(s['text'] for s in x)
        for v in x: yield from said(v)
def cases(folders):
    out = set()
    for p in sorted(p for f in folders for p in Path(f).rglob('*') if p.is_file() and p.name != 'manifest.json'):
        name = p.name.removesuffix('.gz')
        if not name.endswith(('.json', '.jsonl', '.csv')): continue
        with (gzip.open if p.suffix == '.gz' else open)(p, 'rt', newline='') as f:
            rows = csv.reader(f) if name.endswith('.csv') else [json.load(f)] if name.endswith('.json') else map(json.loads, filter(str.strip, f))
            for r in rows: out |= {words(s) for s in said(r) if len(s) < 4000}
    return out
def pack(d):
    d = d.parent
    say = {r['id']: r['say'] for r in map(json.loads, open(d/'words.jsonl'))}; out = []
    for r in map(json.loads, open(d/'input4.jsonl')):
        p = r['parent'] or r['id']; ours = p.startswith('starts162-')
        if r['id'] not in say: continue
        m = re.match(r'-(\d+)-(t\d+)', r['id'][len(p):]) if ours else None
        out.append((ours, p+'/'+m[2] if m else r['id'], int(m[1]) if m else 0, ours and number(p) % 12 == 0, say[r['id']]))
    return out
if __name__ == '__main__' and sys.argv[1] == '--hold':
    rows = [json.loads(l) for l in open(sys.argv[2])]; known = cases(sys.argv[3:]) | {words(r['text']) for r in rows if r['held']}; n = 0
    for r in rows:
        if not r['held'] and words(r['text']) in known: r['held'] = True; n += 1
    with open(sys.argv[2]+'.new', 'w') as f:
        for r in rows: f.write(json.dumps(r, ensure_ascii=False)+'\n')
    os.replace(sys.argv[2]+'.new', sys.argv[2])
    print(json.dumps(dict(messages=len(rows), cases=len(known), newly_held=n, held=sum(r['held'] for r in rows))))
elif __name__ == '__main__':
    known = cases(sys.argv[3:]); assert known, 'no evaluation cases given'
    first = {}; copies = defaultdict(set)
    with ProcessPoolExecutor(12) as e:
        for rows in e.map(pack, sorted(Path(sys.argv[1]).glob('*/pack-*/words.jsonl'))):
            for ours, key, copy, held, text in rows:
                copies[key].add(text)
                if key not in first or copy < first[key][0]: first[key] = (copy, ours, held, text)
    texts = {}
    for key, (_, ours, held, text) in first.items():
        o, h, n = texts.get(text, (False, False, 0)); texts[text] = (o or ours, h or held, n+len(copies[key]))
    known |= {words(t) for t, (_, h, _) in texts.items() if h}
    texts = {t: (o, h or words(t) in known, n) for t, (o, h, n) in texts.items()}
    order = sorted(texts, key=lambda t: (not texts[t][0], number(t), t))
    with open(sys.argv[2], 'w') as f:
        for t in order: f.write(json.dumps(dict(text=t, held=texts[t][1], copies=texts[t][2]), ensure_ascii=False)+'\n')
    print(json.dumps(dict(messages=len(order), ours=sum(o for o, _, _ in texts.values()), held=sum(h for _, h, _ in texts.values()))))
