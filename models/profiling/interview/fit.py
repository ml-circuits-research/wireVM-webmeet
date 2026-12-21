"""Fit parallel policy outputs on representations from the frozen browser network."""
from pathlib import Path
from hashlib import sha256
import copy,json,sys,zipfile
import numpy as np
import torch
from torch import nn
import torch.nn.functional as F
ROOT=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(ROOT/'models/common/training'))
from export import pack_weights,archive,packed

torch.set_num_threads(3)
data=Path(sys.argv[1])
counted=sys.argv[3:]==['--counted']
geometric=sys.argv[3:]==['--geometric']
if sys.argv[3:] and not (counted or geometric):raise ValueError('Unknown training configuration')
out=Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=False)
read=lambda name: json.loads((data/(name+'.json')).read_bytes())
labels=read('labels')
manifest=json.loads((ROOT/'models/common/assets/manifest.json').read_bytes())
config=read('config')
assert len(config['bank'])==54
train_context=[r['context'] for r in labels if r['split']=='train' and 'context' in r]
entries=[]
for i,r in enumerate(labels):
    if r['split']!='train' and not r['unseen']:continue
    entries.append((i,r.get('context',[0.]*112)))
    if r['split']=='train' and r.get('first'):entries.append((i,[0.]*112))
    if r.get('editor'):entries.append((i,train_context[i%len(train_context)]))
train=torch.tensor([j for j,(i,_) in enumerate(entries) if labels[i]['split']=='train'])
dev=torch.tensor([j for j,(i,_) in enumerate(entries) if labels[i]['split']=='dev'])
context=torch.tensor([x for _,x in entries],dtype=torch.float)
actions=torch.ones(len(entries),57,dtype=torch.long)
target=torch.full((len(entries),54,3),-1,dtype=torch.long)
for j,(i,ctx) in enumerate(entries):
    r=labels[i]
    editor=bool(r.get('editor'))
    actions[j,:3]=torch.tensor([not editor,editor,editor or not ctx[108]])
    for axis,score,basis,source in r['axes']:
        actions[j,axis+3]=0
        target[j,axis]=torch.tensor([score,basis,source])
present=actions[train,3:].eq(0)
weights=torch.tensor([float((~present).sum()/present.sum()),1.])
if geometric:weights=weights.sqrt()
print(len(train),len(dev),weights.tolist(),flush=True)

def fit(mode):
    torch.manual_seed(731)
    features=torch.from_numpy(np.fromfile(data/(mode+'.f32'),dtype='<f4').reshape(-1,384))
    groups=features.split([r['count']+1 for r in labels])
    avg=torch.stack([groups[i][0] for i,_ in entries])
    items=nn.utils.rnn.pad_sequence([groups[i][1:] for i,_ in entries],batch_first=True)
    mask=torch.arange(items.size(1))[None,:]>=torch.tensor([labels[i]['count'] for i,_ in entries])[:,None]
    model=nn.ModuleDict({k:nn.Linear(n,m) for k,n,m in [
        ('global',496,128),('action',128,114),('score',128,270),
        ('basis',128,108),('local',512,128),('source',128,54)]})
    if counted:model['count']=nn.Linear(128,55)
    optim=torch.optim.AdamW(model.parameters(),lr=.002)
    def loss(index):
        h=F.gelu(model['global'](torch.cat([avg[index],context[index]],1)))
        act=model['action'](h).view(-1,57,2)
        decision=F.cross_entropy(act[:,:3].reshape(-1,2),actions[index,:3].reshape(-1))
        emit=F.cross_entropy(act[:,3:].reshape(-1,2),actions[index,3:].reshape(-1),weight=weights)
        total=decision+emit
        if counted:total=total+F.cross_entropy(model['count'](h),actions[index,3:].eq(0).sum(1))
        y=target[index]
        valid=y[:,:,0]>=0
        if valid.any():
            for j,(key,n) in enumerate([('score',5),('basis',2)]):
                total=total+F.cross_entropy(model[key](h).view(-1,54,n)[valid],y[:,:,j][valid])
        direct=y[:,:,2]>=0
        if direct.any():
            local=F.gelu(model['local'](torch.cat([items[index],h[:,None].expand(-1,items.size(1),-1)],2)))
            logits=model['source'](local).masked_fill(mask[index,:,None],-torch.inf)
            total=total+F.cross_entropy(logits.transpose(1,2)[direct],y[:,:,2][direct])
        return total
    best=float('inf')
    history=[]
    for epoch in range(1,41):
        seen=0
        for ix in train[torch.randperm(len(train))].split(32):
            optim.zero_grad()
            value=loss(ix)
            seen+=float(value.detach())*len(ix)
            value.backward()
            optim.step()
        if epoch in (5,10,20,40):
            with torch.no_grad():metric=float(loss(dev))
            history.append(dict(epoch=epoch,train=seen/len(train),dev=metric))
            print(mode,history[-1],flush=True)
            if metric<best:
                best,selected,state=metric,epoch,copy.deepcopy(model.state_dict())
    base=manifest['active'][mode]['name']+'.zip'
    path=ROOT/'models'/mode/'weights'/base
    parent=sha256(path.read_bytes()).hexdigest()
    assert parent==manifest['files'][base]
    with zipfile.ZipFile(path) as z:
        meta=json.loads(z.read('manifest.json'))
        body=z.read('weights')
    added=out/(mode+'-head.zip')
    pack_weights(added,{'interview.'+k:v for k,v in state.items()},dict(mode=mode,dataset=meta['dataset']))
    with zipfile.ZipFile(added) as z:
        for k,v in json.loads(z.read('manifest.json'))['tensors'].items():
            assert k not in meta['tensors']
            v['offset']+=len(body)
            meta['tensors'][k]=v
        body+=z.read('weights')
    lineage=dict(parent=parent,seed=731,epoch=selected,labels=sha256((data/'labels.json').read_bytes()).hexdigest())
    if counted:config['counted']=True
    if geometric:lineage['presenceLoss']='geometric'
    meta.update(interview=config,interviewTraining=lineage)
    dest=out/(mode+'.zip')
    archive(dest,{'manifest.json':packed(meta),'weights':body})
    return dict(mode=mode,history=history,training=lineage,sha256=sha256(dest.read_bytes()).hexdigest())
report=[fit(mode) for mode in ('toolVSS','wireVSS')]
(out/'training.json').write_bytes(packed(report)+b'\n')
