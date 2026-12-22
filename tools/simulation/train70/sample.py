"""One percent of supervised drawing turns, stratified by source. Fix before inference."""
from collections import Counter
from pathlib import Path
import hashlib
import json
import sys

import numpy as np

root=Path(__file__).resolve().parents[3]
audit=root/'tests/lineage/simulation'
sha=lambda b:hashlib.sha256(b).hexdigest()
read=lambda p:json.loads(p.read_bytes())
stage=sys.argv[1] if len(sys.argv)>1 else 'trunk59'
schedule=audit/stage/'schedule.json'
spec=read(schedule)
groups={}
for source,entry in spec['sources'].items():
    if stage!='trunk59' and source in read(audit/spec['parent']/'schedule.json')['sources']:
        continue
    if 'original' in entry:
        continue
    folder=root/'runs'/source
    menu=read(folder/'input4.json')['menu']
    raw=(folder/'input4.jsonl').read_bytes()
    assert sha(raw)==entry['trace']
    with np.load(folder/'input4.npz') as pack:
        gold=pack['gold']
        mask=pack['mask'] if 'mask' in pack else np.ones(len(gold))
        assert not pack['dev'].any()
    cuts=np.r_[0,np.flatnonzero(np.diff(gold[:,0]))+1,len(gold)] if len(gold) else [0]
    assert len(cuts)==entry['rows']+1
    turns=[]
    for i,(a,b,r) in enumerate(zip(cuts[:-1],cuts[1:],map(json.loads,raw.splitlines()),strict=True)):
        selected=gold[a:b][mask[a:b]>0]
        actions=[menu['ops'][v] or 'STOP' for v in selected[:,2]]
        if not any(v.startswith('tool.draw-') for v in actions):
            continue
        assert actions[-1]=='STOP' and gold[a,0]==i
        identity=r.get('id',f'exchange-{i}')
        uid=source+'#'+str(i)+'/'+identity
        rank=sha(('training-fit-v1-731/'+uid).encode())
        turns.append((rank,dict(uid=uid,source=source,row=i,id=identity,trace=entry['trace'],
            actions=actions,labels=r['labels'],start=int(gold[a,1]),masked=int(np.sum(mask[a:b]==0)))))
    if turns:
        groups[source]=sorted(turns)
counts={key:len(v) for key,v in groups.items()}
total=sum(counts.values())
n=(total+50)//100
quota={key:v//100 for key,v in counts.items()}
by_fraction=sorted(counts,key=lambda k:(-(counts[k]%100),k))
for key in by_fraction[:n-sum(quota.values())]:
    quota[key]+=1
sample=[row for key,rows in groups.items() for rank,row in rows[:quota[key]]]
assert len(sample)==n==len(set(r['uid'] for r in sample))
report=dict(unit='Positive-loss tool.draw-* turn, including lookup. Largest remainder by pack. SHA-256 order using training-fit-v1-731/ plus uid. No prediction used to select rows.',
            stage=stage,schedule=sha(schedule.read_bytes()),eligible=total,selected=n,bySource=counts,quota=quota,rows=sample)
out=audit/'train70'/('sample-'+stage+'.json')
if out.exists():
    assert read(out)==report
else:
    with out.open('x') as f:json.dump(report,f,indent=2);f.write('\n')
print(stage,total,n,Counter(sum(x not in ('tool.draw-find','STOP') for x in r['actions']) for r in sample))
print(quota)
