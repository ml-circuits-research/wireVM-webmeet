"""pworker preflight. Verify intent labels, gradients and blocked argument types."""
from pathlib import Path
import numpy as np
import sys, json, gzip, torch
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from fit import Batches,ROOT,unpack,loss
from train import MODELS
from intents85.batches import load
torch.set_num_threads(2)
torch.manual_seed(731)
stage=sys.argv[1]
path=ROOT/'tests/lineage/simulation'/stage
read=lambda p:json.loads(p.read_bytes())
schedule=read(path/'schedule.json')
class Labels:
    def __init__(self,k):
        with np.load(ROOT/'runs'/k/'input4.npz') as a:self.gold=a['gold']
    def __len__(self):return len(self.gold)
sources=list(schedule['sources'])
sets=[(g,g) for g in [Labels(k) for k in sources]]
spec,labels=load(path,schedule,sources,sets)
codes=spec['forms']
parent=ROOT/'runs/mass38/wireVSS-mass38-trunk59-731.zip'
head,state=unpack(parent)
state={k:v for k,v in state.items() if k not in ('current.weight','gain.weight')}
present=set()
used=0
all_codes=set(np.unique(np.concatenate(labels)))
assert len(all_codes)==len(codes)-len(schedule['missing'])
for k,src in enumerate(sources):
    unique=set(np.unique(labels[k]))
    if unique<=present:continue
    directory=ROOT/'runs'/src
    m=read(directory/'input4.json')['menu']
    if not present:
        model=MODELS['wireVSS']({**m,'context':head['context']},head['roles'])
        model.load_state_dict(state,strict=True)
        model.enable_argument_context(prefix=True)
        model.enable_intents(spec)
        print('Parent and dimensions verified',len(codes),flush=True)
    with np.load(directory/'input4.npz') as a:
        batch=Batches(m,{key:a[key] for key in a.files if key not in ('atoms','memory')},'cpu',2)
    mapping={v:i+1 for i,v in enumerate(head['roles'])}
    mapper=np.asarray([0]+[mapping.get(r,0) for r in batch.roles])
    batch.edges[:,1]=mapper[batch.edges[:,1]]
    ids=[]
    for code in sorted(unique-present):
        candidates=batch.gold[labels[k]==code,0]
        idx=candidates[np.argmin(batch.lens[candidates])]
        if idx not in ids:ids.append(idx)
    for i in range(0,len(ids),2):
        selected=np.array(ids[i:i+2])
        b=batch.batch(selected)
        rows=np.concatenate([np.arange(batch.before[g],batch.before[g]+batch.actions[g]) for g in selected])
        forms=torch.as_tensor(labels[k][rows],dtype=torch.long)
        mask=torch.ones(len(rows))
        assert torch.equal(model.intent.operation[forms],b[-1][:,2])
        # First argument must be allowed by the chosen typed form.
        live=b[-1][:,3]>=0
        kinds=b[2][b[3][live],b[-1][live,3]]
        assert model.intent.allowed[forms[live],kinds.long()].all()
        model.zero_grad(set_to_none=True)
        value=loss(model,b,mask,operation_mask=mask,forms=forms)
        assert value.isfinite() and value<1000
        value.backward()
        assert all(p.grad is not None and p.grad.isfinite().all() for p in model.intent.parameters())
        present.update(forms.tolist())
        used+=len(rows)
        del value
    if present==all_codes:break
assert present==all_codes
print('Training forms covered',len(present),'sample decisions',used,'no optimizer steps',flush=True)
