"""order.py FILE... : is the taught order one the text explains?
Nodes: by first mention. Arrows: by the later of the two places where each end is last introduced is fuzzy,
so only the simplest check is made: repeated kinds of text must not have two orders."""
import json, sys, gzip
from collections import Counter
c = Counter(); ex = []
for f in sys.argv[1:]:
    for l in (gzip.open(f, 'rt') if f.endswith('.gz') else open(f)):
        r = json.loads(l); r = r.get('original') or r
        if not r.get('scene') or not r.get('calls') or not r.get('after'): continue
        say = r['say'].lower(); old = {o['id'] for o in r['scene']['objects']}
        names = [o['label'].lower() for o in r['after']['objects'] if o['kind'] == 'node' and o['id'] not in old]
        types = [x['type'][10:] for x in r['calls']]
        if len(names) < 2 or any(n not in say for n in names): continue
        k = r['id'].split('-')[1][:1] if r['id'].startswith('starts162') else 'old'
        same = names == sorted(names, key=say.index)
        c[k, 'rows'] += 1; c[k, 'by first mention'] += same
        if 'arrow' in types: c[k, 'with arrows'] += 1; c[k, 'all nodes before arrows'] += 'node' not in types[types.index('arrow'):]
        if not same and len(ex) < 3000: ex.append((r['id'], r['say'][:170], names))
print(sorted(c.items()))
for e in ex[::max(1, len(ex)//8)]: print(e)
