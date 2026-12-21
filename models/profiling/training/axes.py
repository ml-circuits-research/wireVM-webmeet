"""Matched supervised axis experiment. Each VSS keeps its released sequence implementation."""
from pathlib import Path
import json, zipfile, hashlib, sys, os
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F

MODELS = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(MODELS))
from common.training.policy import EditorPolicy, propagate
from common.training.export import pack_weights
from toolVSS.training.policy import ToolVSS
from wireVSS.training.policy import WireVSS

work=Path(sys.argv[1])
seed=int(os.environ.get('AXES_SEED','3487'))
if seed!=3487 and not os.environ.get('AXES_OUT'):
    raise ValueError('Set AXES_OUT for replication runs to preserve the published models.')
meta=json.loads((work/'manifest.json').read_text())
labels,examples=meta['labels'],meta['rows']
dataset=Path(os.environ.get('SOP_LLM_DATASET',MODELS.parents[1]/'sop-llm-dataset'))/'datasets/profiling/discovery/axes'/os.environ.get('AXES_VERSION','v1')
corpus=json.loads((dataset/'manifest.json').read_text())
assert corpus['labels']==labels
src=(dataset/'train.jsonl').read_bytes()
assert hashlib.sha256(src).hexdigest()==corpus['sha256']
rows=list(map(json.loads,src.splitlines()))
ids=[i for i,r in enumerate(examples) if r['train'] and not r.get('omit')]
assert [(e['text'],e['signals']) for e in rows]==[(examples[i]['text'],examples[i]['signals']) for i in ids]
release=json.loads((MODELS/'common/assets/manifest.json').read_text())
device='cuda' if torch.cuda.is_available() else 'cpu'
print('Device',device,'samples',len(ids),flush=True)
def tensor(x,dtype=torch.long):
    return torch.as_tensor(x,dtype=dtype,device=device)
target=tensor([[int(k in e['signals']) for k in labels]+[int(not e['signals'])] for e in rows],torch.float32)
independent=corpus['version']=='v3'
if not independent:
    target/=target.sum(1,keepdim=True)
direction=tensor([[int(e['signals'].get(k,0)>0) for k in labels] for e in rows],torch.float32)
def checkpoint(arch):
    name=release['active'][arch.mode]['name']+'.zip'
    file=MODELS/arch.mode/'weights'/name
    digest=hashlib.sha256(file.read_bytes()).hexdigest()
    assert digest==release['files'][name]
    with zipfile.ZipFile(file) as z:
        old=json.loads(z.read('manifest.json'))
        buf=z.read('weights')
        loaded={}
        for k,m in old['tensors'].items():
            n,*shape=m['shape']
            a=np.frombuffer(buf,'<f4',n,m['offset']).copy()
            if shape:
                q=np.frombuffer(buf,'i1',n*shape[0],m['offset']+4*n).reshape(n,shape[0])
                a=a[:,None]*q
            loaded[k]=torch.from_numpy(a)
    return loaded,old['roles'],digest

class Axes(nn.Module):
    def __init__(self,arch,weights,roles,mini):
        super().__init__()
        arch.configure(self,{'positions':256})
        self.represent=arch.represent.__get__(self)
        if not mini:
            self.words=nn.Embedding(16384,80,padding_idx=0)
            self.bundle=nn.Linear(1024,192,bias=False)
            self.lexical=nn.Linear(80,192)
            self.start=nn.LayerNorm(192)
            self.messages=nn.Embedding(2*(len(roles)+1),192)
        self.load_state_dict({k:weights[k] for k in self.state_dict()})
        if mini:
            self.sentence=nn.Linear(384,192)
            self.marker=nn.Parameter(torch.zeros(192))
        self.op=nn.Linear(192,2*len(labels)+2)

    def forward(self,x,idx,graph=None):
        if graph is None:
            h=self.sentence(x[idx])
            seq=torch.stack([h,self.marker.expand_as(h)],1)
            return self.op(F.dropout(self.represent(seq)[0][:,-1],.15,self.training))
        table,terms,count,steps,edges=graph
        item=x[idx]
        vectors=F.dropout(EditorPolicy.embed(self,table[item],terms[item],count[item]),.15,self.training)
        b,t=item.shape
        e=edges[idx]
        src,dst,role=e.unbind(2)
        offset=torch.arange(b,device=device)[:,None]*t
        mask=role>=0
        g=((src+offset)[mask],(dst+offset)[mask],role[mask])
        w=propagate(vectors,g,self.messages,2)
        state=self.represent(w)[0][torch.arange(b,device=device),steps[idx]]
        return self.op(F.dropout(state,.15,self.training))

