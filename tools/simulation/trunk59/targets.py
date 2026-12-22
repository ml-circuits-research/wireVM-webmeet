"""Count originally existing, pairwise disjoint direct object references in all training rows."""
from collections import Counter,defaultdict
from pathlib import Path
import hashlib,json,numpy as np
root=Path(__file__).resolve().parents[3]
audit=root/'tests/lineage/simulation/trunk59'
classes=json.loads((audit.parent/'coverage/classes.json').read_bytes())['classes']
s=json.loads((audit/'schedule.json').read_bytes())
groups=defaultdict(Counter)
by={}
for k,item in s['sources'].items():
    folder=root/'runs'/k
    header=json.loads((folder/'input4.json').read_bytes())['menu']
    raw=(folder/'input4.jsonl').read_bytes()
    assert hashlib.sha256(raw).hexdigest()==item['trace']
    rows=defaultdict(list)
    with np.load(folder/'input4.npz') as z:
        gold,wire,typ,lens,world=[z[key] for key in ('gold','wire','types','lens','memory')]
        if 'mask' in z:gold=gold[z['mask']>0]
    starts=lens.cumsum()-lens
    for g in gold:
        row,limit,op=map(int,g[:3])
        if not op or not header['ops'][op].startswith('tool.draw-') or header['ops'][op]=='tool.draw-find':continue
        args=set()
        for x in g[3:]:
            j=int(x)-header['constants']
            if 0<=j<world[row] and classes[typ[wire[starts[row]+j]]] in ('draw.node','draw.edge','draw.group'):
                args.add(j)
        rows[row].append((header['ops'][op],args))
    counts=defaultdict(Counter)
    for i,d in enumerate(map(json.loads,raw.splitlines())):
        calls=rows.get(i,[])
        n=len(calls)
        if n not in (2,3,4):continue
        args=[a for op,a in calls]
        disjoint=all(args) and len(set.union(*args))==sum(map(len,args))
        eachEdit=all(op not in ('tool.draw-ask','tool.draw-inspect','tool.draw-select') for op,_ in calls)
        ctx=d.get('context',d)
        assert 'history' in ctx
        for entry in [groups[n],counts[n]]:
            entry['rows']+=1
            entry['disjoint']+=disjoint
            entry['noHistory']+=disjoint and not ctx['history']
            entry['noHistoryEdits']+=disjoint and eachEdit and not ctx['history']
    by[k]=counts
print(groups)
result=dict(scope='Positive-loss drawing calls except find. Each has a direct reference to an original world object. No two calls share one. This is a structural proxy for independence, not human semantic annotation. Edits also exclude ask, inspect and select.',counts=groups,packs=by)
with (audit/'targets.json').open('x') as f:json.dump(result,f,indent=2);f.write('\n')
