"""Train a current-value projection and the policy's operation head on paired replay data."""
from collections import Counter
from pathlib import Path
import json
import random
import subprocess
import sys
import time

from archive import ROOT, AUDIT, source, save, digest, compact
sys.path.insert(0,str(ROOT/'tools/simulation'))
from fit import Batches, unpack, read, pack, load_policy, rehearsal_data
from refit import frozen_roles
import numpy as np
import torch
import torch.nn.functional as F
from torch import nn

HERE=Path(__file__).parent
arms=['directions','openings','abstention','group']


def inputs(mode):
    controls=random.Random(731).sample(list(rehearsal_data()),128)
    with subprocess.Popen(['node',HERE/'encode.mjs',mode],stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True) as worker:
        head=read(worker)
        n=head['training']
        groups=[{'slice':[j,j+16]} for j in range(0,n,16)]+controls
        terms=[]
        arrays=pack(worker,head,groups,current_values=terms)
        worker.stdin.close()
        assert not worker.wait()
    assert len(terms)==len(arrays['lens'])
    details={k:head[k] for k in ['inputs','decisions','training','scores']}
    details.update(controls=digest(compact(controls)),terms=digest(compact(terms)),
                   counts=dict(Counter(t['kind'] for t in terms)),targets=digest(arrays['gold'].tobytes()))
    return head['config'],arrays,terms,details


@torch.no_grad()
def representations(model, batches, score_keys):
    # Learn on precomputed states only because the recurrent encoder and all key weights stay frozen.
    # No prefix beyond the labelled decision can enter those tensors.
    states=[]
    keys=[]
    masks=[]
    positions=[]
    alternatives=[]
    for i in range(0,len(batches.lens),4):
        turns=np.arange(i,min(i+4,len(batches.lens)))
        enc,inp,types,rows,labels=batches.batch(turns)
        ops,scores,hidden,all_keys,visible=model(model.embed(*enc),inp,types,rows,labels[:,1],labels[:,2],training_features=True)
        torch.testing.assert_close(ops,model.op(hidden))
        states.append(hidden)
        for r,label in enumerate(labels.tolist()):
            turn,step,op,*args=label
            for slot,gold in enumerate(args):
                if gold<0:
                    continue
                inds,=torch.where(model.domain[op,slot][types[rows[r]]]&visible[r])
                assert gold in inds
                if len(inds)==1:
                    continue
                decision=batches.before[turn]+len(torch.where(labels[:r,0]==turn)[0])
                assert np.array_equal(label,batches.gold[decision])
                role=op*model.arity+slot
                q=model.query(torch.cat((hidden[r],model.role.weight[role])))
                legal=all_keys[r,inds]
                torch.testing.assert_close(legal@q/q.numel()**.5,scores[r,slot,inds],atol=2e-4,rtol=1e-4)
                target=inds==gold
                # The assigned direction admits either magnitude. Do not grade an exact intensity.
                if gold in score_keys:
                    pole=score_keys.index(gold)
                    assert pole!=2
                    twin=score_keys[1-pole if pole<2 else 7-pole]
                    target |= inds==twin
                    assert int(target.sum())==2
                keys.append(legal)
                masks.append(target)
                positions.append([decision,role])
        if i%100==0:print('cached',i,len(batches.lens),flush=True)
    h=torch.cat(states)
    assert h.shape[0]==len(batches.gold)
    return h,keys,masks,torch.tensor(positions)


def chunks(batch,seed):
    schedule=[]
    rng=np.random.default_rng(seed)
    for _ in range(5):
        order=rng.permutation(len(batch.lens))
        schedule.append([order[i:i+8] for i in range(0,len(order),8)])
    return schedule