def inputs(name,roles):
    data=json.loads((work/(name+'.json')).read_text())
    assert data['stamp']==meta['stamp']
    if name=='mini':
        x=np.fromfile(work/'mini.f32',dtype='<f4').reshape(len(examples),384)
        return tensor(x[ids],torch.float32),None
    entries=[data['entries'][i] for i in ids]
    assert all(entries)
    table=tensor(np.fromfile(work/(name+'.i8'),dtype='i1').reshape(-1,1024),torch.float32)
    terms=data['terms']
    def pad(seqs,value):
        width=max(map(len,seqs))
        return tensor([s+[value]*(width-len(s)) for s in seqs])
    x=pad([r['sequence'] for r in entries],0)
    steps=tensor([len(r['sequence'])-1 for r in entries])
    mapping={code:i+1 for i,code in enumerate(roles)}
    edges=pad([[(a,b,mapping.get(role,0)) for a,b,role in r['graph']] for r in entries],(0,0,-1))
    return x,(table,pad(terms,0),tensor(list(map(len,terms))),steps,edges)

def fit(arch,name):
    torch.manual_seed(seed)
    weights,roles,parent=checkpoint(arch)
    model=Axes(arch,weights,roles,name=='mini').to(device)
    x,graph=inputs(name,roles)
    trunk,head=[],[]
    for k,p in model.named_parameters():
        (trunk if k.startswith(('project.','read.','pos.','blocks.')) else head).append(p)
    before=[p.detach().clone() for p in trunk]
    opt=torch.optim.AdamW([dict(params=trunk,lr=.00042),dict(params=head,lr=.002)])
    for epoch in range(26):
        correct=0
        for batch in torch.randperm(len(ids),device=device).split(96):
            pred=model(x,batch,graph)
            y=target[batch]
            n=len(labels)
            topics=pred[:,:n+1]
            signs=pred[:,n+1:-1]+pred[:,[-1]]
            correct+=((y.gather(1,topics.argmax(1,keepdim=True))>0).sum()).detach()
            if independent:
                # Each present sign has its own target, including opposite
                # signs in a single message. Prioritize hard negative topics.
                binary=F.binary_cross_entropy_with_logits(topics,y,reduction='none')
                errors=(topics.sigmoid()-y).abs().detach()
                loss=(binary*(errors+.12)*(1+4*y)).sum(1).mean()/4
            else:
                loss=F.cross_entropy(topics,y,label_smoothing=.025)
            loss+=.6*(F.binary_cross_entropy_with_logits(signs,direction[batch],reduction='none')*y[:,:n]).sum(1).mean()
            opt.zero_grad(set_to_none=True)
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(),1.)
            opt.step()
        if epoch in (0,7,16,25):print(name,arch.mode,epoch+1,int(correct),'training topics',flush=True)
    changed=sum(int((old!=now).sum()) for old,now in zip(before,trunk))
    assert changed>0
    path=(work/(arch.mode+'-mini.zip') if name=='mini' else MODELS/arch.mode/'weights'/('axes-'+name+'.zip'))
    if name!='mini' and os.environ.get('AXES_OUT'):
        path=Path(os.environ['AXES_OUT'])/(arch.mode+'-'+name+'.zip')
    pack_weights(path,{k:v.detach().cpu() for k,v in model.state_dict().items()},dict(mode=arch.mode,
      dataset=corpus['sha256'],labels=labels,reader=corpus.get(name,'mini'),roles=roles if name!='mini' else [],
      rows=len(ids),parent=parent,changed=changed,epochs=26,seed=seed,independent=independent))
for name in sys.argv[2:] or ['rvss','brainvss','mini']:
    for arch in [ToolVSS,WireVSS]:
        fit(arch,name)
