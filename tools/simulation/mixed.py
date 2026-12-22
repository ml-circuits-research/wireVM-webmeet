"""Mixed pilot. Mask only unconfirmed operation choices, leaving all pointers supervised."""
from pathlib import Path
import json,sys,time,subprocess
import numpy as np
import torch
from fit import (ROOT,pack,load_policy,unpack,read,digest,rehearsal_data,schedule,loss,
                 lexical_batches,Batches,pack_weights)
from wireVSS.training.memory import MemoryWireVSS

OBSERVE={'tool.profile-infer','tool.profile-observe'}
TABLES={'tables8','tables100'}
PAIRED={'repeated','pending'}
MARGINAL=TABLES|PAIRED|{'target'}
def supervision(calls,complete=False):
    # The call that follows the last supported observation is an unknown
    # boundary. No silence label is inferred from a missing annotation.
    result=[]
    previous=None
    for k in [c['type'] for c in calls]+['STOP']:
        boundary=previous in OBSERVE or previous=='tool.profile-close'
        result.append(complete or not boundary or k in OBSERVE)
        previous=k
    return result

def load(mode,corpus):
    controls=list(rehearsal_data())
    if corpus in PAIRED:
        # Identical first-pass controls. One question per entire repeated
        # session, chosen without seeing an operation, text or state.
        rng=np.random.default_rng(731)
        ids=np.arange(len(controls))%54
        rng.shuffle(ids)
        assert ids.tolist()==json.loads((ROOT/'tests/lineage/simulation/detour/question-order.json').read_text())
        controls += [dict(row,question=int(k),withQuestion=corpus=='pending')
                     for row,k in zip(controls,ids)]
    memory=[]
    with subprocess.Popen(['node',Path(__file__).with_name('encode.mjs'),mode,'frozen',corpus],
                         stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as child:
        header=read(child)
        groups=header['index']
        arrays=pack(child,header,[{'visitor':i} for i in range(len(groups))]+controls,memory)
        child.stdin.close()
        if child.wait():raise RuntimeError('Failed to reproduce training calls')
    menu=header['config']
    calls=[row for g in groups for row in g]
    if corpus in TABLES:
        assert 510<len(calls)<=510+int(corpus[6:])*54
    else:assert len(calls)==(598 if corpus=='mixed' else 510)
    assert len(memory)==len(calls)+4035*(2 if corpus in PAIRED else 1)
    complete=header['complete']
    assert len(complete)==len(calls)
    mask=[flag for row,known in zip(calls,complete) for flag in supervision(row,known)]
    if corpus=='complete':
        # The full trajectory still supplies the correct earlier state.
        # Do not expose incomplete replies to the supervised objective or
        # use their label frequencies in the reweighting calculation.
        kept=iter(schedule([[c for c,ok in zip(calls,complete) if ok]]))
        weights=[next(kept) if ok else 0. for row,ok in zip(calls,complete) for _ in range(len(row)+1)]
        assert next(kept,None) is None
    else:weights=schedule(groups)
    assert len(mask)==len(weights)
    mask.extend([True]*(len(arrays['gold'])-len(mask)))
    weights.extend([1.]*(len(arrays['gold'])-len(weights)))
    memory=np.asarray(memory,dtype=np.int64)
    assert np.all((memory>0)&(memory<arrays['lens']))
    return menu,arrays,memory,np.array(weights,np.float32),np.array(mask,np.float32),len(calls),header.get("tableShas",{})

def order(epoch,n,turns):
    if turns==510:return lexical_batches(n,epoch)
    # The same batch schedule is used for all three world representations.
    rng=np.random.default_rng(731+epoch)
    groups=[]
    for segment,width in [(np.arange(510),4),(np.arange(510,turns),1),(np.arange(turns,n),32)]:
        rng.shuffle(segment)
        groups.extend(segment[i:i+width] for i in range(0,len(segment),width))
    rng.shuffle(groups)
    return groups

def fit(mode,corpus,context,folder,prepared):
    menu,arrays,memory,weights,mask,turns,table_shas=prepared
    t0=time.monotonic()
    name=mode+'-'+corpus+'-'+context
    out=folder/(name+'.zip')
    assert not out.exists()
    torch.manual_seed(731)
    source=ROOT/'models/wireVSS/weights/candidates/context-v1/wire-4096-init.zip'
    if mode=='toolVSS':
        assert context=='sum'
        source=ROOT/'models/toolVSS/weights/twice-toolVSS-e62cf14521a4.zip'
    info,state=unpack(source)
    menu={**menu,'context':context}
    batches=Batches(menu,arrays,'cuda',4)
    factory=MemoryWireVSS if context in ('split','relative') else None
    model=load_policy(menu,batches,info,state,factory).cuda()
    for part in [model.words,model.lexical]:part.requires_grad_(False)
    params=dict(arm='frozen',source=digest(source),menu=menu['dataset'],seed=731,lr=.00015,passes=5,
                corpus=corpus,context=context,interviewTurns=turns,totalTurns=len(batches.lens),
                maskedOperations=int((mask==0).sum()),maxMemory=int(memory.max()),maxPositions=int(batches.lens.max()))
    if corpus in MARGINAL or corpus in ('agreed','complete'):
        source_dir=ROOT.parent/'sop-llm-dataset/datasets/common/simulation/batches/consensus-v1'
        params['trainingRecords']=digest(source_dir/'records.jsonl.gz')
        params['excludedDecisions']=int((weights==0).sum())
    if corpus in TABLES:params['tableShas']=table_shas
    if corpus in PAIRED:
        params['detourControls']=4035
        params['detourPending']=corpus=='pending'
    alternatives=None
    if corpus in MARGINAL:
        ids=[menu['ops'].index(op) for op in sorted(OBSERVE)]
        assert not np.isin(arrays['gold'][mask==0,2],ids).any()
        alternatives=torch.tensor(ids,dtype=torch.long,device='cuda')
        params['marginalizedOperations']=params.pop('maskedOperations')
        params['alternatives']=sorted(OBSERVE)
    print(name,params,flush=True)
    opt=torch.optim.AdamW([p for p in model.parameters() if p.requires_grad],lr=params['lr'])
    log=[]
    for epoch in range(params['passes']):
        total=0.
        num=0
        model.train()
        for idx in order(epoch,len(batches.lens),turns):
            if corpus=='complete':
                idx=idx[weights[batches.before[idx]]>0]
                if not len(idx):continue
            off=np.concatenate([np.arange(batches.before[j],batches.before[j]+batches.actions[j]) for j in idx])
            batch=batches.batch(idx)
            if factory:
                model.world_lengths=torch.as_tensor(memory[idx],device='cuda')[batch[3]]
                model.shared_prefix=int(memory[idx].min())
                assert (model.world_lengths<batch[4][:,1]).all()
            opt.zero_grad(set_to_none=True)
            with torch.autocast('cuda',dtype=torch.bfloat16):
                value=loss(model,batch,torch.as_tensor(weights[off],device='cuda'),
                           operation_mask=torch.as_tensor(mask[off],device='cuda'),alternatives=alternatives)
            if not torch.isfinite(value):raise RuntimeError('Nonfinite training loss')
            value.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True)
            opt.step()
            total+=float(value.detach())*len(off)
            num+=len(off)
        assert num==np.count_nonzero(weights)
        log.append(dict(passNumber=epoch+1,decisions=num,loss=total/num,seconds=time.monotonic()-t0))
        print(name,log[-1],flush=True)
    pack_weights(out,{k:v.cpu() for k,v in model.state_dict().items()},
                 dict(mode=mode,variant='twice',roles=batches.roles,dataset=menu['dataset'],context=context,simulation=params))
    out.with_suffix('.json').write_text(json.dumps(dict(mode=mode,params=params,log=log,sha256=digest(out)),indent=2)+'\n')

if __name__=='__main__':
    folder=Path(sys.argv[1])
    folder.mkdir(exist_ok=True,parents=True)
    mode,corpus=sys.argv[2:4]
    assert (corpus in MARGINAL or corpus in ('masked','mixed','agreed','target','complete')) and mode in ('wireVSS','toolVSS')
    torch.set_num_threads(2)
    data=load(mode,corpus)
    for context in sys.argv[4:]:fit(mode,corpus,context,folder,data)
