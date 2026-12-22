"""Fit the original exchange policy's Linked channels using both admitted pools."""
from base64 import b64encode
from collections import Counter,defaultdict
from hashlib import sha256
from pathlib import Path
import json
import sys
import numpy as np
import torch

from pool import root,here,work,source,read,rows,digest,emit
sys.path.insert(0,str(here.parent/'transfer32'))
from attach import original,attach,packed
from clean import collect,Channels,Batches,MODELS,unpack,read_training,features,positions,Objective


@torch.no_grad()
def additional(mode,offset):
    meta,records,data=read_training('input1',work)
    assert meta['accepted']==digest(source)
    labels=defaultdict(list)
    for c in rows(work/'supplement.slots.jsonl'):
        labels[c['id']].append(c)
    info,params=unpack(original(mode))
    cfg=meta['menu']
    assert cfg['dataset']==info['dataset']
    batches=Batches(cfg,data,'cpu',1)
    codes={r:i+1 for i,r in enumerate(info['roles'])}
    remap=np.array([0]+[codes.get(r,0) for r in batches.roles],dtype=np.int32)
    batches.edges[:,1]=remap[batches.edges[:,1]]
    model=MODELS[mode]({**cfg,'context':info['context']},info['roles'])
    model.load_state_dict(params,strict=True)
    model.eval()
    channel=Channels(data)
    n=cfg['constants']
    for t,item in enumerate(records):
        if item['id'] not in labels:continue
        encoding,inputs,types,batch,gold=batches.batch(np.array([t]))
        _,scores=model(model.embed(*encoding),inputs,types,batch,gold[:,1],gold[:,2])
        begin=batches.starts[t]
        ids=[*range(1,n+1),*batches.wire[begin:begin+batches.lens[t]].tolist()]
        start,end=n+int(data['memory'][t]),n+int(gold[0,1])
        query=channel.query(ids,start,end)
        order=positions(channel,ids,n,start,end)
        available=types[0].tolist()
        for c in labels.pop(item['id']):
            op,slot,good=[c[k] for k in ('op','slot','good')]
            assert c['action']==0 and not c['prior']
            assert op==gold[0,2] and good==gold[0,slot+3]
            assert c['current']==gold[0,3:3+slot].tolist()
            domain=cfg['domain'][op][slot]
            indices=[j for j in range(end) if domain[available[j]]]
            assert c['peers']==[j for j in indices if j!=good]
            values={j:channel.values(ids[j]) for j in indices}
            points={j:float(scores[0,slot,j]) for j in indices}
            assert all(np.isfinite(v) and v>-1e4 for v in points.values())
            items={j:features(query,order,values[j],c['current'],c['prior'],j) for j in indices}
            yield dict(**c,t=t+offset,step=end-n,query=query,order=order,values=values,points=points,items=items)
    assert not labels
    channel.values.cache_clear()


def extend(objective,slots,supplement):
    seen=set()
    count=0
    for q in slots:
        count+=1
        op,slot,good=q['op'],q['slot'],q['good']
        for bad in q['peers']:
            index=len(objective.gaps)
            objective.gaps.append(q['points'][good]-q['points'][bad])
            objective.schedule.update(json.dumps([q['t'],q['step'],op,slot,good,bad]).encode())
            terms=Counter()
            for a,b in zip(q['items'][good],q['items'][bad],strict=True):
                terms.update(a)
                terms.subtract(b)
            objective.add_terms(index,op,slot,terms)
            key=(op,slot,bool(q['prior']),bad in q['current'],bad in q['prior'])
            if key not in seen and any(terms.values()):
                seen.add(key)
                objective.examples.append(dict(index=index,op=op,slot=slot,query=q['query'],order=q['order'],
                    current=q['current'],prior=q['prior'],good=good,bad=bad,supplement=supplement,
                    a=q['values'][good],b=q['values'][bad]))
    return count


def fit(mode):
    data=read(work/'pool.json')
    archive=original(mode)
    source_digest=digest(archive)
    prior=root/'models'/mode/'weights/candidates/transfer32'/f'{mode}-transfer32-expanded-linked.json'
    earlier=read(prior)
    assert earlier['params']['source']==source_digest
    assert earlier['params']['roleData']==data['original'] and earlier['params']['slots']==data['priorSlots']
    assert data['supplement']==digest(source)
    objective=Objective()
    slots,info,_=collect(mode,'expanded')
    n=extend(objective,slots,False)
    del slots
    assert n==earlier['params']['roleSlots']==2896
    assert objective.schedule.hexdigest()==earlier['log']['pairsSHA']
    assert len(objective.gaps)==earlier['log']['pairs']==19260
    print('Verified the full training prefix',n,len(objective.gaps),flush=True)
    n+=extend(objective,additional(mode,earlier['params']['roleRows']),True)
    assert n==data['roleSlots'] and len(objective.gaps)==data['comparisons']
    print('Combined training pool',n,len(objective.gaps),flush=True)
    vector,log=objective.fit()
    tensor=dict(coordinates=list(objective.keys),float32le=b64encode(vector.numpy().astype('<f4').tobytes()).decode())
    name=f'{mode}-balancedPointer34-linked'
    settings=info['simulation']
    params=dict(arm=settings['arm'],inputCondition='input1',menu=info['dataset'],source=source_digest,
        backbone=source_digest,projection='linked',seed=settings['seed'],context=info['context'],
        tranche='balanced',corpus='balancedPointer34',coefficients=sha256(packed(tensor)).hexdigest(),
        trainer=digest(Path(__file__)),torch=torch.__version__,prefix=digest(prior),pool=digest(work/'pool.json'),
        **{k:data[k] for k in ('slots','roleData','roleTrace','roleRows','roleSlots','groups','supplement')})
    cfg=dict(name=name,mode=mode,params=params,log=log,binding=tensor,parity=objective.examples)
    cfg['sha256']=attach(archive,cfg,tensor,work/(name+'.zip'))
    emit(work/(name+'.json'),cfg)
    print(name,log['before'],log['after'],log['pairs'],flush=True)


if __name__=='__main__':
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    fit(sys.argv[1])
