"""Fixed-domain rehearsal and retention loss on the frozen, shared VSS decision states."""
from collections import Counter
from copy import deepcopy
from pathlib import Path
import json
import random
import subprocess
import sys
import time
import numpy as np
import torch
import torch.nn.functional as F
from delta33 import ROOT,AUDIT,BASE,digest,compact,save,parent
sys.path.insert(0,str(BASE/'profile32'))
from fit32 import prior,schedule
from common.training.data import extras,RESERVED

HERE=Path(__file__).resolve().parent


def pack(mode):
    controls=random.Random(731).sample(list(prior.rehearsal_data()),128)
    old={g['session'][0]['session'] for g in controls if 'session' in g}
    know=[g for g in extras('knowledge',['train'])
          if g[0]['session'] not in old and not any(RESERVED.search(r['calls']) for r in g)]
    more=[{'session':g,'extra':True} for g in random.Random(731).sample(know,128)]
    trace=[]
    with subprocess.Popen(['node',HERE/'encode33.mjs',mode],stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True) as worker:
        header=prior.read(worker)
        n=header['training']
        groups=[{'slice':[i,i+16]} for i in range(0,n,16)]+controls+more
        arrays=prior.pack(worker,header,groups,current_values=trace)
        worker.stdin.close()
        assert not worker.wait()
    assert len(trace)==len(arrays['lens'])
    counts=Counter(t['category'] for t in trace)
    assert counts['direction']==205 and counts['abstain']==84 and counts['rehearsal']==241
    assert counts['node']==14 and counts['social']==42 and counts['backward']==846
    print('packed',counts,flush=True)
    record=dict(controls=digest(compact(controls)),knowledge=digest(compact(more)),backward=header['source'],
                counts=counts,trace=trace,targets=digest(arrays['gold'].tobytes()))
    path=AUDIT/(mode+'-replay.json')
    if path.exists():
        assert json.loads(path.read_bytes())==record
    else:
        with path.open('x') as f:json.dump(record,f,separators=(',',':'));f.write('\n')
    return header['config'],arrays,trace,digest(path.read_bytes())


def run(mode):
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    menu,arrays,trace,replay=pack(mode)
    bases=[parent(mode,s) for s in [731,732,733]]
    info,all_weights=prior.unpack(bases[0])
    assert info['dataset']==menu['dataset']
    assert 'binding.weight' in all_weights
    # The binding tensor is added after operation choice in the argument scorer.
    # Confirm all weights used in the operation states are shared across orders.
    weights={k:v for k,v in all_weights.items() if k!='binding.weight'}
    for f in bases[1:]:
        meta,tensors=prior.unpack(f)
        assert meta['roles']==info['roles'] and meta['dataset']==info['dataset']
        assert set(tensors)==set(all_weights)
        assert all(torch.equal(tensors[k],w) for k,w in weights.items())
    batch=prior.Batches(menu,arrays,'cpu',4)
    mapping=prior.frozen_roles(batch,info['roles'])
    network=prior.load_policy({**menu,'context':info['context']},batch,info,weights).eval()
    network.requires_grad_(False)
    assert all(torch.equal(network.state_dict()[k],w) for k,w in weights.items())
    hidden,*_=prior.representations(network,batch,[])
    gold=torch.as_tensor(batch.gold,dtype=torch.long)
    labels=gold[:,2]
    first=torch.as_tensor(batch.before[:len(trace)],dtype=torch.long)
    assert torch.equal(gold[first,0],torch.arange(len(trace)))
    categories=[t['category'] for t in trace]
    idx=gold[:,0]
    social=torch.tensor([x=='social' for x in categories])[idx]
    legacy=torch.tensor([x in ('backward','rehearsal','knowledge','node') for x in categories])[idx]
    teacher=network.op(hidden).softmax(-1)

    @torch.no_grad()
    def report(head):
        predicted=head(hidden).argmax(-1)
        return {name:dict(total=categories.count(name),firstRight=sum(int(predicted[first[i]]==labels[first[i]])
                for i,c in enumerate(categories) if c==name)) for name in sorted(set(categories))}
    initial=report(network.op)
    for seed,path in zip([731,732,733],bases):
        order=schedule(batch,seed)
        tag=digest(compact([[b.tolist() for b in e] for e in order]))
        for arm,boost in [('control',0.),('joint',289/42)]:
            started=time.monotonic()
            head=deepcopy(network.op).requires_grad_(True)
            weight=torch.where(social,boost,1.)
            opt=torch.optim.AdamW(head.parameters(),lr=.002)
            losses=[]
            for epoch in order:
                total=0.
                for ids in epoch:
                    opt.zero_grad(set_to_none=True)
                    probs=head(hidden[ids]).log_softmax(-1)
                    ce=F.nll_loss(probs,labels[ids],reduction='none')*weight[ids]
                    kl=F.kl_div(probs,teacher[ids],reduction='none').sum(1)*legacy[ids]
                    loss=(ce+kl).mean()
                    loss.backward()
                    torch.nn.utils.clip_grad_norm_(head.parameters(),1.,error_if_nonfinite=True)
                    opt.step()
                    total+=float(loss.detach())*len(ids)
                losses.append(total/len(gold))
            name=f'{mode}-{arm}-{seed}'
            cfg=dict(mode=mode,arm='frozen',corpus='profile33',fit=arm,inputCondition='input1',
                     context=info['context'],menu=info['dataset'],seed=seed,parent=path.stem,
                     source=digest(path.read_bytes()),order=tag,replay=replay,training=digest(Path(__file__).read_bytes()),
                     encoder=digest((HERE/'encode33.mjs').read_bytes()),decisions=len(gold),turns=len(trace),
                     active=int((weight>0).sum()),distilled=int(legacy.sum()),socialWeight=boost,torch=torch.__version__)
            record=save(cfg,head,name)
            record.update(roles=mapping,firstBefore=initial,firstBeforeQuantization=report(head),
                          lossPerDecision=losses,fitSeconds=time.monotonic()-started)
            with (AUDIT/(name+'.json')).open('x') as f:json.dump(record,f,indent=2);f.write('\n')
            print(name,record['firstBeforeQuantization'],flush=True)


if __name__=='__main__':
    run(sys.argv[1])
