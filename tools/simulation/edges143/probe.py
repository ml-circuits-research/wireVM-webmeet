"""Check actual observed inputs, gradients and the portable int8 graph on CPU."""
from argparse import ArgumentParser
from base64 import b64encode
from copy import deepcopy
import gzip
import json
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile

import numpy as np
import torch

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from edges143 import adapter,inputs,labels
from edges143.contract import base,dims,stage
from edges143.prepare import index,dest,sources,VERSION
from position133.probe import MemoryArchive
from roles103.probe import load_fit,policy,scores
from roles103.registry import digest,dump,lineage,parent_path,read,root,runs,token,weights


def portable(fit,projection):
    buf=MemoryArchive()
    ws={'directions.'+k:v for k,v in projection.state_dict().items()}
    fit.pack_weights(buf,ws,dict(mode='wireVSS',dataset='edges143-probe'))
    with ZipFile(buf) as archive:
        tensors=json.loads(archive.read('manifest.json'))['tensors']
        body=archive.read('weights')
    restored={}
    for key,spec in tensors.items():
        n,*tail=spec['shape']
        start=spec['offset']
        x=np.frombuffer(body,dtype='<f4',count=n,offset=start)
        if tail:
            q=np.frombuffer(body,dtype='i1',count=n*tail[0],offset=start+4*n)
            x=x[:,None]*q.reshape(n,-1)
        restored[key.removeprefix('directions.')]=torch.tensor(x)
    # Avoid copying the previous pass graph. Only public parameters cross.
    reference=adapter.Directions(projection.query.in_features,projection.operation.out_features)
    reference.load_state_dict(restored,strict=True)
    return reference,tensors,b64encode(body).decode('ascii')


def prefixes(a,batch,raw,key,which,x,prior):
    sizes,edges,offset,atoms,terms=(a[k] for k in ('sizes','edges','offset','atoms','terms'))
    starts=np.cumsum(sizes)-sizes
    src=index()[key]
    file=sources/src['file']
    assert digest(file)==src['coordinates']
    with gzip.open(file) as f:
        order=list(map(json.loads,f))
    def fields(s):
        start=starts[s]
        return np.column_stack([atoms[start:start+sizes[s]],terms[start:start+sizes[s]]]).tolist()
    def block(k,d):
        p=x[k+'_ptr']
        return x[k][p[d]:p[d+1]].tolist()
    for i,(row,step,*_) in enumerate(batch[-1].tolist()):
        start=int(raw.starts[row])
        syms=a['wire'][start:start+step+1].tolist()
        assert sizes[syms[-1]]==1
        d=which[i]
        expected=dict(history=block('dynamic',d),aliases=block('alias',d),links=block('edge',d))
        yield dict(features=[fields(s) for s in syms],first=int(prior[i]),
                   edges=[edges[offset[s]:offset[s+1]].tolist() for s in syms],
                   order133=order[row],expect=expected)


def parity(fit,model,description,raw,a,key,which,x,extended):
    data=extended[1][2]
    reference,tensors,weights64=portable(fit,model.directions)
    width=reference.query.in_features
    q=((torch.arange(2*width).view(2,-1)%37)-18).float()/32
    y=extended[-1][:,3]
    available=data['inverse']>=0
    first=torch.where(y>=0,y,torch.where(available.any(1),available.int().argmax(1),-1))
    examples=list(prefixes(a,extended,raw,key,which,x,first))
    request=dict(description=description,constants=raw.constants,width=width,query=q.tolist(),
                 actions=reference.operation.out_features,tensors=tensors,weights=weights64,prefixes=examples)
    ops,memory=reference.incorporate(data)
    expected=reference.keys(q[None].expand(len(examples),-1,-1),first[:,None],memory)
    result=json.loads(subprocess.check_output(['node',str(here/'parity.mjs')],
                        input=json.dumps(request,separators=(',',':')).encode()))
    actual=torch.zeros_like(expected)
    pred=torch.zeros_like(ops)
    assert len(result)==len(examples)
    for i,(scores_,values) in enumerate(result):
        assert len(values[0])==raw.constants+len(examples[i]['features'])
        pred[i]=torch.tensor(scores_)
        actual[i,:,:len(values[0])]=torch.tensor(values)
    for v,ref in [(actual,expected),(pred,ops)]:
        torch.testing.assert_close(v,ref,rtol=2e-5,atol=1e-5)
    return dict(prefixes=len(examples),exactPublishedFacts=True,
                unambiguousPrevious=int((available.gather(1,first.clamp_min(0)[:,None])&(first>=0)[:,None]).sum()),
                maxAbsArguments=float((actual-expected).abs().max()),maxAbsOps=float((pred-ops).abs().max()),
                argumentContributions=int(torch.count_nonzero(actual)),opContributions=int(torch.count_nonzero(pred)))


