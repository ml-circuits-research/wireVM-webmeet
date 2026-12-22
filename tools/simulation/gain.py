"""Fit current-value contribution by argument role on all joint training calls."""
import argparse
from hashlib import sha256
import json
import numpy as np
import torch
from fit import ROOT, Batches, digest, load_policy, pack_weights, unpack
from mixed import load


@torch.no_grad()
def collect(model,batches,inputs):
    base,slope,roles,targets,checks = [],[],[],[],[]
    for turn,values in enumerate(inputs):
        enc,inp,types,rows,labels = batches.batch(np.array([turn]))
        args = model.embed(*enc),inp,types,rows,labels[:,1],labels[:,2]
        current = torch.tensor([values],dtype=torch.long)
        ops,empty,_,keys,available = model(*args,current_values=torch.zeros_like(current),training_features=True)
        pooled = model.current(current).sum(1)[0]
        scale = keys.shape[-1]**.5
        if turn%100==0:
            other,direct = model(*args,current_values=current)
            assert torch.equal(ops,other)
            print(turn,len(inputs),len(roles),flush=True)
        for i,(_,step,op,*pointers) in enumerate(labels.tolist()):
            for slot,j in enumerate(pointers):
                if j<0:
                    continue
                which, = torch.where(model.domain[op,slot][types[0]] & available[i])
                target, = torch.where(which==j)
                assert len(target)==1
                if len(which)==1:
                    continue
                scores=empty[i,slot,which]
                delta=keys[i,which]@pooled/scale
                if turn%100==0:
                    torch.testing.assert_close(scores+delta,direct[i,slot,which],rtol=1e-4,atol=1e-4)
                    checks.append([turn,step,op,slot,len(which)])
                base.append(scores)
                slope.append(delta)
                roles.append(op*model.arity+slot)
                targets.append(int(target))
    return base,slope,roles,targets,checks


def optimize(data,n):
    base,slope,roles,targets,checks=data
    lengths=torch.tensor(list(map(len,base)))
    rows=torch.repeat_interleave(torch.arange(len(roles)),lengths)
    gold=torch.cumsum(lengths,0)-lengths+torch.tensor(targets)
    index=torch.tensor(roles)
    score=torch.cat(base).double()
    delta=torch.cat(slope).double()
    coef=torch.zeros(n,dtype=torch.double,requires_grad=True)
    opt=torch.optim.LBFGS([coef],line_search_fn='strong_wolfe',max_iter=500,
                         tolerance_grad=1e-8,tolerance_change=1e-11,history_size=10)
    def losses(c):
        z=score+delta*c[index][rows]
        shift=z.new_full((len(index),),-torch.inf)
        shift.scatter_reduce_(0,rows,z.detach(),'amax')
        relative=z-shift[rows]
        total=torch.zeros_like(shift).scatter_add_(0,rows,relative.exp())
        return total.log()-relative[gold]
    history=[]
    def closure():
        opt.zero_grad()
        value=losses(coef).sum()+.5*coef.square().sum()
        assert torch.isfinite(value)
        value.backward()
        history.append(float(value.detach()))
        return value
    opt.step(closure)
    closure()
    assert history[-1]<history[0]
    fitted=coef.detach().float()
    stats=dict(iterations=opt.state[coef]['n_iter'],objective=history,
               atZero=history[0],atOne=float(losses(torch.ones_like(coef)).sum()),
               after=float(losses(fitted.double()).sum()),checks=len(checks),
               roleCounts=torch.bincount(index,minlength=n).tolist(),terms=len(index),
               validChoices=len(rows),gradient=float(coef.grad.abs().max()))
    return fitted,stats


def train(mode):
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    ctx='copied' if mode=='wireVSS' else 'sum'
    path=ROOT/'models'/mode/'weights/candidates/refit-100'/(mode+'-refit100-'+ctx+'.zip')
    info,state=unpack(path)
    assert digest(path)==json.loads(path.with_suffix('.json').read_bytes())['sha256']
    prior=info['simulation']
    assert prior['approved']==3029 and info['inputProjection']=='pointer'
    folder=ROOT/'runs/gain-100'
    folder.mkdir(exist_ok=True)
    out=folder/(mode+'-gain100-'+ctx+'.zip')
    assert not out.exists()
    menu,arrays,memory,_,_,turns,tables=load(mode,'interleaved',retain_current=True)
    assert len(memory)==9822 and turns==1372 and len(arrays['gold'])==29871
    assert arrays['interruptDigest']==prior['interruptDigest']
    assert tables=={k:prior['tableShas'][k] for k in ['008','016']}
    batches=Batches(menu,arrays,'cpu',1)
    raw={k:v for k,v in state.items() if k!='current.weight'}
    model=load_policy(dict(menu,context=ctx),batches,info,raw).eval()
    model.enable_input_projection(menu['bins'],'pointer')
    model.load_state_dict(state)
    model.requires_grad_(False)
    assert batches.roles==info['roles']
    n=len(state['role.weight'])
    data=collect(model,batches,arrays['current'])
    coeff,log=optimize(data,n)
    log['gains']=coeff.tolist()
    params=dict(corpus='gain100',context=ctx,arm='frozen',source=digest(path),seed=731,
                menu=menu['dataset'],tableShas=prior['tableShas'],trainingRecords=prior['trainingRecords'],
                interruptDigest=arrays['interruptDigest'],inputProjection='pointer',frozen=True,
                approved=prior['approved'],totalTurns=len(memory),decisions=len(arrays['gold']),
                additionalTables=tables,torch=torch.__version__,targetsSHA=sha256(arrays['gold'].tobytes()).hexdigest())
    pack_weights(out,{**state,'gain.weight':coeff},
                 dict(mode=mode,variant='twice',roles=info['roles'],context=ctx,dataset=menu['dataset'],
                      inputProjection='pointer',simulation=params,**({'keyCache':'exact-prefix'} if mode=='wireVSS' else {})))
    _,restored=unpack(out)
    assert all(torch.equal(restored[k],v) for k,v in state.items())
    assert torch.equal(restored['gain.weight'],coeff)
    with out.with_suffix('.json').open('x') as f:
        json.dump(dict(mode=mode,params=params,log=log,sha256=digest(out)),f,indent=2)
        f.write('\n')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('mode',choices=['toolVSS','wireVSS'])
    train(parser.parse_args().mode)
