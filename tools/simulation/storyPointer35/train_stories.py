"""Fit two Linked projections on the same original input 4 VSS scores."""
from base64 import b64encode
from collections import Counter,defaultdict
from hashlib import sha256
from pathlib import Path
import json
import sys
import numpy as np
import torch

from exposure import check
from ambiguity import bounds
from pool import here,work,scene,read,rows,digest,original,schedules
sys.path.insert(0,str(here.parent/'transfer32'))
from attach import attach,packed
from clean import Channels,Batches,MODELS,unpack,read_training,features,positions,Objective


@torch.no_grad()
def collect(mode,data,slots):
    meta,records,arrays=read_training('input4',scene)
    assert digest(scene/'input4.json')==data['inputDigest']
    assert data['roleTrace']==meta['trace'] and data['roleData']==meta['accepted']
    src=original(mode)
    info,weights=unpack(src)
    assert info['simulation']['inputCondition']=='input4'
    assert digest(src)==read(src.with_suffix('.json'))['sha256']
    menu=meta['menu']
    assert menu['dataset']==info['dataset']
    batches=Batches(menu,arrays,'cpu',1)
    codes={r:i+1 for i,r in enumerate(info['roles'])}
    remap=np.array([0]+[codes.get(r,0) for r in batches.roles],dtype=np.int32)
    batches.edges[:,1]=remap[batches.edges[:,1]]
    model=MODELS[mode]({**menu,'context':info['context']},info['roles'])
    model.load_state_dict(weights,strict=True)
    model.eval()
    channel=Channels(arrays)
    constants=menu['constants']
    by_turn=defaultdict(list)
    for index,q in enumerate(slots):
        if q['peers']:
            by_turn[q['t']].append((index,q))
    margins={}
    for t,observations in by_turn.items():
        record=records[t]
        encoding,inputs,types,batch,labels=batches.batch(np.array([t]))
        _,scores=model(model.embed(*encoding),inputs,types,batch,labels[:,1],labels[:,2])
        begin=batches.starts[t]
        ids=[*range(1,constants+1),*batches.wire[begin:begin+batches.lens[t]].tolist()]
        start,end=constants+int(arrays['memory'][t]),constants+int(labels[0,1])
        query=channel.query(ids,start,end)
        assert sha256(packed(query)).hexdigest()==record['query']
        order=positions(channel,ids,constants,start,end)
        available=types[0].tolist()
        for index,q in observations:
            i,op,slot,good=(q[k] for k in ('action','op','slot','good'))
            assert q['id']==record['id'] and op==labels[i,2] and good==labels[i,slot+3]
            assert q['step']==int(labels[i,1]) and available[good]==q['kind']
            domain=menu['domain'][op][slot]
            indices=[j for j in range(constants+q['step']) if domain[available[j]]]
            assert good in indices and q['peers']==[j for j in indices if j!=good]
            assert q['current']==labels[i,3:3+slot].tolist()
            assert q['prior']==([j for j in labels[i-1,3:].tolist() if j>=0] if i else [])
            values={j:channel.values(ids[j]) for j in indices}
            points={j:float(scores[i,slot,j]) for j in indices}
            assert all(np.isfinite(v) and v>-1e4 for v in points.values())
            items={j:features(query,order,values[j],q['current'],q['prior'],j) for j in indices}
            margins[index]=dict(**q,query=query,order=order,values=values,points=points,items=items)
        if len(margins)%100==0:print('frozen slots',len(margins),flush=True)
    channel.values.cache_clear()
    assert len(margins)==data['roleSlots']
    return margins,info


def fit(mode,arm,data,order,margins,info):
    objective=Objective()
    seen=set()
    for source in order:
        q=margins[source]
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
            key=(op,slot,good in q['new'],bool(q['prior']),bad in q['current'],good in q['prior'],bad in q['prior'])
            if key not in seen and any(terms.values()):
                seen.add(key)
                objective.examples.append(dict(index=index,op=op,slot=slot,query=q['query'],order=q['order'],
                    current=q['current'],prior=q['prior'],good=good,bad=bad,source=source,
                    a=q['values'][good],b=q['values'][bad]))
    assert len(order)==data['roleSlots'] and len(objective.gaps)==data['comparisons']
    vector,log=objective.fit()
    tensor=dict(coordinates=list(objective.keys),float32le=b64encode(vector.numpy().astype('<f4').tobytes()).decode())
    key=f'{mode}-storyPointer35-{arm}'
    settings=info['simulation']
    archive=original(mode)
    source_digest=digest(archive)
    params=dict(arm=settings['arm'],inputCondition='input4',menu=info['dataset'],source=source_digest,
        backbone=source_digest,projection='linked',seed=settings['seed'],context=info['context'],
        tranche='stories',corpus='storyPointer35',treatment=arm,coefficients=sha256(packed(tensor)).hexdigest(),
        trainer=digest(Path(__file__)),torch=torch.__version__,pool=digest(work/'pool.json'),
        **check(),**{k:data[k] for k in ('slots','roleData','roleTrace','roleRows','roleSlots','schedules')})
    candidate=dict(name=key,mode=mode,params=params,log=log,binding=tensor,parity=objective.examples)
    candidate['sha256']=attach(archive,candidate,tensor,work/(key+'.zip'))
    with (work/(key+'.json')).open('x') as f:
        json.dump(candidate,f,separators=(',',':'))
        f.write('\n')
    print(key,log['before'],log['after'],log['pairs'],flush=True)


def run(mode):
    check()
    data=read(work/'pool.json')
    assert data['counts']['matched']>0,'No exact contrast on admitted prefixes'
    assert data['slots']==digest(work/'slots.jsonl') and data['schedules']==digest(work/'schedules.json')
    slots=rows(work/'slots.jsonl')
    arms=schedules(slots)
    assert arms==read(work/'schedules.json')
    margins,info=collect(mode,data,slots)
    bounds(mode,margins)
    for arm,order in arms.items():
        fit(mode,arm,data,order,margins,info)


if __name__=='__main__':
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    run(sys.argv[1])
