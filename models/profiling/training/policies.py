"""Fine-tune the released VSS sequence layers for the optional profile tool menu."""
from pathlib import Path
from hashlib import sha256
import csv,gzip,itertools,json,sys,zipfile
import numpy as np
import torch
from torch import nn
from ratings import DATA,DEST
from semantics import examples
from text_probe import encoder

MODELS=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(MODELS))
from common.training.export import pack_weights
from toolVSS.training.policy import ToolVSS
from wireVSS.training.policy import WireVSS

spec=(DATA/'schemas/profiling/discovery/policy.json').read_bytes()
contract=json.loads(spec)
training=json.loads((DATA/'datasets/profiling/discovery/decisions.json').read_text())
ops=list(contract['message'])+list(contract['observation'])
features=contract['input']
seed=training['seed']
base=json.loads((MODELS/'common/assets/manifest.json').read_text())
semantics=(DEST/'semantics.json').read_bytes()

def decode(path):
    with zipfile.ZipFile(path) as z:
        weights=z.read('weights')
        for key,meta in json.loads(z.read('manifest.json'))['tensors'].items():
            if not key.startswith(('blocks.','project.','pos.','read.')):continue
            n,*dims=meta['shape']
            v=np.frombuffer(weights,'<f4',n,meta['offset']).copy()
            if dims:
                q=np.frombuffer(weights,'i1',n*dims[0],meta['offset']+4*n).reshape(n,dims[0])
                v=v[:,None]*q
            yield key,torch.from_numpy(v)

class DiscoveryPolicy(nn.Module):
    # Bind the original sequence implementation; the released 66 tools remain intact.
    def __init__(self,architecture,path):
        super().__init__()
        architecture.configure(self,dict(positions=256))
        self.represent=architecture.represent.__get__(self)
        self.load_state_dict(dict(decode(path)),strict=True)
        self.sentence=nn.Linear(384,192)
        self.context=nn.Linear(len(features),192)
        self.op=nn.Linear(192,len(ops))

    def forward(self,x,flags):
        inputs=torch.stack((self.sentence(x),self.context(flags)),1)
        state,_=self.represent(inputs)
        return self.op(state[:,-1])

def inputs():
    rng=np.random.default_rng(seed)
    sem=json.loads(semantics)
    pairs=examples()[2]+[(k,v) for k,items in training['extra'].items() for v in items]
    # Include examples of ordinary memory operations from the training partition.
    for group,menu in [('profiling','identity'),('profiling','implicit'),('common','paired')]:
        source=DATA/'datasets'/group/'assistant/editor-capabilities-v1'/menu/'train-000.csv.gz'
        with gzip.open(source,'rt') as stream:
            pool=sorted({row['text'] for row in csv.DictReader(stream) if row['split']=='train'})
        pairs.extend(('task',item) for item in rng.choice(pool,min(100,len(pool)),replace=False))
    x=encoder().encode([s for _,s in pairs],normalize_embeddings=True,batch_size=64)
    logits=x@np.array(sem['weights']).T+np.array(sem['bias'])
    polarity=np.tanh((x@np.array(sem['polarity']['weight'])+sem['polarity']['bias'])/3)
    vectors=np.array(sem['vectors']).reshape(-1,384)
    cosine=(x@(vectors/np.linalg.norm(vectors,axis=1)[:,None]).T).reshape(len(x),-1,11)
    similarity=np.maximum(cosine[:,:,:4].max(2),cosine[:,:,9:].max(2))
    relevance=(.68*similarity+.32*cosine[:,:,5:9].max(2)).max(1)
    def flags(i):
        return dict(zip(sem['classes'],logits[i]/4),polarity=polarity[i],relevance=relevance[i],turn=rng.random())
    rows=[]
    for i,(label,_) in enumerate(pairs):
        rows.append((x[i],flags(i),training['messageLabels'][label]))
    stories=[i for i,(kind,_) in enumerate(pairs) if kind=='story']
    patterns=[]
    for bits in itertools.product([0,1],repeat=7):
        state=dict(zip(['observed','different','related','mixed','followed','covered','review'],bits))
        if not state['observed'] and any(state[k] for k in ['different','related','mixed','review']):continue
        action=next(rule['decision'] for rule in training['observations']
                    if all(state[k]==v for k,v in rule.items() if k!='decision'))
        patterns.append((state,action))
    for op in contract['observation']:
        pool=[s for s,label in patterns if label==op]
        for _ in range(192):
            i=rng.choice(stories)
            state=pool[rng.integers(len(pool))]
            rows.append((x[i],dict(flags(i),result=1,**state),op))
    return (torch.tensor(np.stack([r[0] for r in rows]),dtype=torch.float32),
            torch.tensor([[r[1].get(k,0) for k in features] for r in rows],dtype=torch.float32),
            torch.tensor([ops.index(r[2]) for r in rows]))

def fit(arch,x,flags,y):
    torch.manual_seed(seed)
    mode=arch.mode
    folder=MODELS/mode/'weights'
    src=folder/(base['active'][mode]['name']+'.zip')
    digest=sha256(src.read_bytes()).hexdigest()
    assert digest==base['files'][src.name]
    model=DiscoveryPolicy(arch,src)
    trunk=[p for k,p in model.named_parameters() if k.startswith(('project.','read.','pos.','blocks.'))]
    heads=[*model.sentence.parameters(),*model.context.parameters(),*model.op.parameters()]
    optimizer=torch.optim.AdamW([dict(params=trunk,lr=.00012),dict(params=heads,lr=.002)])
    original=[p.detach().clone() for p in trunk]
    balance=torch.bincount(y).float().rsqrt()
    for epoch in range(14):
        for ids in torch.randperm(len(y)).split(96):
            logits=model(x[ids],flags[ids])
            loss=nn.functional.cross_entropy(logits,y[ids],weight=balance)
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True)
            optimizer.step()
    with torch.no_grad():
        changed=sum(int((a!=b).sum()) for a,b in zip(original,trunk))
        correct=int((model(x,flags).argmax(1)==y).sum())
        print(mode,'training only',correct,'/',len(y),'sequence parameters updated',changed,flush=True)
        assert changed>0
    pack_weights(folder/'discovery.zip',model.state_dict(),
        dict(mode=mode,dataset=sha256(spec).hexdigest(),parent=digest,ops=ops,inputs=features,
             semantics=sha256(semantics).hexdigest(),seed=seed,rows=len(y)))

if __name__=='__main__':
    batch=inputs()
    for architecture in (ToolVSS,WireVSS):fit(architecture,*batch)
