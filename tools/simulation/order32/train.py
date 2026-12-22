"""Hold the learned binding weights fixed and vary only the source or order of labels."""
from pathlib import Path
import importlib.util,sys,json,zipfile,time
from base64 import b64decode
import torch
import numpy as np
here=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('continuation',here.parent/'web31/continue.py')
fit=importlib.util.module_from_spec(spec)
spec.loader.exec_module(fit)
from common.training.export import archive, packed
from common.training.export import pack_weights
root=fit.ROOT
read=fit.read
digest=fit.digest
study='balanced34' if '--balanced' in sys.argv else 'order33' if '--paired' in sys.argv else 'order32'
out=root/'runs'/study

def schedule(seed,labels,base,complete):
    rng=np.random.default_rng(seed)
    epochs=[]
    pools={n:np.flatnonzero(labels.actions[:base]==n) for n in (2,3)}
    prior=None
    if study=='order33':
        items=[json.loads(line) for line in (out/'order.jsonl').read_bytes().splitlines()]
        prior=np.array(list(range(base))+[row['original'] for row in items if 'skip' not in row])
        assert len(prior)==len(labels.actions) and max(prior)<base
    for _ in range(3):
        ids=rng.permutation(len(labels.actions))
        repeats=prior[ids] if prior is not None else np.array([j if j<base else rng.choice(pools[labels.actions[j]]) for j in ids])
        assert np.array_equal(labels.actions[ids],labels.actions[repeats])
        replay=rng.choice(complete,size=len(ids),replace=False)
        batches=[]
        for i in range(0,len(ids),12):
            a=slice(i,i+12)
            batches.append((False,ids[a],repeats[a]))
            batches.append((True,replay[a],replay[a]))
        rng.shuffle(batches)
        epochs.append(batches)
    return epochs

def run(mode,seed):
    torch.set_num_threads(2)
    assert mode in ('toolVSS','wireVSS') and seed in (731,732,733)
    ctx={'toolVSS':'sum','wireVSS':'copied'}[mode]
    folder=root/'models'/mode/'weights/candidates'
    parent=folder/f'exchanges-v1/{mode}-input1-{ctx}.zip'
    info,state=fit.unpack(parent)
    base=read(out/'summary.jsonl')['base']
    projection=folder/f'fit31/{mode}-input1-contrast-{seed}.json'
    pointer=read(projection)
    assert digest(parent)==pointer['params']['source']==read(parent.with_suffix('.json'))['sha256']
    assert pointer['params']['seed']==seed and pointer['params']['projection']=='contrast'
    old,meta,mask=fit.data(root/'runs/exchanges-v1/input1',info)
    assert info['simulation']['trace']==meta['trace']
    complete=np.flatnonzero(np.minimum.reduceat(mask,old.before)>0)
    dataset={}
    for k in (('scene',) if study=='balanced34' else ('scene','request')):
        assert not read(out/k/'overlap.json')['matches']
        d,m,_=fit.data(out/k/'input1',info)
        assert digest(out/(k+'.jsonl'))==m['accepted']
        assert len(d.actions)>base and np.all(np.isin(d.actions,[2,3]))
        dataset[k]=(d,m)
    source=dataset['scene'][0]
    if study=='balanced34':assert np.all(source.actions[base:]==2)
    else:assert np.array_equal(source.actions,dataset['request'][0].actions)
    plan=schedule(seed,source,base,complete)
    schedule_hash=fit.sha([[[k,a.tolist(),b.tolist()] for k,a,b in epoch] for epoch in plan])
    for arm in ('repeat',*dataset):
        dest=out/f'{mode}-{study}-{arm}-{seed}.zip'
        if dest.exists():
            assert digest(dest)==read(dest.with_suffix('.json'))['sha256']
            continue
        new,labels=dataset['request' if arm=='request' else 'scene']
        torch.manual_seed(seed)
        model=fit.MODELS[mode]({**meta['menu'],'context':info['context']},info['roles'])
        model.load_state_dict(state,strict=True)
        model=model.cuda()
        for part in (model.words,model.lexical):part.requires_grad_(False)
        params=[p for p in model.parameters() if p.requires_grad]
        opt=torch.optim.AdamW(params,lr=.00015)
        log=[]
        start=time.monotonic()
        for i,batches in enumerate(plan):
            model.train()
            cost=0.
            count=0
            for rehearsal,normal,repeat in batches:
                data=old if rehearsal else new
                rows=repeat if arm=='repeat' else normal
                batch=data.batch(rows)
                n=len(batch[-1])
                opt.zero_grad(set_to_none=True)
                with torch.autocast('cuda',dtype=torch.bfloat16):
                    loss=fit.loss(model,batch,torch.ones(n,device='cuda'))
                assert torch.isfinite(loss)
                loss.backward()
                torch.nn.utils.clip_grad_norm_(params,1.,error_if_nonfinite=True)
                opt.step()
                cost+=float(loss.detach())*n
                count+=n
            log.append(dict(epoch=i+1,decisions=count,loss=cost/count,seconds=time.monotonic()-start))
            print(dest.stem,log[-1],flush=True)
        params=dict(source=digest(parent),menu=info['dataset'],schedule=schedule_hash,
                    inputCondition='input1',arm='frozen',context=ctx,corpus=arm,seed=seed,steps=len(plan[0]),
                    lr=.00015,passes=len(log),parentTrace=meta['trace'],training=labels['trace'],
                    projectionFile=digest(projection),projectionArchive=pointer['sha256'])
        raw=out/(dest.stem+'.core.zip')
        assert not raw.exists()
        pack_weights(raw,{k:v.cpu() for k,v in model.state_dict().items()},
                     dict(mode=mode,dataset=info['dataset'],variant='twice',roles=info['roles'],
                          context=info['context'],simulation=params))
        with zipfile.ZipFile(raw) as z:
            m=json.loads(z.read('manifest.json'))
            weights=z.read('weights')
        tensor=pointer['binding']
        extra=b64decode(tensor['float32le'],validate=True)
        coords=tensor['coordinates']
        assert len(extra)==4*len(coords)>0
        m['binding']=coords
        m['tensors']['binding.weight']=dict(offset=len(weights),shape=[len(coords)])
        archive(dest,{'manifest.json':packed(m),'weights':weights+extra})
        with dest.with_suffix('.json').open('x') as f:
            json.dump(dict(mode=mode,name=dest.stem,params=params,log=log,sha256=digest(dest)),f,indent=2)
            f.write('\n')
        del opt,model,params
if __name__=='__main__':
    run(sys.argv[1],int(sys.argv[2]))
