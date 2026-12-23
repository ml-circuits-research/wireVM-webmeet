"""convention.py : what the 127 earlier packs teach about order, and how much of the training they are."""
import json, numpy as np
from collections import Counter
from pathlib import Path
def scan(names):
    c = Counter(); forms = Counter()
    for name in names:
        p = Path('runs')/name/'input4'; m = json.loads(p.with_suffix('.json').read_text()); ops = [(o or 'STOP').replace('tool.draw-', '').replace('tool.', '') for o in m['menu']['ops']]
        with np.load(p.with_suffix('.npz'), allow_pickle=False) as z:
            key = 'gold' if 'gold' in z.files else 'labels'; y = z[key]
        if not len(y): continue
        cut = np.flatnonzero(np.r_[True, y[1:, 0] != y[:-1, 0]]); ends = np.r_[cut[1:], len(y)]
        c['rows'] += len(cut); c['decisions'] += len(y)
        for a, b in zip(cut, ends):
            s = [ops[k] for k in y[a:b, 2]]; n, r = s.count('node'), s.count('arrow')
            c['first '+s[0]] += 1; c['decisions node'] += n; c['decisions arrow'] += r
            if n >= 2 and r: 
                c['2+ nodes and arrows'] += 1; c['... nodes all first'] += 'node' not in s[s.index('arrow'):]
                forms[' '.join(s[:9])] += 1
            if n >= 2 and not r: c['2+ nodes only'] += 1
            if n + r >= 5: c['5+ drawing calls'] += 1
    return c, forms
s = json.load(open('tests/lineage/simulation/repair112/schedule.json'))['sources']
for title, names in (('EARLIER', list(s)), ('ROUND 3', [f'starts162/r3b/pack-{i}' for i in range(16)])):
    c, f = scan(names); print(title, {k: v for k, v in c.most_common(24)}); print('  ', f.most_common(7))
