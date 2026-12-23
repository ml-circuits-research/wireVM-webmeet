"""Check every partially masked input from the published training census."""
from collections import Counter
from pathlib import Path
import json
import sys

import numpy as np
from training import inventory, physical, NODE, STATE, TURN, FIELDS, decoder, boundaries, ADD, ARROW
from roles103.registry import digest, graded, weights

census=json.loads(Path(sys.argv[1]).read_bytes())
index,signed=inventory(True)
result=Counter()
sources={}
for k,rec in census['packs'].items():
    expected=rec['counts'].get('anyInactiveOperation',0)
    if not expected:
        continue
    d=index[k]
    folder,_,menu,pin=physical(k,d,signed[d[0]])
    assert pin==rec['pin']
    with np.load(folder/'input4.npz',allow_pickle=False) as z:
        a={k:z[k] for k in FIELDS if k in z}
    active,_=graded(a,weights(k,d[1]))
    inactive=~active | (a['mask']==0)
    starts,cuts=boundaries(a)
    selected=np.unique(a['gold'][inactive,0])
    assert len(selected)==expected
    dec=decoder(a)
    sources[k]=len(selected)
    for i in selected:
        start=starts[i]
        lo,hi=cuts[i:i+2]
        pre=[dec(int(n)) for n in a['wire'][start:start+a['gold'][lo,1]]]
        nodes=sum(w.type==NODE and w.origin==STATE for w in pre)
        turns=sum(w.type==TURN for w in pre)
        acts=[menu['ops'][x] for x in a['gold'][lo:hi,2]]
        for group in ['all']+(['oneNodeHistory'] if nodes==1 and turns>1 else []):
            result[group+'.rows']+=1
            result[group+'.anyCreation']+=ADD in acts
            result[group+'.anyArrow']+=ARROW in acts
            result[group+'.supervisedArrow']+=any(t==ARROW and not m for t,m in zip(acts,inactive[lo:hi]))
    dec.cache_clear()
assert result['all.rows']==census['totals']['sketch127']['anyInactiveOperation']
out=dict(census=digest(sys.argv[1]),sources=sources,counts=result)
with Path(sys.argv[2]).open('x') as f:
    json.dump(out,f,indent=2)
    f.write('\n')
print(out)