def check_batch(fit,spec,info,state,key,ids):
    folder=runs/key
    menu=read(folder/'input4.json')['menu']
    with np.load(folder/'input4.npz',allow_pickle=False) as z:
        a={k:z[k] for k in z.files if k!='memory'}
    assert not a['dev'].any()
    raw=fit.Batches(menu,a,'cpu',12)
    roles={k:i+1 for i,k in enumerate(info['roles'])}
    raw.edges[:,1]=np.asarray([0]+[roles.get(k,0) for k in raw.roles])[raw.edges[:,1]]
    raw.roles=info['roles']
    data=dest/'a'/key
    proof=read(data/'proof.json')
    src=index()[key]
    assert proof['packed']==digest(folder/'input4.npz')==src['packed']
    assert src['trace']==spec['sources'][key]['trace']==digest(folder/'input4.jsonl')
    x=inputs.load(data,proof)
    target=labels.load(key,labels.index()[key],x,raw.gold)
    batch=raw.batch(ids)
    samples,j=np.where(np.arange(max(raw.actions[ids]))<raw.actions[ids,None])
    which=raw.before[ids[samples]]+j
    extended,targets=adapter.attach(x,target,ids,samples,which,batch)
    assert all(left is right for left,right in zip(extended[1][:2],batch[1],strict=True))
    assert all(extended[k] is batch[k] for k in (0,2,3,4))
    mask=torch.tensor(a.get('mask',np.ones(len(raw.gold),np.float32))[which]).float()
    mass=torch.tensor(weights(key,spec['sources'][key])[ids[samples]]).float()
    model=policy(fit,info,state,menu)
    old=scores(model,batch,mask)
    calibration=deepcopy(model)
    rng=torch.random.get_rng_state()
    desc=dict(version=VERSION,**dims)
    adapter.install(model,desc)
    assert torch.equal(rng,torch.random.get_rng_state())
    zero=scores(model,extended,mask)
    assert torch.equal(old[0],zero[0]) and torch.equal(old[1],zero[1])
    main=fit.loss(model,extended,mass,operation_mask=mask)
    extra=adapter.additional(model,targets,mass)
    assert torch.isfinite(main+extra)
    (main+extra).backward()
    gradients={}
    for name,p in model.directions.named_parameters():
        assert p.grad is None or torch.isfinite(p.grad).all(),name
        gradients[name]=int(torch.count_nonzero(p.grad)) if p.grad is not None else 0
    with torch.no_grad():
        for h in ('operation','query','previous'):
            w=getattr(model.directions,h).weight
            w.copy_(((torch.arange(w.numel()).view_as(w)%19)-9)/256)
        changed=scores(model,extended,mask)
        adapter.frozen_arguments(calibration,desc,model.state_dict())
        assert torch.equal(scores(calibration,batch,mask)[1][:,:,:raw.constants],changed[1][:,:,:raw.constants])
        js=parity(fit,model,desc,raw,a,key,which,x,extended)
    return dict(pack=key,source=proof['packed'],features=proof['cache'],rows=ids.tolist(),
                choices=len(which),labels=token(extended[-1].tolist()),zeroLogitsEqual=True,
                frozenConstantPointersEqual=True,rngPreserved=True,gradients=gradients,
                parity=js,primary=float(main.detach()),auxiliary=float(extra.detach()))


def check():
    torch.set_num_threads(1)
    torch.manual_seed(731)
    path=lineage/base/'schedule.json'
    spec=read(path)
    parent=parent_path(spec,'wireVSS')
    fit=load_fit()
    info,state=fit.unpack(parent)
    assert spec['parents']['wireVSS']==digest(parent)
    # First entries by physical order, no benchmark-conditioned selection.
    keys=list(spec['sources'])
    runs_=[]
    for family in ('mass38/paths100-whole-','mass38/paths100-pieces-','mass38/sketch127-',
                   'trunk59/s1/bound54-mass38-pairs39-00'):
        key=next(k for k in keys if k.startswith(family))
        ids=np.arange(12)
        record=check_batch(fit,spec,info,state,key,ids)
        runs_.append(record)
        print(key,record['parity'],flush=True)
    for name in ('operation.weight','query.weight','previous.weight','endpoints.weight','distance.weight'):
        assert sum(r['gradients'][name] for r in runs_)>0,name
    assert sum(r['parity']['unambiguousPrevious'] for r in runs_)>0
    return dict(stage=stage,source=digest(parent),schedule=digest(path),
             implementation={str(f.relative_to(root)):digest(f) for f in
                [*sorted(here.glob('*.py')),*sorted(here.glob('*.mjs')),
                 root/'models/common/training/policy.py',root/'models/common/assets/kernels.wasm']},
             batches=runs_)


if __name__=='__main__':
    arg=ArgumentParser()
    arg.add_argument('result',type=Path)
    path=arg.parse_args().result
    assert not path.exists()
    print(dump(path,check()))
