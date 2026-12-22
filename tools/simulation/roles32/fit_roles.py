"""Train matched VSS projections using numeric SOP features and causal pointers."""
from base64 import b64encode
from collections import Counter,defaultdict
from pathlib import Path
import json
import sys
import time
import numpy as np
import torch

from assemble import root,here,digest,parent,assemble
sys.path.append(str(here.parent/'fit31'))
from prepare import dump
from fit_projection import read_training,read
from binding import Channels,Objective,similarities
from fit import Batches,unpack
from train import MODELS

work=root/'runs/roles32'
ledger=root/'tests/lineage/simulation/roles32'
source=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31/accepted.jsonl'
CHANNEL=2**34


def positions(channels,ids,world,start,end):
    roles=defaultdict(dict)
    for k in ids[world:start]:
        for s,u in channels.values(k):
            roles[u][s]=True
    spans={}
    pos=[]
    for i in range(start,end):
        for _,u in channels.values(ids[i]):
            pos.append([i-start,0])
            for s in roles[u]:
                spans.setdefault(s,[i-start,i-start])[1]=i-start
    x=channels.arrays
    for i in range(start,end):
        k=ids[i]
        for target,_ in x['edges'][x['offset'][k]:x['offset'][k+1]]:
            if start<=target<end:
                pos.extend([int(target-start),int(np.sign(target-i))] for _ in channels.values(ids[target]))
    return dict(positions=pos,length=end-start,spans=list(map(list,spans.items())))


def features(query,order,candidate,current,prior,index):
    basic=Counter()
    for r,s,v in similarities(query,candidate):
        basic[r,s]+=v
    rank=Counter()
    spans=dict(order['spans'])
    for (r,u),(at,direction) in zip(query,order['positions'],strict=True):
        for s,v in candidate:
            if u!=v:continue
            lo,hi=spans.get(s,(at,at))
            position=2*at/(order['length']-1)-1 if order['length']>1 else 0
            relative=2*(at-lo)/(hi-lo)-1 if hi>lo else 0
            for k,factor in enumerate((1,position,relative,direction,position*bool(prior),relative*bool(prior)),1):
                rank[CHANNEL*k+r,s]+=factor
                if r>0:rank[CHANNEL*k,s]+=factor
    link={(0,1):int(index in current),(0,2):int(index in prior)}
    return basic,rank,link


@torch.no_grad()
def collect(mode,seed,tranche):
    folder=root/'runs/fit31' if tranche=='base' else work/'expanded'
    meta,records,arrays=read_training('input1',folder)
    path=source if tranche=='base' else folder/'train.jsonl'
    lock=read(folder/'overlap.json')
    assert digest(path)==lock['accepted']==meta['accepted']
    rows=[q for q in map(json.loads,path.read_bytes().splitlines()) if q['parent'] not in lock['excludeParents']]
    assert all(r['split']=='train' for r in rows)
    src=parent(mode,seed)
    menu=meta['menu']
    info,weights=unpack(src)
    assert digest(src)==read(src.with_suffix('.json'))['sha256']
    assert menu['dataset']==info['dataset'] and info['simulation']['inputCondition']=='input1'
    if tranche=='base':
        assert info['simulation']['accepted']==meta['accepted'] and info['simulation']['newTrace']==meta['trace']
    batches=Batches(menu,arrays,'cpu',1)
    codes={r:i+1 for i,r in enumerate(info['roles'])}
    remap=np.array([0]+[codes.get(r,0) for r in batches.roles],dtype=np.int32)
    batches.edges[:,1]=remap[batches.edges[:,1]]
    model=MODELS[mode]({**menu,'context':info['context']},info['roles'])
    model.load_state_dict(weights,strict=True)
    model.eval()
    channel=Channels(arrays)
    constants=menu['constants']
    slots=[]
    log=[]
    for t,(row,rec) in enumerate(zip(rows,records,strict=True)):
        assert row['id']==rec['id']
        encoding,inputs,types,batch,labels=batches.batch(np.array([t]))
        labels_list=labels.tolist()
        assert len(labels_list)==len(row['calls'])+1 and labels_list[-1][2]==0
        _,scores=model(model.embed(*encoding),inputs,types,batch,labels[:,1],labels[:,2])
        begin=batches.starts[t]
        ids=[*range(1,constants+1),*batches.wire[begin:begin+batches.lens[t]].tolist()]
        start,end=constants+int(arrays['memory'][t]),constants+int(labels_list[0][1])
        query=channel.query(ids,start,end)
        order=positions(channel,ids,constants,start,end)
        assert len(order['positions'])==len(query)
        available=types[0].tolist()
        world={o['id'] for o in row['scene']['objects']}
        prior=[]
        for i,call in enumerate(row['calls']):
            _,step,op,*args=labels_list[i]
            assert menu['ops'][op]==call['type']
            current=[]
            for slot,name in enumerate(menu['slots'][op]):
                good=args[slot]
                assert good>=0
                if call['args'][name] in world:
                    domain=menu['domain'][op][slot]
                    indices=[j for j in range(constants+step) if domain[available[j]]]
                    assert good in indices
                    peers=[j for j in indices if j!=good]
                    if peers:
                        values={j:channel.values(ids[j]) for j in indices}
                        points={j:float(scores[i,slot,j]) for j in indices}
                        assert all(np.isfinite(v) and v>-1e4 for v in points.values())
                        items={j:features(query,order,values[j],current,prior,j) for j in indices}
                        slots.append(dict(t=t,op=op,slot=slot,step=step,query=query,order=order,
                            values=values,points=points,items=items,good=good,peers=peers,
                            current=list(current),prior=list(prior)))
                        log.append(dict(id=rec['id'],action=i,op=op,slot=slot,good=good,
                            peers=peers,current=list(current),prior=list(prior)))
                current.append(good)
            prior=current
    channel.values.cache_clear()
    return info,meta,slots,log


