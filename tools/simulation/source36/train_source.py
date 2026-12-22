"""Fit a residual pointer logit from numeric graph neighbourhoods, supervised by actual tool arguments."""
from prepare import read,digest,here,repo,work,audit,ledger
import sys,importlib.util,base64,json
import numpy as np
import torch
from torch import nn
spec=importlib.util.spec_from_file_location('policy',here.parent/'web31/continue.py')
fit=importlib.util.module_from_spec(spec)
spec.loader.exec_module(fit)
seed=731

@torch.no_grad()
def logits(mode,gate,groups):
    path=repo/'runs/stories35'/f'{mode}-stories35-input4-backward-{seed}.zip'
    origin=read(path.with_suffix('.json'))
    assert digest(path)==origin['sha256']
    for k in ('accepted','trace','gate'): assert gate[k]==origin['params'][k]
    info,state=fit.unpack(path)
    dataset,meta,_=fit.data(path.parent/'scene/input4',info)
    assert meta['accepted']==gate['accepted'] and meta['trace']==gate['trace']
    model=fit.MODELS[mode]({**meta['menu'],'context':info['context']},info['roles'])
    model.load_state_dict(state,strict=True)
    model.cuda().eval()
    base=[]
    n=0
    for start in range(0,len(dataset.actions),10):
        end=min(start+10,len(dataset.actions))
        enc,ids,types,batch,lab=dataset.batch(np.arange(start,end))
        ctx={'previous':lab[:,3:-1]} if hasattr(model,'previous') else {}
        _,all_scores=model(model.embed(*enc),ids,types,batch,lab[:,1],lab[:,2],**ctx)
        arr=all_scores.cpu().numpy()
        labels=lab.cpu().numpy()
        while n<len(groups) and groups[n]['t']<end:
            r=groups[n]
            i=dataset.before[r['t']]-dataset.before[start]+r['action']
            s=r['slot']
            assert labels[i,0]==r['t'] and labels[i,2]==r['op'] and labels[i,s+3]==r['ids'][r['y']]
            assert gate['roles'].index(r['op']*16+s)>=0
            scores=arr[i,s]
            assert np.flatnonzero(scores!=-1e4).tolist()==r['ids']
            base.append(scores[r['ids']])
            n+=1
    assert n==len(groups)
    return np.concatenate(base),origin

def train(mode):
    assert mode in ('toolVSS','wireVSS')
    gate=read(audit/'coverage.json')
    assert gate['pass'] and gate['gate']==digest(ledger/'scene.json') and read(ledger/'scene.json')['pass']
    assert gate['labelsDigest']==digest(work/'slots.json') and gate['sha256']==digest(work/'features.bin')
    groups=read(work/'slots.json')
    assert len(groups)==gate['labels']
    torch.set_num_threads(2)
    torch.manual_seed(seed)
    base,origin=logits(mode,gate,groups)
    raw=np.memmap(work/'features.bin',dtype='<f4',mode='c').reshape(-1,96)
    raw[:,39]=base
    assert np.isfinite(raw).all()
    x=torch.from_numpy(raw).cuda()
    sizes=np.array([len(g['ids']) for g in groups])
    first=np.cumsum(sizes)-sizes
    y=torch.tensor([g['y'] for g in groups],device='cuda')
    scorer=nn.Sequential(nn.Linear(96,64),nn.ReLU(),nn.Linear(64,32),nn.ReLU(),nn.Linear(32,1)).cuda()
    opt=torch.optim.AdamW(scorer.parameters(),lr=.003)
    rng=np.random.default_rng(seed)
    def step(idx,fit):
        length=sizes[idx]
        j=np.arange(length.max())
        valid=j<length[:,None]
        pick=torch.as_tensor(np.where(valid,first[idx,None]+j,0),device='cuda')
        features=x[pick]
        scores=features[...,39]
        if fit is not None:scores=scores+scorer(features).squeeze(-1)
        scores=scores.masked_fill(~torch.as_tensor(valid,device='cuda'),-torch.inf)
        goals=y[idx]
        loss=nn.functional.cross_entropy(scores,goals)
        if fit:
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
        return torch.stack([loss.detach()*len(idx),(scores.argmax(-1)==goals).sum()])
    log=[]
    for epoch in range(22):
        training=0<epoch<21
        order=rng.permutation(len(groups)) if training else np.arange(len(groups))
        with torch.set_grad_enabled(training):
            totals=sum(step(order[k:k+64],None if epoch==0 else training) for k in range(0,len(order),64))
        loss,correct=totals.tolist()
        assert np.isfinite(loss)
        row=dict(epoch=epoch,phase='update' if training else ('before' if not epoch else 'after'),loss=loss/len(groups),correct=int(correct))
        log.append(row)
        print(mode,row,flush=True)
    sample=[]
    with torch.no_grad():
        for r in np.linspace(0,len(groups)-1,20,dtype=int):
            loc=first[r]+groups[r]['y']
            sample.append(dict(x=x[loc].tolist(),delta=scorer(x[loc]).item()))
        params=torch.cat([p.flatten() for p in scorer.parameters()]).cpu().numpy().astype('<f4')
    assert np.isfinite(params).all()
    record=dict(mode=mode,source=origin['sha256'],parent=origin['name'],coverage=digest(audit/'coverage.json'),
                seed=seed,batch=64,log=log,examples=sample,float32le=base64.b64encode(params.tobytes()).decode())
    with (audit/(mode+'.json')).open('x') as f:json.dump(record,f,indent=2);f.write('\n')

if __name__=='__main__':train(sys.argv[1])
