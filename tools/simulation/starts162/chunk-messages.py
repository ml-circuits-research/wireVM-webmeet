"""chunk-messages.py PACKS OUT.jsonl: the messages of our training rows, for the labels of syntactic-chunk.
One line a message, {"text", "held", "copies"}: every written request once, with the names of its first copy, since the
copies differ only by the names. held: a request that the fits of the drawing models keep out (one in twelve, the rule of
whole.py), which must stay out of the fit of the chunks too. Our written requests first, each part in the order of the hash of
the text, so that any beginning of the list is a fair sample."""
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from hashlib import sha256
from pathlib import Path
import json, re, sys
number = lambda s: int(sha256(s.encode()).hexdigest()[:8], 16)
def pack(d):
    d = d.parent
    say = {r['id']: r['say'] for r in map(json.loads, open(d/'words.jsonl'))}; out = []
    for r in map(json.loads, open(d/'input4.jsonl')):
        p = r['parent'] or r['id']; ours = p.startswith('starts162-')
        if r['id'] not in say: continue
        m = re.match(r'-(\d+)-(t\d+)', r['id'][len(p):]) if ours else None
        out.append((ours, p+'/'+m[2] if m else r['id'], int(m[1]) if m else 0, ours and number(p) % 12 == 0, say[r['id']]))
    return out
if __name__ == '__main__':
    first = {}; copies = defaultdict(set)
    with ProcessPoolExecutor(12) as e:
        for rows in e.map(pack, sorted(Path(sys.argv[1]).glob('*/pack-*/words.jsonl'))):
            for ours, key, copy, held, text in rows:
                copies[key].add(text)
                if key not in first or copy < first[key][0]: first[key] = (copy, ours, held, text)
    texts = {}
    for key, (_, ours, held, text) in first.items():
        o, h, n = texts.get(text, (False, False, 0)); texts[text] = (o or ours, h or held, n+len(copies[key]))
    order = sorted(texts, key=lambda t: (not texts[t][0], number(t), t))
    with open(sys.argv[2], 'w') as f:
        for t in order: f.write(json.dumps(dict(text=t, held=texts[t][1], copies=texts[t][2]), ensure_ascii=False)+'\n')
    print(json.dumps(dict(messages=len(order), ours=sum(o for o, _, _ in texts.values()), held=sum(h for _, h, _ in texts.values()))))