def learn(mode,model,cache,menu,batch,terms,base,arm,seed):
    name=f'{mode}-{arm}-{seed}'
    path=AUDIT/(name+'.json')
    assert not path.exists()
    started=time.monotonic()
    torch.manual_seed(seed)
    h,keys,masks,positions=cache
    weights=[1 if t['kind'] in ['direction','rehearsal'] or
             t['kind']=='opening' and arm!='directions' or
             t['kind']=='abstain' and arm in ['abstention','group'] else 0 for t in terms]
    full=[t['values']+(t['crossed'] if arm=='group' else []) for t in terms]
    vocab=sorted(set([0]+[i for row in full for i in row]))
    mapping={k:i for i,k in enumerate(vocab)}
    values=nn.utils.rnn.pad_sequence([torch.tensor([mapping[k] for k in row],dtype=torch.long)
                                      for row in full],batch_first=True)
    current=nn.Embedding(len(vocab),192,padding_idx=0)
    nn.init.zeros_(current.weight)
    op=nn.Linear(192,model.op.weight.shape[0])
    op.load_state_dict(model.op.state_dict())
    opt=torch.optim.AdamW([{'params':op.parameters(),'lr':.00015},
                           {'params':current.parameters(),'lr':.002}])
    gold=torch.from_numpy(batch.gold).long()
    weight=torch.tensor(weights,dtype=torch.float32)
    schedule=chunks(batch,seed)
    runs=[]
    for epoch,blocks in enumerate(schedule):
        total=0.
        for turns in blocks:
            opt.zero_grad(set_to_none=True)
            sel=np.concatenate([np.arange(batch.before[t],batch.before[t]+batch.actions[t]) for t in turns])
            ids=torch.tensor(sel,dtype=torch.long)
            lookup=torch.full((len(h),),-1,dtype=torch.long)
            lookup[ids]=torch.arange(len(sel))
            current_pos=gold[ids,0]
            state=h[ids]+current(values[current_pos]).sum(1)
            w=weight[current_pos]
            logits=op(state)
            loss=(F.cross_entropy(logits,gold[ids,2],reduction='none')*w).sum()
            indices,=torch.where(lookup[positions[:,0]]>=0)
            if len(indices):
                rows,roles=positions[indices].T
                ix=lookup[rows]
                wanted=nn.utils.rnn.pad_sequence([masks[k] for k in indices],batch_first=True)
                padded=nn.utils.rnn.pad_sequence([keys[k] for k in indices],batch_first=True)
                count=torch.tensor([len(keys[k]) for k in indices])
                query=model.query(torch.cat((state[ix],model.role(roles)),1))
                scores=torch.bmm(padded,query.unsqueeze(2)).squeeze(2)/192**.5
                scores=scores.masked_fill(torch.arange(scores.shape[1])[None]>=count[:,None],-torch.inf)
                valid=scores.masked_fill(~wanted,-torch.inf)
                loss+=((scores.logsumexp(-1)-valid.logsumexp(-1))*w[ix]).sum()
            assert torch.isfinite(loss)
            (loss/len(sel)).backward()
            nn.utils.clip_grad_norm_([*op.parameters(),*current.parameters()],1.,error_if_nonfinite=True)
            opt.step()
            total+=float(loss.detach())
        runs.append(total/len(gold))
    assert not torch.count_nonzero(current.weight[0])
    full_weight=torch.zeros(menu['bins'],192)
    full_weight[vocab]=current.weight.detach()
    params={**base,'mode':mode,'fit':arm,'corpus':'profile31','arm':'frozen','seed':seed,
            'groupValues':arm=='group','epochs':len(runs),'used':sum(weights),
            'order':digest(compact([[b.tolist() for b in blocks] for blocks in schedule])),
            'features':digest(compact(full)),'torch':torch.__version__}
    record=save(name,params,{'op.weight':op.weight.detach(),'op.bias':op.bias.detach(),'current.weight':full_weight})
    record.update(lossPerScheduledDecision=runs,fitSeconds=time.monotonic()-started)
    with path.open('x') as f:json.dump(record,f,indent=2);f.write('\n')
    print(name,runs,record['fitSeconds'],flush=True)


def run(mode):
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    menu,arrays,terms,details=inputs(mode)
    print('packed',details['counts'],len(arrays['gold']),flush=True)
    parent=source(mode)
    info,state=unpack(parent)
    assert info['dataset']==menu['dataset']
    batch=Batches(menu,arrays,'cpu',4)
    details['roles']=frozen_roles(batch,info['roles'])
    model=load_policy({**menu,'context':info['context']},batch,info,state).eval()
    model.requires_grad_(False)
    assert all(torch.equal(model.state_dict()[k],v) for k,v in state.items())
    cache=representations(model,batch,details['scores'])
    evidence=AUDIT/(mode+'-packed.json')
    if evidence.exists():assert json.loads(evidence.read_bytes())==details
    else:
        with evidence.open('x') as f:json.dump(details,f,indent=2);f.write('\n')
    base=dict(source=digest(parent.read_bytes()),data=digest(evidence.read_bytes()),context=info['context'],
              menu=info['dataset'],turns=len(batch.lens),decisions=len(batch.gold),
              training=digest(Path(__file__).read_bytes()),transform=digest((HERE/'feature.mjs').read_bytes()))
    for seed in [731,732,733]:
        for arm in arms:learn(mode,model,cache,menu,batch,terms,base,arm,seed)


if __name__=='__main__':
    run(sys.argv[1])
