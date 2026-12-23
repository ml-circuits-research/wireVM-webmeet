"""Fit one operation table, pointer decoder and STOP on whole supervised traces."""
from pathlib import Path
from collections import Counter

import sys,json,random,subprocess,time
import numpy as np
import torch
import torch.nn.functional as F
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools/context'))
import importlib.util
spec=importlib.util.spec_from_file_location("context_fit",ROOT/'tools/context/fit.py')
shared=importlib.util.module_from_spec(spec)
spec.loader.exec_module(shared)
pack,unpack,load_policy,digest=shared.pack,shared.unpack,shared.load_policy,shared.digest
from common.training.batches import Batches,read
from common.training.data import extras,RESERVED
from common.training.export import pack_weights

def controls():
    train=ROOT/'runs/context-train-1/rows.jsonl'
    assert digest(train)==json.loads((ROOT/'tests/lineage/context/train.json').read_text())['sha256']
    with train.open() as f:
        for line in f:
            r=json.loads(line)
            if r['level']==0:yield r
    rng=random.Random(731)
    for module in ['identity','knowledge']:
        cases=[g for g in extras(module,['train']) if not any(RESERVED.search(t['calls']) for t in g)]
        for g in rng.sample(cases,32):yield {'session':g}

def schedule(groups):
    counts=Counter((c['args']['axis'],int(c['args']['score'].split('.')[1])>3)
                   for g in groups for row in g for c in row if 'axis' in c['args'])
    # Equal mass per observed axis and direction. Missing poles stay missing.
    mean=sum(counts.values())/len(counts)
    weight=[]
    for g in groups:
        for row in g:
            for c in row:
                a=c['args']
                weight.append(mean/counts[a['axis'],int(a['score'].split('.')[1])>3] if 'axis' in a else 1.)
            weight.append(1.)
    return weight

def rehearsal_data():
    folder=ROOT/'runs/lexical-v1'
    pin=json.loads((ROOT/'tests/lineage/lexical-v1/rehearsal.json').read_text())
    path=folder/'rehearsal.jsonl'
    assert digest(path)==pin['sha256']
    for line in path.read_text().splitlines():
        session=json.loads(line)
        assert all(t['split']=='train' for t in session)
        yield {'session' if session[0].get('module') else 'editor':session}

def lexical_batches(count,epoch):
    # The exact same groups are used even when typed category markers
    # change individual circuit lengths. Never group by a target action.
    rng=np.random.default_rng(731+epoch)
    batches=[]
    for segment,width in [(np.arange(510),4),(np.arange(510,count),32)]:
        rng.shuffle(segment)
        batches.extend(segment[i:i+width] for i in range(0,len(segment),width))
    rng.shuffle(batches)
    return batches

def operation_loss(ops,target,operation_mask=None,alternatives=None,remainder=None):
    exact=F.cross_entropy(ops,target,reduction='none')
    if operation_mask is None:return exact
    if alternatives is None:return exact*operation_mask
    # Marginalise the unknown observation boundary only. The policy can
    # propose another observation or select the recorded next operation.
    values=ops.float()
    ids=torch.cat([target[:,None],alternatives[None].expand(len(target),-1)],dim=1)
    permitted=values.gather(1,ids)
    if remainder is not None:
        rows,log_mass=remainder
        permitted=permitted.index_add(0,rows,F.pad(log_mass,(1,0)))
    marginal=values.logsumexp(dim=-1)-permitted.logsumexp(dim=-1)
    return torch.where(operation_mask.bool(),exact,marginal)

def loss(model,b,weights,copy=False,operation_mask=None,alternatives=None,prior_axes=None,current_values=None,
         argument_bonus=None,forms=None,suffix=None):
    encoding,ids,types,rows,labels=b
    if copy:
        vectors,terms,count=encoding
        norm=count.float().rsqrt().unsqueeze(-1)
        words=model.profile_words(terms).sum(-2)*norm
        table=model.start(model.profile_lexical(words)+model.bundle(vectors.float()*norm))
    else:
        table=model.embed(*encoding)
    ctx={'previous':labels[:,3:-1]} if hasattr(model,'previous') else {}
    if current_values is not None:ctx['current_values']=current_values
    remainder=None
    if forms is not None:
        assert prior_axes is None and alternatives is None and operation_mask is not None
        ops,slots,state,_,_=model(table,ids,types,rows,labels[:,1],labels[:,2],
                                    training_features=True,forms=forms,**ctx)
    elif suffix is not None:
        assert prior_axes is None and alternatives is None and operation_mask is not None
        ops,slots,state,_,_=model(table,ids,types,rows,labels[:,1],labels[:,2],
                                  training_features=True,**ctx)
    elif prior_axes is None:
        ops,slots=model(table,ids,types,rows,labels[:,1],labels[:,2],**ctx)
    else:
        from unused_axes import remaining
        ops,slots,state,keys,available=model(table,ids,types,rows,labels[:,1],labels[:,2],
                                             training_features=True,**ctx)
        remainder=remaining(model,alternatives,prior_axes,state,keys,available,types[rows])
    if forms is not None:
        op=model.intent.loss(state,ops,forms)*operation_mask
    else:
        op=operation_loss(ops,labels[:,2],operation_mask,alternatives,remainder)
    arg=F.cross_entropy(slots.flatten(0,1),labels[:,3:].flatten(),ignore_index=-1,reduction='none').reshape(len(rows),-1)
    if suffix is not None:
        assert forms is None
        op=op+suffix(state,rows,labels[:,2],operation_mask)
    value=(op+arg.sum(1))*weights
    if argument_bonus is not None:
        assert argument_bonus.shape==arg.shape
        value=value+(arg*argument_bonus).sum(1)
    return value.mean()

