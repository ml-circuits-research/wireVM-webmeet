"""One-sided first-decision supervision for genuinely blank continuations."""
from copy import deepcopy
import json
from pathlib import Path
import subprocess
import sys
import time
import numpy as np
import torch
import torch.nn.functional as F

from patch34 import AUDIT, codec, save
from fit33 import prior, schedule, pack
from delta33 import ROOT, compact, digest, parent

HERE=Path(__file__).resolve().parent


@torch.no_grad()
def blank(mode,menu,network,roles,trace):
    with subprocess.Popen(['node',HERE/'blank.mjs',mode],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as worker:
        head=prior.read(worker)
        assert menu==head['config']
        groups=[{'slice':[i,i+16]} for i in range(0,len(head['trace']),16)]
        arrays=prior.pack(worker,head,groups)
        worker.stdin.close()
        assert not worker.wait()
    source=[(i,t) for i,t in enumerate(trace) if t['category'] in ('direction','abstain')]
    assert len(source)==len(head['trace'])==289
    for (_,active),empty in zip(source,head['trace']):
        assert active['message']==empty['message'] and active['key']==empty['key']
        assert active['before']!=empty['before'] and empty['availableQuestions']==0
    b=prior.Batches(menu,arrays,'cpu',4)
    assert b.gold.shape==(289,2)  # only row and prefix position
    prior.frozen_roles(b,roles)
    result=[]
    for i in range(0,len(b.lens),4):
        enc,inp,types,rows,positions=b.batch(np.arange(i,min(i+4,len(b.lens))))
        # No supplied operation. Request only unmodified first-decision states.
        _,_,hidden,_,_=network(network.embed(*enc),inp,types,rows,positions[:,1],training_features=True)
        result.append(hidden)
    states=torch.cat(result)
    evidence=dict(rows=head['trace'],positions=digest(b.gold.tobytes()),states=digest(states.numpy().tobytes()))
    path=AUDIT/(mode+'-blank.json')
    if path.exists():assert evidence==json.loads(path.read_bytes())
    else:
        with path.open('x') as f:json.dump(evidence,f,indent=2);f.write('\n')
    return states,torch.tensor([i for i,_ in source]),digest(path.read_bytes())


def run(mode):
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    old=codec.AUDIT/(mode+'-replay.json')
    assert old.is_file()
    menu,arrays,trace,replay=pack(mode)
    assert replay==digest(old.read_bytes())
    bases=[parent(mode,s) for s in [731,732,733]]
    info,all_weights=prior.unpack(bases[0])
    weights={k:v for k,v in all_weights.items() if k!='binding.weight'}
    assert info['dataset']==menu['dataset']
    for path in bases[1:]:
        meta,state=prior.unpack(path)
        assert meta['roles']==info['roles'] and meta['dataset']==info['dataset']
        assert all(torch.equal(state[k],v) for k,v in weights.items())
    batch=prior.Batches(menu,arrays,'cpu',4)
    prior.frozen_roles(batch,info['roles'])
    model=prior.load_policy({**menu,'context':info['context']},batch,info,weights).eval()
    model.requires_grad_(False)
    assert all(torch.equal(model.state_dict()[k],v) for k,v in weights.items())
    empty,matched,ledger=blank(mode,menu,model,info['roles'],trace)
    hidden,*_=prior.representations(model,batch,[])
    labels=torch.as_tensor(batch.gold[:,2],dtype=torch.long)
    idx=torch.as_tensor(batch.gold[:,0],dtype=torch.long)
    first=torch.as_tensor(batch.before[:len(trace)],dtype=torch.long)
    assert torch.equal(idx[first],torch.arange(len(trace)))
    close=menu['ops'].index('tool.profile-close')
    assert torch.all(labels[first[matched]]==close)
    found=torch.full((len(labels),),-1,dtype=torch.long)
    found[first[matched]]=torch.arange(len(matched))
    explicit={r['key'] for r in json.loads((ROOT.parent/
        'sop-llm-dataset/datasets/common/simulation/batches/profile31/replies.json').read_bytes())['result']
              if r.get('category')=='interview'}
    categories=['explicit' if t['key'] in explicit else t['category'] for t in trace]
    assert categories.count('explicit')==14 and categories.count('social')==28
    weight=torch.tensor([289/42 if k=='explicit' else 0. if k=='social' else 1. for k in categories])[idx]
    legacy=torch.tensor([k in ('backward','rehearsal','knowledge','node') for k in categories])[idx]
    teacher=model.op(hidden).softmax(-1)
    alternatives=torch.arange(teacher.shape[1])!=close

    @torch.no_grad()
    def diagnosis(head):
        prediction=head(hidden[first]).argmax(-1)
        return dict(explicit=sum(int(prediction[i]==labels[first[i]]) for i,k in enumerate(categories) if k=='explicit'),
                    activeClose=int((prediction[matched]==close).sum()),blankClose=int((head(empty).argmax(-1)==close).sum()))

    initial=diagnosis(model.op)
    for seed,path in zip([731,732,733],bases):
        order=schedule(batch,seed)
        tag=digest(compact([[b.tolist() for b in e] for e in order]))
        assert tag==json.loads((codec.AUDIT/f'{mode}-control-{seed}.json').read_bytes())['params']['order']
        for arm in ('request','partial'):
            started=time.monotonic()
            head=deepcopy(model.op).requires_grad_(True)
            opt=torch.optim.AdamW(head.parameters(),lr=.002)
            losses=[]
            for epoch in order:
                total=0.
                pairs=0
                for ids in epoch:
                    opt.zero_grad(set_to_none=True)
                    probs=head(hidden[ids]).log_softmax(-1)
                    ce=F.nll_loss(probs,labels[ids],reduction='none')*weight[ids]
                    kl=F.kl_div(probs,teacher[ids],reduction='none').sum(1)*legacy[ids]
                    loss=(ce+kl).sum()
                    if arm=='partial':
                        extra=found[ids]
                        selected=extra[extra>=0]
                        if len(selected):
                            z=head(empty[selected])
                            loss+=(z.logsumexp(-1)-z[:,alternatives].logsumexp(-1)).sum()
                            pairs+=len(selected)
                    total+=float(loss.detach())
                    (loss/len(ids)).backward()
                    torch.nn.utils.clip_grad_norm_(head.parameters(),1.,error_if_nonfinite=True)
                    opt.step()
                assert pairs==(289 if arm=='partial' else 0)
                losses.append(total/len(labels))
            name=f'{mode}-{arm}-{seed}'
            cfg=dict(mode=mode,arm='frozen',corpus='profile34',fit=arm,inputCondition='input1',
                     context=info['context'],menu=menu['dataset'],seed=seed,parent=path.stem,
                     source=digest(path.read_bytes()),order=tag,replay=replay,blank=ledger,
                     training=digest(Path(__file__).read_bytes()),encoder=digest((HERE/'blank.mjs').read_bytes()),
                     negativePerPass=pairs,active=int((weight>0).sum()),socialWeight=289/42,torch=torch.__version__)
            row=save(cfg,head,name)
            row.update(firstBefore=initial,firstBeforeQuantization=diagnosis(head),
                       lossPerDecision=losses,fitSeconds=time.monotonic()-started)
            with (AUDIT/(name+'.json')).open('x') as f:json.dump(row,f,indent=2);f.write('\n')
            print(name,row['firstBeforeQuantization'],flush=True)


if __name__=='__main__':
    run(sys.argv[1])
