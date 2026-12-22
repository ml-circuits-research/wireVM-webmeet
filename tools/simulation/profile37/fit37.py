"""Supervise the VSS score argument with the direction, preserving both magnitudes."""
from pathlib import Path
import json
import subprocess
import sys
import time
import numpy as np
import torch
from archive37 import AUDIT,BASE,OUT,parent,compact,digest,save
sys.path.insert(0,str(BASE))
from fit import pack,read,unpack,Batches,load_policy
from refit import frozen_roles

HERE=Path(__file__).resolve().parent
SEEDS=(731,732,733)


def encode(mode):
    rows=[]
    with subprocess.Popen(['node',HERE/'encode.mjs',mode],stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True) as worker:
        header=read(worker)
        assert header['count']==205
        groups=[{'slice':[j,j+16]} for j in range(0,205,16)]
        arrays=pack(worker,header,groups,current_values=rows)
        worker.stdin.close()
        assert not worker.wait()
    prior=json.loads((AUDIT.parent/'profile33'/(mode+'-replay.json')).read_bytes())
    active=[t for t in prior['trace'] if t['category']=='direction']
    for r,d in zip(rows,active,strict=True):
        assert r['key']==d['key'] and r['request']==d['message']
        assert r['syntax']==d['input'] and r['before']==d['before']
    assert len(rows)==205 and sum(r['direction']==1 for r in rows)==102
    marked=[r['values'] for r in rows]
    evidence=dict(rows=rows,targets=digest(arrays['gold'].tobytes()),values=digest(compact(marked)),
                  scores=header['scores'],menu=header['config']['dataset'])
    file=AUDIT/(mode+'-teaching.json')
    if file.exists():assert evidence==json.loads(file.read_bytes())
    else:
        with file.open('x') as f:f.write(compact(evidence).decode()+'\n')
    return header['config'],arrays,rows,header['scores'],digest(file.read_bytes())


@torch.no_grad()
def collect(mode,menu,arrays,rows,candidates):
    info,initial=unpack(parent(mode,SEEDS[0]))
    # The parent's world and operation weights affect only operation choice.
    # Its learned binding contribution has been collected in JS for each seed.
    state={k:v for k,v in initial.items() if k not in ('binding.weight','worldOps.weight')}
    for seed in SEEDS[1:]:
        meta,tensors=unpack(parent(mode,seed))
        assert meta['roles']==info['roles'] and meta['dataset']==info['dataset']==menu['dataset']
        assert all(torch.equal(v,tensors[k]) for k,v in state.items() if not k.startswith('op.'))
    batch=Batches(menu,arrays,'cpu',4)
    remap=frozen_roles(batch,info['roles'])
    model=load_policy({**menu,'context':info['context']},batch,info,state).eval()
    model.requires_grad_(False)
    assert all(torch.equal(model.state_dict()[k],v) for k,v in state.items())
    base,keys,roles=[],[],[]
    for i in range(0,len(rows),4):
        ids=np.arange(i,min(i+4,len(rows)))
        enc,inp,types,index,labels=batch.batch(ids)
        _,scores,_,vectors,visible=model(model.embed(*enc),inp,types,index,
                                         labels[:,1],labels[:,2],training_features=True)
        for j,(t,step,op,*args) in enumerate(labels.tolist()):
            r=rows[t]
            if step!=r['step']:continue
            slot=r['slot']
            assert op==r['op'] and args[slot]==candidates[2+r['direction']] and t==len(base)
            ids,=torch.where(model.domain[op,slot][types[index[j]]]&visible[j])
            assert ids.tolist()==candidates
            base.append(scores[j,slot,ids])
            keys.append(vectors[j,ids]/vectors.shape[-1]**.5)
            roles.append(op*model.arity+slot)
    assert len(keys)==len(rows)
    return info,torch.stack(base),torch.stack(keys),torch.tensor(roles),len(state['role.weight']),remap


def loss(z,wanted):
    return z.logsumexp(-1)-torch.where(wanted,z,-torch.inf).logsumexp(-1)


