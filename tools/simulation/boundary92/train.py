"""A CPU-only secondary boundary scorer. Submit via pworker."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import gzip,json
import torch
from torch import nn
import numpy as np

here=Path(__file__).resolve().parent
root=here.parents[2]
work=root/'runs/boundary92'
logs=root/'tests/lineage/simulation/boundary92'
read=lambda p:json.loads(p.read_bytes())
digest=lambda p:sha256(p.read_bytes()).hexdigest()
meta=read(logs/'inputs.json')
for k,v in meta['files'].items():assert digest(root/k)==v
assert digest(work/'rows.jsonl.gz')==meta['raw']
for name in ['weights.json','fit.json','held.jsonl.gz']:
    assert not (logs/name).exists()
seed=731
epochs=16
step=1024

def rows():
    with gzip.open(work/'rows.jsonl.gz','rt') as stream:
        for r in map(json.loads,stream):
            for i,item in enumerate(r['pairs']):
                yield r['episode'],i,r['parent'],r['fold'],int(r['label']=='split'),item

names=set()
families=Counter()
for _,_,family,fold,_,item in rows():
    families[family]+=1
    if fold:names.update(item)
columns={k:i for i,k in enumerate(sorted(names))}
features=np.zeros((families.total(),len(columns)),np.float32)
targets=[];held=[];weights=[];ids=[]
for row,(episode,i,family,fold,t,item) in enumerate(rows()):
    for k,v in item.items():
        if k in columns:features[row,columns[k]]=v
    targets.append(t)
    held.append(fold==0)
    weights.append(1/families[family])
    ids.append((episode,i,family))
assert len(families)==meta['families'] and len(set(r[0] for r in ids))==meta['examples']
x=torch.from_numpy(np.log1p(features))
y=torch.tensor(targets,dtype=torch.long)
test=np.flatnonzero(held)
train=np.flatnonzero(~np.array(held))
assert not {ids[i][-1] for i in train}.intersection(ids[i][-1] for i in test)
weight=torch.tensor(weights,dtype=torch.float32)
weight/=weight[train].mean()
print('boundaries',len(train),len(test),'features',len(columns),flush=True)

def score(z):
    losses=nn.functional.cross_entropy(z,y[test],reduction='none')
    correct=z.argmax(1)==y[test]
    problems={ids[i][0] for i,ok in zip(test,correct.tolist()) if not ok}
    total=len({ids[i][0] for i in test})
    return dict(n=len(test),exactMessages=total-len(problems),messages=total,
        familyLoss=float(torch.dot(losses,weight[test])/weight[test].sum()),
        correct=int(correct.sum()),missed=int(((y[test]==1)&~correct).sum()),
        extra=int(((y[test]==0)&~correct).sum()),
        correctSplit=int(((y[test]==1)&correct).sum()),correctKeep=int(((y[test]==0)&correct).sum()))

def fit(width):
    torch.manual_seed(seed)
    order=np.random.default_rng(seed)
    m=nn.Sequential(nn.Linear(len(columns),width),nn.Tanh(),nn.Linear(width,2)) if width else nn.Sequential(nn.Linear(len(columns),2))
    opt=torch.optim.AdamW(m.parameters(),lr=0.005)
    curve=[]
    for epoch in range(epochs):
        sample=order.permutation(train)
        for a in range(0,len(sample),step):
            k=sample[a:a+step]
            loss=nn.functional.cross_entropy(m(x[k]),y[k],reduction='none')
            opt.zero_grad(set_to_none=True)
            torch.mean(loss*weight[k]).backward()
            opt.step()
        with torch.no_grad():
            z=m(x[test])
            curve.append(score(z))
    layers=[dict(w=l.weight.tolist(),b=l.bias.tolist()) for l in m if isinstance(l,nn.Linear)]
    return dict(hidden=width,curve=curve),layers,z

reports={};logits={};layers={}
for name,width in [('linear',0),('tanh',24)]:
    reports[name],layers[name],logits[name]=fit(width)
    print(name,reports[name]['curve'][-1],flush=True)
chosen=min(reports,key=lambda k:reports[k]['curve'][-1]['familyLoss'])
control=torch.zeros_like(logits[chosen])
control[:,1]=1
always=score(control)
always.pop('familyLoss')
model=dict(name=chosen,features=list(columns),layers=layers[chosen],source=digest(logs/'inputs.json'))
(logs/'weights.json').write_text(json.dumps(model,separators=(',',':'))+'\n')
heldrows=[]
for i,k in enumerate(test):
    item=dict(episode=ids[k][0],index=ids[k][1],parent=ids[k][2],split=int(y[k]),
              logits={name:z[i].tolist() for name,z in logits.items()})
    heldrows.append(json.dumps(item,separators=(',',':'))+'\n')
(logs/'held.jsonl.gz').write_bytes(gzip.compress(''.join(heldrows).encode(),mtime=0))
summary=dict(method=digest(here/'train.py'),registration=digest(here/'README.md'),
             inputs=model['source'],training=len(train),internal=len(test),seed=seed,passes=epochs,
             batch=step,alwaysSplit=always,reports=reports,choice=chosen,
             scores=digest(logs/'held.jsonl.gz'),weights=digest(logs/'weights.json'))
(logs/'fit.json').write_text(json.dumps(summary,indent=2)+'\n')
print('always split',always,'chosen',chosen)
