"""Paired continuation of complete policies. Submit model work via pworker."""
import hashlib
import json
import sys
import time
from pathlib import Path

import numpy as np
import torch

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from fit import ROOT, Batches, unpack, digest, loss, pack_weights
from train import MODELS

read=lambda p: json.loads(p.read_bytes())
out=ROOT/'runs/web31'
def sha(obj):
    return hashlib.sha256(json.dumps(obj,sort_keys=True).encode()).hexdigest()

def data(path, info, device='cuda'):
    meta=read(path.with_suffix('.json'))
    assert meta['trace']==digest(path.with_suffix('.jsonl'))
    assert meta['menu']['dataset']==info['dataset']
    with np.load(path.with_suffix('.npz'),allow_pickle=False) as z:
        arrays={k:z[k] for k in z.files if k not in ('atoms','memory')}
    assert not np.any(arrays['dev'])
    b=Batches(meta['menu'],arrays,device,12)
    codes={r:i+1 for i,r in enumerate(info['roles'])}
    mapping=np.array([0]+[codes.get(r,0) for r in b.roles],dtype=np.int32)
    b.edges[:,1]=mapping[b.edges[:,1]]
    b.roles=info['roles']
    return b,meta,arrays.get('mask')

def groups(b,menu):
    by_count={}
    for j in range(1372+380,1372+380+4035):
        start=int(b.before[j])
        ops=b.gold[start:start+b.actions[j],2]
        if ops[-1]==0 and len(ops)>1 and all((menu['ops'][k] or '').startswith('tool.draw-') for k in ops[:-1]):
            by_count.setdefault(len(ops),[]).append(j)
    return by_count

def schedule(seed,new,original,pools,confirmed):
    rng=np.random.default_rng(seed)
    epochs=[]
    for epoch in range(3):
        ids=rng.permutation(len(new.actions))
        controls=np.array([rng.choice(pools[int(new.actions[j])]) for j in ids])
        assert np.array_equal(new.actions[ids],original.actions[controls])
        rehearsals=rng.choice(confirmed,size=len(ids),replace=False)
        batches=[]
        for start in range(0,len(ids),12):
            sl=slice(start,start+12)
            batches.append((0,ids[sl],controls[sl]))
            batches.append((1,rehearsals[sl],rehearsals[sl]))
        rng.shuffle(batches)
        epochs.append(batches)
    return epochs

def train(info,state,mode,menu,seed,condition,arm,plan,old,new,common,smoke,study="web31"):
    torch.manual_seed(seed)
    model=MODELS[mode]({**menu,'context':info['context']},info['roles'])
    model.load_state_dict(state,strict=True)
    model=model.cuda()
    for part in (model.words,model.lexical):part.requires_grad_(False)
    params=[p for p in model.parameters() if p.requires_grad]
    opt=torch.optim.AdamW(params,lr=.00015)
    log=[]
    start=time.monotonic()
    for epoch,batches in enumerate(plan):
        n=0
        total=0.
        model.train()
        for idx,(rehearse,positive,control) in enumerate(batches):
            treatment=not rehearse and arm=='backward'
            src,rows=(new,positive) if treatment else (old,control)
            batch=src.batch(rows)
            count=len(batch[-1])
            opt.zero_grad(set_to_none=True)
            with torch.autocast('cuda',dtype=torch.bfloat16):
                val=loss(model,batch,torch.ones(count,device='cuda'))
            assert torch.isfinite(val)
            if not smoke:
                val.backward()
                torch.nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True)
                opt.step()
            total+=float(val.detach())*count
            n+=count
            if smoke and idx>3:break
        log.append(dict(epoch=epoch+1,decisions=n,loss=total/n,seconds=time.monotonic()-start))
        print(mode,condition,arm,seed,log[-1],flush=True)
        if smoke:return
    name=f'{mode}-{study}-{condition}-{arm}-{seed}'
    dest=out/(name+'.zip')
    assert not dest.exists()
    metadata=dict(**common,seed=seed,corpus=arm,arm='frozen',context=info['context'],
                  passes=3,inputCondition=condition,lr=.00015)
    pack_weights(dest,{k:v.cpu() for k,v in model.state_dict().items()},
        dict(mode=mode,dataset=info['dataset'],variant='twice',roles=info['roles'],
             context=info['context'],simulation=metadata))
    check,weights=unpack(dest)
    assert check['simulation']['inputCondition']==condition and set(weights)==set(state)
    assert all(torch.isfinite(x).all() for x in weights.values())
    with dest.with_suffix('.json').open('x') as f:
        json.dump(dict(name=name,mode=mode,params=metadata,log=log,sha256=digest(dest)),f,indent=2)
        f.write('\n')
    return [row['decisions'] for row in log]

def main(mode,condition,seed,extra=None):
    assert mode in ('toolVSS','wireVSS') and condition in ('input1','input4','input5')
    smoke=extra is not None
    if smoke:assert extra.startswith('fit31-fixture-')
    assert seed in (731,732,733)
    torch.set_num_threads(2)
    out.mkdir(parents=True,exist_ok=True)
    ctx='sum' if mode=='toolVSS' else 'copied'
    parent=ROOT/f'models/{mode}/weights/candidates/exchanges-v1/{mode}-{condition}-{ctx}.zip'
    assert digest(parent)==read(parent.with_suffix('.json'))['sha256']
    info,state=unpack(parent)
    old,base,mask=data(ROOT/'runs/exchanges-v1'/condition,info)
    new,meta,_=data(ROOT/'runs'/(extra or 'fit31')/condition,info)
    assert base['trace']==info['simulation']['trace']
    if not smoke:
        dataset=ROOT.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31/accepted.jsonl'
        assert digest(dataset)==meta['accepted']
        assert meta['overlap']==digest(ROOT/'runs/fit31/overlap.json')
    menu=base['menu']
    assert np.all(new.actions>=2) and len(old.actions)==9822
    pools=groups(old,menu)
    confirmed=np.flatnonzero(np.minimum.reduceat(mask,old.before)>0)
    plan=schedule(seed,new,old,pools,confirmed)
    checksum=sha([[[k,a.tolist(),b.tolist()] for k,a,b in epoch] for epoch in plan])
    common=dict(source=digest(parent),menu=info['dataset'],schedule=checksum,
        newTrace=meta['trace'],parentTrace=base['trace'],eligible=len(new.actions),
        accepted=meta['accepted'],complete=len(confirmed),alternatives={k:len(v) for k,v in pools.items()})
    logs=[]
    for arm in ('replay','backward'):
        logs.append(train(info,state,mode,menu,seed,condition,arm,plan,old,new,common,smoke))
    assert logs[0]==logs[1]

if __name__=='__main__':
    main(sys.argv[1],sys.argv[2],int(sys.argv[3]),*sys.argv[4:])
