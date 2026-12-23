"""Compare sparse title loss with an independent dense computation on repeated training rows."""
from pathlib import Path
import sys
import numpy as np
import torch

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from edges143 import adapter,inputs,titles
from edges143.contract import base,dims,methods,proofs
from edges143.prepare import dest,VERSION
from roles103.probe import load_fit,policy,scores
from roles103.registry import digest,dump,lineage,parent_path,read,root,runs,weights


def direct(lab,which,member,sequence):
    at=0
    full=[]
    orders=members=0
    for label in which:
        width=int(lab['width'][label])
        low,high=lab['ptr'][label:label+2]
        cells=sorted(set(map(int,lab['cells'][low:high])))
        terms=[]
        if lab['active'][label] and cells:
            if lab['safe'][label]:
                terms.append(-member[at:at+width].log_softmax(0)[cells].mean())
                members+=1
            next_id=int(lab['next_local'][label])
            if len(cells)>1 and next_id>=0:
                terms.append(-sequence[at:at+width][cells].log_softmax(0)[cells.index(next_id)])
                orders+=1
        full.append(torch.stack(terms).mean() if terms else member.new_tensor(0.))
        at+=width
    assert at==len(member)==len(sequence)
    return torch.stack(full),members,orders


def check(key,fit,info,state,spec,proof):
    folder=runs/key
    menu=read(folder/'input4.json')['menu']
    with np.load(folder/'input4.npz',allow_pickle=False) as z:
        a={k:z[k] for k in z.files if k!='memory'}
    assert not a['dev'].any() and digest(folder/'input4.npz')==proof['packed']
    raw=fit.Batches(menu,a,'cpu',12)
    roles={k:i+1 for i,k in enumerate(info['roles'])}
    raw.edges[:,1]=np.asarray([0]+[roles.get(k,0) for k in raw.roles])[raw.edges[:,1]]
    raw.roles=info['roles']
    data=dest/'a'/key
    record=read(data/'proof.json')
    x=inputs.load(data,record)
    label=titles.targets.load(key,proof,x,raw.gold,record['cache'])
    ids=np.r_[np.arange(min(12,len(raw.lens))),0,0]
    batch=raw.batch(ids)
    samples,j=np.where(np.arange(max(raw.actions[ids]))<raw.actions[ids,None])
    which=raw.before[ids[samples]]+j
    extended,t=adapter.attach(x,label,ids,samples,which,batch,'titles')
    step=extended[1][-1]['step']
    member=torch.randn(len(step),requires_grad=True)
    sequence=torch.randn(len(step),requires_grad=True)
    direct_score,members,orders=direct(label,which,member,sequence)
    computed=titles.costs(member,sequence,step,t)
    torch.testing.assert_close(direct_score,computed)
    if direct_score.requires_grad:
        for expected,actual in zip(torch.autograd.grad(direct_score.sum(),(member,sequence),allow_unused=True),
                                   torch.autograd.grad(computed.sum(),(member,sequence)),strict=True):
            torch.testing.assert_close(torch.zeros_like(actual) if expected is None else expected,actual)
    model=policy(fit,info,state,menu)
    mask=torch.tensor(a.get('mask',np.ones(len(raw.gold),np.float32))[which]).float()
    mass=torch.tensor(weights(key,spec['sources'][key])[ids[samples]]).float()
    old=scores(model,batch,mask)
    before=torch.random.get_rng_state()
    adapter.install(model,dict(version=VERSION,**dims))
    model_keys=list(model.state_dict())
    teaching=titles.TeachingHead()
    assert torch.equal(before,torch.random.get_rng_state())
    actual=scores(model,extended,mask)
    assert all(torch.equal(e,a) if torch.is_tensor(e) else e==a for e,a in zip(old,actual,strict=True))
    main=fit.loss(model,extended,mass,operation_mask=mask)
    extra=adapter.additional(model,t,mass,teaching)
    assert torch.isfinite(main+extra)
    extra.backward()
    assert list(model.state_dict())==model_keys and not hasattr(model.directions,'observed')
    grads=[float(p.grad.norm()) for p in (teaching.read.weight,model.directions.unit.weight,
                                           model.directions.input.weight)]
    assert np.isfinite(grads).all()
    return dict(pack=key,source=proof['packed'],features=record['cache'],rows=ids.tolist(),choices=len(which),
                membership=members,order=orders,maxLossDifference=float((direct_score-computed).detach().abs().max()),
                logitsIdentical=True,teachingWeightsOutsidePolicy=True,gradientNorms=grads)


def main(file):
    assert not file.exists()
    torch.set_num_threads(1)
    torch.manual_seed(731)
    path=lineage/base/'schedule.json'
    spec=read(path)
    parent=parent_path(spec,'wireVSS')
    fit=load_fit()
    info,state=fit.unpack(parent)
    assert spec['parents']['wireVSS']==digest(parent)
    proofs_by_key=titles.registry()
    result=[]
    for family in ('mass38/paths100-whole-','mass38/paths100-pieces-','mass38/sketch127-',
                   'trunk59/s1/bound54-mass38-pairs39-00'):
        key=next(k for k in spec['sources'] if k.startswith(family))
        row=check(key,fit,info,state,spec,proofs_by_key[key])
        result.append(row)
        print(key,row['membership'],row['order'],row['gradientNorms'],flush=True)
    assert np.all(np.sum([r['gradientNorms'] for r in result],0)>0)
    assert all(sum(row[k] for row in result)>0 for k in ('membership','order'))
    dump(file,dict(methods=methods(),test=digest(here/'validate_titles.py'),source=digest(parent),
                   labels=proofs['titles'],policy=digest(root/'models/common/training/policy.py'),
                   schedule=digest(path),batches=result))


if __name__=='__main__':
    main(Path(sys.argv[1]))
