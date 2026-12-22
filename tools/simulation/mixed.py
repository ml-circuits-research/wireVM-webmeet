"""Mixed pilot. Mask only unconfirmed operation choices, leaving all pointers supervised."""
from pathlib import Path
import json,sys,time,subprocess,hashlib
import numpy as np
import torch
from fit import (ROOT,pack,load_policy,unpack,read,digest,rehearsal_data,schedule,loss,
                 lexical_batches,Batches,pack_weights)
from wireVSS.training.memory import MemoryWireVSS

OBSERVE={'tool.profile-infer','tool.profile-observe'}
TABLE_SIZES={'tables8':8,'tables36':36,'tables100':100,'repeated8':8,'pending8':8}
BOUNDARY={'unused8','batch8','both8'}
TABLE_SIZES.update(dict.fromkeys(BOUNDARY,8))
INTERLEAVED={'separate','interleaved'}
TABLE_SIZES.update(dict.fromkeys(INTERLEAVED,16))
TABLES=set(TABLE_SIZES)
ARGUMENTS={'previous','constant'}
INPUTS={'values','pointer'}
BALANCE={'allscore','askedscore'}
RETURNS={'before','after'}
PAIRED=INTERLEAVED|{'repeated','pending','repeated8','pending8'}
DEFINITIONS={'defnone','defasked','defall'}
HISTORIES={'uniform','distinct'}
MARGINAL=TABLES|PAIRED|DEFINITIONS|HISTORIES|RETURNS|INPUTS|ARGUMENTS|BALANCE|{'target'}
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