def fit(rows,menu,seed,base,keys,index,n):
    current=[r['values'] for r in rows]
    vocab=sorted({k for values in current for k in values})
    assert vocab[0]>0 and vocab[-1]<menu['bins']
    position={x:j for j,x in enumerate(vocab)}
    counts=torch.zeros(len(rows),len(vocab))
    for i,values in enumerate(current):
        for k in values:counts[i,position[k]]+=1.
    wanted=torch.tensor([[r['direction']*c>0 for c in (-2,-1,0,1,2)] for r in rows])
    assert torch.all(wanted.sum(1)==2)
    def slope(inputs,basis,table):
        return torch.bmm(basis,(inputs@table).unsqueeze(2)).squeeze(2)
    table=torch.nn.Parameter(torch.zeros(len(vocab),keys.shape[-1]))
    optimizer=torch.optim.AdamW([table],lr=.002)
    rng=np.random.default_rng(seed)
    schedule=[rng.permutation(len(rows)).tolist() for _ in range(40)]
    losses=[]
    for order in schedule:
        total=0.
        for start in range(0,len(order),16):
            ids=order[start:start+16]
            optimizer.zero_grad(set_to_none=True)
            z=base[ids]+slope(counts[ids],keys[ids],table)
            cost=loss(z,wanted[ids])
            cost.mean().backward()
            torch.nn.utils.clip_grad_norm_([table],1.,error_if_nonfinite=True)
            optimizer.step()
            total+=float(cost.detach().sum())
        losses.append(total/len(rows))
    with torch.no_grad():
        delta=slope(counts,keys,table).double()
    gain=torch.zeros(n,dtype=torch.double,requires_grad=True)
    stage=torch.optim.LBFGS([gain],max_iter=500,line_search_fn='strong_wolfe',
                            tolerance_grad=1e-8,tolerance_change=1e-11)
    history=[]
    def objective():
        stage.zero_grad(set_to_none=True)
        z=base.double()+delta*gain[index,None]
        cost=loss(z,wanted).sum()+.5*gain.square().sum()
        assert torch.isfinite(cost)
        cost.backward()
        history.append(float(cost.detach()))
        return cost
    stage.step(objective)
    objective()
    gain=gain.detach().float()
    assert not torch.count_nonzero(gain[torch.bincount(index,minlength=n)==0])
    result=torch.zeros(menu['bins'],keys.shape[-1])
    result[vocab]=table.detach()
    def stats(z):
        return dict(correct=int(wanted[torch.arange(len(rows)),z.argmax(-1)].sum()),
                    meanLoss=float(loss(z,wanted).mean()))
    report=dict(lossByEpoch=losses,roleLoss=history,roleCounts=torch.bincount(index,minlength=n).tolist(),
                gains=gain.tolist(),vocabulary=len(vocab),before=stats(base),
                fitted=stats(base+delta*gain[index,None]))
    def verify(weights):
        assert torch.equal(weights['gain.weight'],gain)
        diff=slope(counts,keys,weights['current.weight'][vocab])*gain[index,None]
        z=base+diff
        report['quantized']=stats(z)
        report['trainingLogits']=z.tolist()
    return dict([('current.weight',result),('gain.weight',gain)]),digest(compact(schedule)),report,verify


def run(mode):
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    menu,arrays,rows,ids,evidence=encode(mode)
    info,base,keys,roles,n,remap=collect(mode,menu,arrays,rows,ids)
    for i,seed in enumerate(SEEDS):
        name=f'{mode}-pointer-{seed}'
        path=parent(mode,seed)
        binding=torch.tensor([r['binding'][i] for r in rows])
        started=time.monotonic()
        learned,order,stats,verify=fit(rows,menu,seed,base+binding,keys,roles,n)
        cfg=dict(mode=mode,arm='frozen',fit='pointer',corpus='profile37',seed=seed,parent=path.stem,
                 source=digest(path.read_bytes()),context=info['context'],menu=menu['dataset'],bins=menu['bins'],
                 inputCondition='input1',order=order,contract=info['simulation']['contract'],
                 shape=info['simulation']['shape'],training=digest(Path(__file__).read_bytes()),
                 encoder=digest((HERE/'encode.mjs').read_bytes()),teaching=evidence,torch=torch.__version__)
        row=save(cfg,learned,name)
        _,updated=unpack(OUT/(name+'.zip'))
        verify(updated)
        row.update(stats=stats,roles=remap,fitSeconds=time.monotonic()-started)
        with (AUDIT/(name+'.json')).open('x') as f:json.dump(row,f,indent=2);f.write('\n')
        print(name,stats['before'],stats['quantized'],flush=True)


if __name__=='__main__':run(sys.argv[1])