def train(mode,tranche,seed):
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(seed)
    assert tranche in ('base','expanded')
    work.mkdir(exist_ok=True,parents=True)
    info,meta,slots,log=collect(mode,seed,tranche)
    trace=work/f'{mode}-{tranche}-{seed}.slots.jsonl'
    with trace.open('x') as f:
        for q in log:
            f.write(json.dumps(q,separators=(',',':'))+'\n')
    print(mode,tranche,seed,'slots',len(slots),'peers',sum(len(s['peers']) for s in slots),flush=True)
    for count,arm in enumerate(('all','order','linked'),1):
        start=time.monotonic()
        objective=Objective()
        seen=set()
        for row in slots:
            good=row['good']
            op,slot=row['op'],row['slot']
            for bad in row['peers']:
                gap=row['points'][good]-row['points'][bad]
                index=len(objective.gaps)
                objective.gaps.append(gap)
                objective.schedule.update(json.dumps([row['t'],row['step'],op,slot,good,bad]).encode())
                terms=Counter()
                for x,y in zip(row['items'][good][:count],row['items'][bad][:count],strict=True):
                    terms.update(x)
                    terms.subtract(y)
                objective.add_terms(index,op,slot,terms)
                probe=(op,slot,bool(row['prior']),bad in row['current'],bad in row['prior'])
                if probe not in seen and any(terms.values()):
                    seen.add(probe)
                    objective.examples.append(dict(index=index,op=op,slot=slot,query=row['query'],
                       order=row['order'],current=row['current'],prior=row['prior'],good=good,bad=bad,
                       a=row['values'][good],b=row['values'][bad]))
        vector,stats=objective.fit()
        name=f'{mode}-roles32-{tranche}-{arm}-{seed}'
        params=dict(**info['simulation'],continued=digest(parent(mode,seed)),projection=arm,
            tranche=tranche,slots=digest(trace),roleData=meta['accepted'],roleTrace=meta['trace'],
            roleRows=meta['rows'],roleSlots=len(slots),trainer=digest(Path(__file__)),
            torch=torch.__version__)
        data=dict(name=name,mode=mode,params=params,log=stats,parity=objective.examples,
            binding=dict(coordinates=list(objective.keys),float32le=b64encode(vector.numpy().astype('<f4').tobytes()).decode()))
        data['sha256']=assemble(data,work/(name+'.zip'))
        dump(work/(name+'.json'),data)
        print(name,stats['before'],stats['after'],stats['pairs'],time.monotonic()-start,flush=True)


if __name__=='__main__':
    train(sys.argv[1],sys.argv[2],int(sys.argv[3]))