def fit(mode,arm,directory):
    t0=time.monotonic()
    torch.manual_seed(731);torch.set_num_threads(3)
    path=directory/(mode+'-'+arm+'.zip')
    assert not path.exists() and torch.cuda.is_available()
    source=ROOT/'runs/context-window-1/wire-4096-init.zip'
    if mode=='toolVSS':
        item=json.loads((ROOT/'models/common/assets/manifest.json').read_text())['active'][mode]
        source=ROOT/'models'/mode/'weights'/(item['name']+'.zip')
    info,state=unpack(source)
    comparison=arm in ('frozen','copy','categories')
    rehearsal=list(rehearsal_data() if comparison else controls())
    with subprocess.Popen(['node',Path(__file__).with_name('encode.mjs'),mode,arm],
            stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as child:
        header=read(child)
        menu=header['config']
        assert len(menu['ops'])==72 and menu['positions']==4096
        groups=header['index']
        weights=schedule(groups)
        arrays=pack(child,header,[{'visitor':i} for i in range(len(groups))]+rehearsal)
        child.stdin.close()
        if child.wait():raise RuntimeError('Training replay failed')
    assert len(groups)==102 and len(weights)==sum(len(row)+1 for group in groups for row in group)
    weights+=[1.]*(len(arrays['gold'])-len(weights))
    weights=np.asarray(weights,dtype=np.float32)
    batches=Batches(menu,arrays,'cuda',4)
    model=load_policy(menu,batches,info,state).cuda()
    if comparison:
        assert len(rehearsal)==2048 and len(batches.lens)==4545
        assert header['openType']>0
        flags=np.logical_or.reduceat(batches.types[batches.wire]==header['openType'],batches.starts)
        assert flags[:510].all() and not flags[510:].any()
        if arm=='copy':
            from copy import deepcopy
            model.profile_words=deepcopy(model.words)
            model.profile_lexical=deepcopy(model.lexical)
    if arm!='lexical':
        for m in [model.words,model.lexical]:
            m.requires_grad_(False)
    params=dict(arm=arm,source=digest(source),visitors=len(groups),profileTurns=sum(map(len,groups)),
                controls=len(rehearsal),turns=len(batches.lens),seed=731,passes=5,
                lr=0.00015,menu=menu['dataset'],maxPositions=int(max(batches.lens)))
    print(mode,params,flush=True)
    opt=torch.optim.AdamW([p for p in model.parameters() if p.requires_grad],lr=params['lr'])
    log=[]
    for epoch in range(params['passes']):
        model.train()
        total=0;num=0
        order=lexical_batches(len(batches.lens),epoch) if comparison else batches.order(False,epoch)
        for idx in order:
            off=np.concatenate([np.arange(batches.before[j],batches.before[j]+batches.actions[j]) for j in idx])
            scale=torch.tensor(weights[off],device='cuda')
            opt.zero_grad(set_to_none=True)
            with torch.autocast('cuda',dtype=torch.bfloat16):
                value=loss(model,batches.batch(idx),scale,arm=='copy' and flags[idx].all())
            if not torch.isfinite(value):raise RuntimeError('Non-finite loss')
            value.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True)
            opt.step()
            total+=float(value.detach())*len(off)
            num+=len(off)
        log.append(dict(passNumber=epoch+1,decisions=num,loss=total/num,seconds=time.monotonic()-t0))
        print(mode,arm,log[-1],flush=True)
    pack_weights(path,{k:v.cpu() for k,v in model.state_dict().items()},dict(mode=mode,variant='twice',
                     roles=batches.roles,dataset=menu['dataset'],simulation=params))
    path.with_suffix('.json').write_text(json.dumps(dict(mode=mode,params=params,log=log,sha256=digest(path)),indent=2)+'\n')

if __name__=='__main__':
    folder=Path(sys.argv[1])
    folder.mkdir(exist_ok=True,parents=True)
    for arm in sys.argv[3:]:fit(sys.argv[2],arm,folder)
