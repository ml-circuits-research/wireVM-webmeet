"""cutfit.py OUT.json CUTS.jsonl...: the boundary92 network, its old rows plus the new ones. CPU, about a minute.
Families are held out whole, by the same hash rule as boundary92. Idle sides are joined with their neighbour."""
from collections import Counter
from hashlib import sha256
import gzip,json,sys
import numpy as np, torch
from torch import nn
out,files=sys.argv[1],sys.argv[2:]
torch.manual_seed(731);torch.set_num_threads(4)
R=[]
for r in map(json.loads,gzip.open('runs/boundary92/rows.jsonl.gz','rt')):
    for p in r['pairs']:R.append((0,r['episode'],r['parent'],int(r['label']=='split'),p))
for f in files:
    for r in map(json.loads,open(f)):
        for p,y,k in zip(r['pairs'],r['labels'],r['known']):R.append((1,r['episode'],r['parent'],int(y and k),p))
fam=Counter((s,p) for s,_,p,_,_ in R)
held=np.array([int(sha256(p.encode()).hexdigest()[:8],16)%5==0 for _,_,p,_,_ in R]);src=np.array([r[0] for r in R])
old=json.load(open('tests/lineage/simulation/boundary92/weights.json'))
names=sorted({k for r,h in zip(R,held) if not h for k in r[4]});col={k:i for i,k in enumerate(names)}
def matrix(cols):
    x=np.zeros((len(R),len(cols)),np.float32)
    for i,r in enumerate(R):
        for k,v in r[4].items():
            if k in cols:x[i,cols[k]]=v
    return torch.from_numpy(np.log1p(x))
y=torch.tensor([r[3] for r in R]);w=np.array([1/fam[r[0],r[2]] for r in R],np.float32)
# both sources get the same total weight
for s in(0,1):w[(src==s)&~held]/=w[(src==s)&~held].sum()
w=torch.from_numpy(w/w[~held].mean())
def report(name,z):
    ok=(z.argmax(1)==y).numpy();a=z.argmax(1).numpy()
    for s in(0,1):
        m=held&(src==s);bad={R[i][1] for i in np.flatnonzero(m&~ok)};n={R[i][1] for i in np.flatnonzero(m)}
        print(name,['old','new'][s],'cuts right %d/%d'%(ok[m].sum(),m.sum()),'torn %d of %d'%((m&~ok&(a==1)).sum(),(m&(y.numpy()==0)).sum()),
              'joined needlessly %d'%((m&~ok&(a==0)).sum()),'messages right %d/%d'%(len(n)-len(bad),len(n)),flush=True)
with torch.no_grad():
    z=matrix({k:i for i,k in enumerate(old['features'])})
    for i,l in enumerate(old['layers']):
        z=z@torch.tensor(l['w']).T+torch.tensor(l['b'])
        if i<len(old['layers'])-1:z=z.tanh()
    report('boundary92',z)
x=matrix(col);train=np.flatnonzero(~held);rng=np.random.default_rng(731)
m=nn.Sequential(nn.Linear(len(col),32),nn.Tanh(),nn.Linear(32,2));opt=torch.optim.AdamW(m.parameters(),lr=.005)
for e in range(16):
    s=rng.permutation(train)
    for a in range(0,len(s),1024):
        k=s[a:a+1024];l=(nn.functional.cross_entropy(m(x[k]),y[k],reduction='none')*w[k]).mean()
        opt.zero_grad();l.backward();opt.step()
with torch.no_grad():report('retrained',m(x))
json.dump(dict(name='tanh32',features=names,layers=[dict(w=l.weight.tolist(),b=l.bias.tolist()) for l in m if isinstance(l,nn.Linear)]),open(out,'x'))
