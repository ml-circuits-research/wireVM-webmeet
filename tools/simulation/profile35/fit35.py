"""Learn one operation adjustment per encoded world class, including STOP."""
from copy import deepcopy
import json
from pathlib import Path
import subprocess
import sys
import time
import numpy as np
import torch
import torch.nn.functional as F

from matrix import AUDIT, codec, save
sys.path.insert(0,str(codec.BASE/'profile34'))
from fit34 import blank
from fit33 import prior, schedule, pack
from delta33 import ROOT, compact, digest, parent

HERE=Path(__file__).resolve().parent


def class_inputs(mode,menu,arrays,batch,trace,matched):
    captured=json.loads(subprocess.check_output(['node',HERE/'capture.mjs',mode]))
    height,width=captured['height'],captured['width']
    assert width==len(menu['ops']) and captured['menu']==menu['dataset']
    rows,origins=captured.pop('rows'),captured['origins']
    codes=torch.zeros(len(trace),height)
    blank_codes=torch.zeros(len(matched),height)
    sizes=arrays['sizes']
    start=np.cumsum(sizes)-sizes
    state=np.zeros(len(sizes),bool)
    features=sizes>1
    source=arrays['terms'][start[features]+1]
    assert set(source).issubset(origins)
    state[features]=source==origins[0]
    for i,(at,n) in enumerate(zip(batch.starts,batch.lens)):
        syms=arrays['wire'][at:at+n]
        selected=state[syms]
        # The only current-world symbols are the contiguous leading segment.
        assert np.array_equal(selected,np.arange(n)<selected.sum())
        classes=sorted(set(arrays['types'][syms[selected]].tolist()))
        assert all(0<=k<height for k in classes)
        if i<len(rows):
            assert rows[i]['key']==trace[i]['key'] and rows[i]['live']==classes
        codes[i,classes]=1.
    for j,i in enumerate(matched.tolist()):
        assert rows[i]['key']==trace[i]['key']
        blank_codes[j,rows[i]['empty']]=1.
    evidence=dict(**captured,source=digest(compact(rows)),liveCheck=len(rows),
                  active=codes.sum(0).long().tolist(),blank=blank_codes.sum(0).long().tolist(),
                  pairedChange=int((codes[matched]!=blank_codes).any(dim=1).sum()),
                  training=digest(codes.numpy().tobytes()),counterparts=digest(blank_codes.numpy().tobytes()))
    path=AUDIT/(mode+'-classes.json')
    if path.exists():assert evidence==json.loads(path.read_bytes())
    else:
        with path.open('x') as f:json.dump(evidence,f,indent=2);f.write('\n')
    print('verified',len(rows),'world boundaries and',evidence['pairedChange'],'different pairs',flush=True)
    return codes,blank_codes,[height,width],captured['contract'],digest(path.read_bytes())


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
    codes,blank_codes,shape,contract,stats=class_inputs(mode,menu,arrays,batch,trace,matched)
    hidden,*_=prior.representations(model,batch,[])
    labels=torch.as_tensor(batch.gold[:,2],dtype=torch.long)
    idx=torch.as_tensor(batch.gold[:,0],dtype=torch.long)
    first=torch.as_tensor(batch.before[:len(trace)],dtype=torch.long)
    assert torch.equal(idx[first],torch.arange(len(trace)))
    features=codes[idx]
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
    def diagnosis(head,proj):
        prediction=(head(hidden[first])+codes@proj).argmax(-1)
        return dict(explicit=sum(int(prediction[i]==labels[first[i]]) for i,k in enumerate(categories) if k=='explicit'),
                    activeClose=int((prediction[matched]==close).sum()),blankClose=int(((head(empty)+blank_codes@proj).argmax(-1)==close).sum()))

    initial=diagnosis(model.op,torch.zeros(shape))
    for seed,path in zip([731,732,733],bases):
        order=schedule(batch,seed)
        tag=digest(compact([[b.tolist() for b in e] for e in order]))
        assert tag==json.loads((codec.AUDIT/f'{mode}-control-{seed}.json').read_bytes())['params']['order']
        assert tag==json.loads((AUDIT.parent/'profile34'/f'{mode}-partial-{seed}.json').read_bytes())['params']['order']
        arm='world'
        started=time.monotonic()
        head=deepcopy(model.op).requires_grad_(True)
        proj=torch.nn.Parameter(torch.zeros(shape))
        params=list(head.parameters())+[proj]
        opt=torch.optim.AdamW(params,lr=.002)
        losses=[]
        for epoch in order:
            total=0.
            pairs=0
            for ids in epoch:
                opt.zero_grad(set_to_none=True)
                probs=(head(hidden[ids])+features[ids]@proj).log_softmax(-1)
                ce=F.nll_loss(probs,labels[ids],reduction='none')*weight[ids]
                kl=F.kl_div(probs,teacher[ids],reduction='none').sum(1)*legacy[ids]
                loss=(ce+kl).sum()
                extra=found[ids]
                selected=extra[extra>=0]
                if len(selected):
                    z=head(empty[selected])+blank_codes[selected]@proj
                    loss+=(z.logsumexp(-1)-z[:,alternatives].logsumexp(-1)).sum()
                    pairs+=len(selected)
                total+=float(loss.detach())
                (loss/len(ids)).backward()
                torch.nn.utils.clip_grad_norm_(params,1.,error_if_nonfinite=True)
                opt.step()
            assert pairs==289
            losses.append(total/len(labels))
        name=f'{mode}-{arm}-{seed}'
        cfg=dict(mode=mode,arm='frozen',corpus='profile35',fit=arm,inputCondition='input1',
                 context=info['context'],menu=menu['dataset'],seed=seed,parent=path.stem,
                 source=digest(path.read_bytes()),order=tag,replay=replay,blank=ledger,
                 training=digest(Path(__file__).read_bytes()),encoder=digest((HERE/'capture.mjs').read_bytes()),
                 contract=contract,shape=shape,classes=stats,
                 negativePerPass=pairs,active=int((weight>0).sum()),socialWeight=289/42,torch=torch.__version__)
        row=save(cfg,head,proj,name)
        row.update(firstBefore=initial,firstBeforeQuantization=diagnosis(head,proj),
                   lossPerDecision=losses,fitSeconds=time.monotonic()-started)
        with (AUDIT/(name+'.json')).open('x') as f:json.dump(row,f,indent=2);f.write('\n')
        print(name,row['firstBeforeQuantization'],flush=True)


if __name__=='__main__':
    run(sys.argv[1])
