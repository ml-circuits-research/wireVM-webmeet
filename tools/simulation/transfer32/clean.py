"""Estimate projections from untouched exchange logits on the frozen roles32 slot labels."""
from pathlib import Path
from hashlib import sha256
from base64 import b64encode
from collections import Counter,defaultdict
import sys
import json
import numpy as np
import torch

from attach import root,here,digest,original,work,build,packed,read
sys.path.insert(0,str(here.parent/'roles32'))
from fit_roles import Channels, Batches, MODELS, unpack, read_training, features, positions, Objective

roles=root/'tests/lineage/simulation/roles32'


@torch.no_grad()
def collect(mode,tranche):
    base=original(mode)
    info,params=unpack(base)
    assert info['simulation']['inputCondition']=='input1'
    assert read(base.with_suffix('.json'))['sha256']==digest(base)
    assert tranche in ('base','expanded')
    folder=root/'runs/fit31' if tranche=='base' else root/'runs/roles32/expanded'
    meta,records,data=read_training('input1',folder)
    cfg=meta['menu']
    assert cfg['dataset']==info['dataset']
    frozen=roles/tranche/f'toolVSS-{tranche}-731.slots.jsonl'
    # Slot traces contain labels and addresses only. No earlier model logits enter training.
    by_id=defaultdict(list)
    for c in map(json.loads,frozen.read_bytes().splitlines()):
        assert set(c)=={'id','action','op','slot','good','peers','current','prior'}
        by_id[c['id']].append(c)
    ref=read(root/'models'/mode/'weights/candidates/roles32'/f'{mode}-roles32-{tranche}-linked-731.json')
    assert ref['params']['slots']==digest(frozen) and ref['params']['roleTrace']==meta['trace']
    assert ref['params']['roleData']==meta['accepted']
    assert ref['params']['source']==digest(base)
    batches=Batches(cfg,data,'cpu',1)
    codes={r:i+1 for i,r in enumerate(info['roles'])}
    remap=np.array([0]+[codes.get(r,0) for r in batches.roles],dtype=np.int32)
    batches.edges[:,1]=remap[batches.edges[:,1]]
    model=MODELS[mode]({**cfg,'context':info['context']},info['roles'])
    model.load_state_dict(params,strict=True)
    model.eval()
    channel=Channels(data)
    n=cfg['constants']
    slots=[]
    for t,item in enumerate(records):
        if item['id'] not in by_id:continue
        encoding,inputs,types,batch,labels=batches.batch(np.array([t]))
        _,scores=model(model.embed(*encoding),inputs,types,batch,labels[:,1],labels[:,2])
        begin=batches.starts[t]
        ids=[*range(1,n+1),*batches.wire[begin:begin+batches.lens[t]].tolist()]
        start,end=n+int(data['memory'][t]),n+int(labels[0,1])
        query=channel.query(ids,start,end)
        order=positions(channel,ids,n,start,end)
        available=types[0].tolist()
        for c in by_id.pop(item['id']):
            i,op,slot,good=[c[k] for k in ['action','op','slot','good']]
            assert op==labels[i,2] and good==labels[i,slot+3]
            step=int(labels[i,1])
            domain=cfg['domain'][op][slot]
            indices=[j for j in range(n+step) if domain[available[j]]]
            assert c['peers']==[j for j in indices if j!=good]
            assert c['current']==labels[i,3:3+slot].tolist()
            assert c['prior']==([j for j in labels[i-1,3:].tolist() if j>=0] if i else [])
            values={j:channel.values(ids[j]) for j in indices}
            points={j:float(scores[i,slot,j]) for j in indices}
            assert all(np.isfinite(v) and v>-1e4 for v in points.values())
            items={j:features(query,order,values[j],c['current'],c['prior'],j) for j in indices}
            slots.append(dict(**c,t=t,step=step,query=query,order=order,values=values,points=points,items=items))
    assert not by_id and len(slots)==ref['params']['roleSlots']
    channel.values.cache_clear()
    return slots,info,ref


def fit(mode,tranche,arm,slots,info,ref):
    objective=Objective()
    seen=set()
    for q in slots:
        op,slot,good=q['op'],q['slot'],q['good']
        for bad in q['peers']:
            index=len(objective.gaps)
            objective.gaps.append(q['points'][good]-q['points'][bad])
            objective.schedule.update(json.dumps([q['t'],q['step'],op,slot,good,bad]).encode())
            terms=Counter()
            for a,b in zip(q['items'][good],q['items'][bad],strict=True):
                terms.update(a)
                terms.subtract(b)
                if arm=='all':break
            objective.add_terms(index,op,slot,terms)
            key=(op,slot,bool(q['prior']),bad in q['current'],bad in q['prior'])
            if key not in seen and any(terms.values()):
                seen.add(key)
                objective.examples.append(dict(index=index,op=op,slot=slot,query=q['query'],order=q['order'],
                    current=q['current'],prior=q['prior'],good=good,bad=bad,a=q['values'][good],b=q['values'][bad]))
    vector,log=objective.fit()
    assert log['pairsSHA']==ref['log']['pairsSHA']
    tensor=dict(coordinates=list(objective.keys),float32le=b64encode(vector.numpy().astype('<f4').tobytes()).decode())
    source=digest(original(mode))
    settings=info['simulation']
    params=dict(arm=settings['arm'],inputCondition='input1',menu=info['dataset'],source=source,backbone=source,
        projection=arm,seed=settings['seed'],context=info['context'],tranche=tranche,corpus='transfer32',
        coefficients=sha256(packed(tensor)).hexdigest(),trainer=digest(Path(__file__)),torch=torch.__version__,
        **{k:ref['params'][k] for k in ('slots','roleData','roleTrace','roleRows','roleSlots')})
    data=dict(name=f'{mode}-transfer32-{tranche}-{arm}',mode=mode,params=params,
        log=log,binding=tensor,parity=objective.examples)
    build(data,work)
    print(data['name'],log['before'],log['after'],log['pairs'],flush=True)


if __name__=='__main__':
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    mode,tranche=sys.argv[1:]
    slots,info,ref=collect(mode,tranche)
    for arm in ('all','linked'):
        fit(mode,tranche,arm,slots,info,ref)