def load(mode,corpus,*,retain_atoms=False,retain_current=False,experiment=None):
    controls=list(rehearsal_data())
    if corpus in PAIRED:
        # Identical first-pass controls. One question per entire repeated
        # session, chosen without seeing an operation, text or state.
        rng=np.random.default_rng(731)
        ids=np.arange(len(controls))%54
        rng.shuffle(ids)
        assert ids.tolist()==json.loads((ROOT/'tests/lineage/simulation/detour/question-order.json').read_text())
        controls += [dict(row,question=int(k),withQuestion=corpus.startswith('pending') or corpus in INTERLEAVED)
                     for row,k in zip(controls,ids)]
    if corpus in RETURNS:
        controls=[dict(drawingGroup=i) for i in range(102)]+controls
    if corpus in INTERLEAVED:
        controls=[dict(interruptionGroup=i) for i in range(229)]+controls
    memory=[]
    arm=corpus if corpus in DEFINITIONS|HISTORIES else 'frozen'
    current=[] if corpus in INPUTS or retain_current else None
    replay='target' if corpus in ARGUMENTS|INPUTS|BALANCE else 'tables8' if corpus in BOUNDARY else corpus
    with subprocess.Popen(['node',Path(__file__).with_name('encode.mjs'),mode,arm,replay,'values' if current is not None else '',*(experiment or [])],
                         stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as child:
        header=read(child)
        groups=header['index']
        arrays=pack(child,header,[{'visitor':i} for i in range(len(groups))]+controls,memory,current,retain_atoms=retain_atoms)
        child.stdin.close()
        if child.wait():raise RuntimeError('Failed to reproduce training calls')
    if current is not None:
        assert len(current)==len(memory)
        arrays['current']=current
    menu=header['config']
    if arm in DEFINITIONS:
        menu['definitionRoles']=header['definitionRoles']
        assert mode=='wireVSS' and menu['definitionRoles']
    if arm in HISTORIES:
        menu['historyRoles']=header['historyRoles']
        assert len(menu['historyRoles'])==2
    calls=[row for g in groups for row in g]
    if corpus in BALANCE:
        from score_balance import score_masks
        arrays['scoreMasks']=score_masks(calls,header['askedAxes'],menu,arrays['gold'])
    if corpus in RETURNS:
        assert len(calls)==1020 and len(groups)==204
        arrays['returnDigest']=header['returnDigest']
    elif corpus in TABLES:
        assert 510<len(calls)<=510+TABLE_SIZES[corpus]*54
    else:assert len(calls)==(598 if corpus=='mixed' else 510)
    if corpus in INTERLEAVED:
        assert len(calls)==1372 and len(groups)==331 and header['interruptionCount']==380
        arrays['interruptDigest']=header['interruptDigest']
    added=510 if corpus in RETURNS else 380 if corpus in INTERLEAVED else 0
    assert len(memory)==len(calls)+4035*(2 if corpus in PAIRED else 1)+added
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

def order(epoch,n,turns,width_new=1,interruptions=0):
    if turns==510:return lexical_batches(n,epoch)
    # The same batch schedule is used for all three world representations.
    rng=np.random.default_rng(731+epoch)
    groups=[]
    batches=[(np.arange(510),4),(np.arange(510,turns),width_new)]
    if interruptions:batches.append((np.arange(turns,turns+interruptions),width_new))
    batches.append((np.arange(turns+interruptions,n),32))
    for segment,width in batches:
        rng.shuffle(segment)
        groups.extend(segment[i:i+width] for i in range(0,len(segment),width))
    rng.shuffle(groups)
    return groups

def fit(mode,corpus,context,folder,prepared,*,initialization=731,experiment=None):
    menu,arrays,memory,weights,mask,turns,table_shas=prepared
    t0=time.monotonic()
    name=mode+'-'+(experiment['condition'] if experiment else corpus)+'-'+context
    out=folder/(name+'.zip')
    assert not out.exists()
    torch.manual_seed(initialization)
    source=ROOT/'models/wireVSS/weights/candidates/context-v1/wire-4096-init.zip'
    if mode=='toolVSS':
        assert context=='sum'
        source=ROOT/'models/toolVSS/weights/twice-toolVSS-e62cf14521a4.zip'
    info,state=unpack(source)
    menu={**menu,'context':context}
    batches=Batches(menu,arrays,'cuda',4)
    if corpus in DEFINITIONS:
        assert context=='split'
        positions=menu['positions']
        pos=state['pos.weight']
        assert pos.shape[0]==4096 and positions>len(pos)
        # In split only the workspace receives position vectors. The ordinary
        # 4096-position budget is unchanged. Reserve the same extra rows in A/B/C.
        assert max(batches.lens-memory)<=4096
        state['pos.weight']=pos[torch.arange(positions)%len(pos)]
        roles=sorted(set(batches.roles+menu['definitionRoles']).difference(info['roles']))
        info['roles']=info['roles']+roles
    if corpus in HISTORIES:
        roles=sorted(set(batches.roles+menu['historyRoles']).difference(info['roles']))
        info['roles']=info['roles']+roles
    if experiment:
        assert set(batches.roles).issubset(experiment['roles'])
        info['roles']=info['roles']+sorted(set(experiment['roles']).difference(info['roles']))
    factory=MemoryWireVSS if context in ('split','relative') else None
    model=load_policy(menu,batches,info,state,factory).cuda()
    if experiment and experiment['condition'] in ('input2','input3'):
        # The JS encoder already supplies stable bipolar vectors for ordinals.
        program="import {atomBytes} from './models/common/encoder.mjs';for(let i=1;i<="+str(menu['positions'])+";i++)process.stdout.write(atomBytes(i,192))"
        buf=subprocess.check_output(['node','--input-type=module','-e',program],cwd=ROOT)
        bits=np.unpackbits(np.frombuffer(buf,dtype=np.uint8),bitorder='little').reshape(menu['positions'],192)
        model.address_codes=torch.tensor(2.*bits-1.,dtype=torch.float32,device='cuda')
    for part in [model.words,model.lexical]:part.requires_grad_(False)
    params=dict(arm='frozen',source=digest(source),menu=menu['dataset'],seed=731,lr=.00015,passes=5,
                corpus=corpus,context=context,interviewTurns=turns,totalTurns=len(batches.lens),
                maskedOperations=int((mask==0).sum()),maxMemory=int(memory.max()),maxPositions=int(batches.lens.max()))
    if experiment:
        h=hashlib.sha256()
        for key,v in sorted(model.state_dict().items()):
            h.update(key.encode())
            h.update(v.cpu().numpy().tobytes())
        if hasattr(model,'address_codes'):params.update(outputAddresses='ordinal-v1')
        params.update(inputCondition=experiment['condition'],init=h.hexdigest(),trace=experiment['trace'])
    if corpus in MARGINAL or corpus in ('agreed','complete'):
        source_dir=ROOT.parent/'sop-llm-dataset/datasets/common/simulation/batches/consensus-v1'
        params['trainingRecords']=digest(source_dir/'records.jsonl.gz')
        params['excludedDecisions']=int((weights==0).sum())
    if corpus in DEFINITIONS|HISTORIES:
        h=hashlib.sha256()
        for k,v in sorted(model.state_dict().items()):
            h.update(k.encode())
            h.update(v.cpu().numpy().tobytes())
        params.update(arm=corpus,init=h.hexdigest(),roles=batches.roles)
        if initialization!=731:params['initialization']=initialization
    if corpus in DEFINITIONS:
        params.update(positions=positions,microbatch=4,maxWorkspace=int(max(batches.lens-memory)))
    if corpus in ARGUMENTS:
        model.enable_argument_context()
        model.constant_argument=corpus=='constant'
        params.update(argumentContext=corpus,replay='target')
    if corpus in TABLES:params['tableShas']=table_shas
    if corpus in PAIRED:
        params['detourControls']=4035
        params['detourPending']=corpus.startswith('pending') or corpus in INTERLEAVED
    if corpus in RETURNS:
        params.update(interruptionPairs=510,returnDigest=arrays['returnDigest'],newBatch=4)
    interruptions=380 if corpus in INTERLEAVED else 0
    if interruptions:
        params.update(interruptions=interruptions,interruptDigest=arrays['interruptDigest'],newBatch=4,unusedAxisMass=True)
    width_new=4 if corpus in ('batch8','both8') or corpus in RETURNS|INTERLEAVED else 1
    if corpus in BOUNDARY:
        params.update(newBatch=width_new,unusedAxisMass=corpus in ('unused8','both8'))
    prior=None
    alternatives=None
    if corpus in MARGINAL:
        ids=[menu['ops'].index(op) for op in sorted(OBSERVE)]
        assert not np.isin(arrays['gold'][mask==0,2],ids).any()
        alternatives=torch.tensor(ids,dtype=torch.long,device='cuda')
        params['marginalizedOperations']=params.pop('maskedOperations')
        params['alternatives']=sorted(OBSERVE)
        if params.get('unusedAxisMass'):
            import unused_axes
            prior=unused_axes.prefixes(menu,arrays['gold'],ids,mask)
            assert 0<len(prior)<=params['marginalizedOperations']
            params['withEarlierAxes']=len(prior)
    bonus=None
    if corpus in BALANCE:
        from score_balance import coefficients
        weights,bonus,details=coefficients(corpus,arrays['gold'],weights,arrays['scoreMasks'],turns)
        params.update(details)
    print(name,params,flush=True)
    trainable=[p for p in model.parameters() if p.requires_grad]
    current=None
    if corpus in INPUTS:
        values=arrays['current']
        assert all(0<v<menu['bins'] for row in values for v in row)
        current=torch.nn.utils.rnn.pad_sequence([torch.tensor(r,dtype=torch.long) for r in values],batch_first=True).cuda()
        model.enable_input_projection(menu['bins'],corpus)
        params.update(inputProjection=corpus,replay='target',inputRate=.0016,
                      currentDigest=hashlib.sha256(json.dumps(values).encode()).hexdigest())
        trainable=[dict(params=trainable),dict(params=model.current.parameters(),lr=params['inputRate'])]
    opt=torch.optim.AdamW(trainable,lr=params['lr'])
    log=[]
    for epoch in range(params['passes']):
        total=0.
        num=0
        model.train()
        for idx in order(epoch,len(batches.lens),turns,width_new,interruptions):
            if corpus=='complete':
                idx=idx[weights[batches.before[idx]]>0]
                if not len(idx):continue
            opt.zero_grad(set_to_none=True)
            # A single update per original batch, including in the small
            # definition arms. Scale by decisions rather than utterances.
            width=params.get('microbatch',len(idx))
            if width_new>1 and 510<=idx[0]<turns+interruptions:width=1
            mass=int(batches.actions[idx].sum())
            for begin in range(0,len(idx),width):
                sub=idx[begin:begin+width]
                off=np.concatenate([np.arange(batches.before[j],batches.before[j]+batches.actions[j]) for j in sub])
                batch=batches.batch(sub)
                if hasattr(model,'address_codes'):
                    model.address_counts=torch.as_tensor(memory[sub],device='cuda')[batch[3]]
                if factory:
                    model.world_lengths=torch.as_tensor(memory[sub],device='cuda')[batch[3]]
                    model.shared_prefix=int(memory[sub].min())
                    assert (model.world_lengths<batch[4][:,1]).all()
                with torch.autocast('cuda',dtype=torch.bfloat16):
                    value=loss(model,batch,torch.as_tensor(weights[off],device='cuda'),
                               operation_mask=torch.as_tensor(mask[off],device='cuda'),alternatives=alternatives,
                               current_values=current[sub] if current is not None else None,
                               argument_bonus=torch.as_tensor(bonus[off],device='cuda') if bonus is not None else None,
                               prior_axes=unused_axes.select(prior,off) if prior is not None else None)
                if not torch.isfinite(value):raise RuntimeError('Nonfinite training loss')
                (value if len(off)==mass else value*(len(off)/mass)).backward()
                total+=float(value.detach())*len(off)
                num+=len(off)
            torch.nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True)
            opt.step()
        assert num==np.count_nonzero(weights)
        log.append(dict(passNumber=epoch+1,decisions=num,loss=total/num,seconds=time.monotonic()-t0))
        print(name,log[-1],flush=True)
    if corpus in ARGUMENTS:
        assert torch.count_nonzero(model.previous.weight)>0
    if corpus in INPUTS:
        assert torch.count_nonzero(model.current.weight)>0
        assert torch.count_nonzero(model.current.weight[0])==0
    pack_weights(out,{k:v.cpu() for k,v in model.state_dict().items()},
                 dict(mode=mode,variant='twice',roles=batches.roles,dataset=menu['dataset'],context=context,simulation=params,
                 **({'inputProjection':corpus} if corpus in INPUTS else {}),
                 **({'argumentContext':corpus} if corpus in ARGUMENTS else {}),
                 **({'keyCache':'exact-prefix','positions':positions} if corpus in DEFINITIONS else
                    {'keyCache':'exact-prefix'} if context=='split' and corpus=='interleaved' else {})))
    out.with_suffix('.json').write_text(json.dumps(dict(mode=mode,params=params,log=log,sha256=digest(out)),indent=2)+'\n')

if __name__=='__main__':
    folder=Path(sys.argv[1])
    folder.mkdir(exist_ok=True,parents=True)
    mode,corpus=sys.argv[2:4]
    assert (corpus in MARGINAL or corpus in ('masked','mixed','agreed','target','complete')) and mode in ('wireVSS','toolVSS')
    torch.set_num_threads(2)
    data=load(mode,corpus)
    for context in sys.argv[4:]:fit(mode,corpus,context,folder,data)
