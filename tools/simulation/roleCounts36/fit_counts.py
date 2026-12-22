"""Estimate cumulative numeric coefficients with the frozen, identical parent margins."""
from base64 import b64encode
from collections import Counter
from hashlib import sha256
from pathlib import Path
import json
import sys
import torch

from signals import check,base,work,digest,here
from pool import original
from train_stories import collect,Objective
from count_archive import bundle,packed


def fit(mode):
    gates,pool,slots,order,coverage,prior=check()
    margins,info=collect(mode,pool,slots)
    seen=set()
    objective=Objective()
    for source in order:
        q=margins[source]
        op,slot,good=q['op'],q['slot'],q['good']
        counts,*rivals=prior[source]
        for bad,other in zip(q['peers'],rivals,strict=True):
            index=len(objective.gaps)
            objective.gaps.append(q['points'][good]-q['points'][bad])
            objective.schedule.update(json.dumps([q['t'],q['step'],op,slot,good,bad]).encode())
            terms=Counter()
            for a,b in zip(q['items'][good],q['items'][bad],strict=True):
                terms.update(a)
                terms.subtract(b)
            for j,(n,m) in enumerate(zip(counts,other,strict=True)):
                terms[0,3+j]+=n-m
            objective.add_terms(index,op,slot,terms)
            key=op,slot,tuple(counts),tuple(other)
            if key not in seen and any(terms.values()):
                seen.add(key)
                objective.examples.append(dict(index=index,source=source,op=op,slot=slot,
                    query=q['query'],order=q['order'],current=q['current'],prior=q['prior'],
                    good=good,bad=bad,a=q['values'][good],b=q['values'][bad],chosenCounts=counts,rivalCounts=other))
    assert objective.schedule.hexdigest()==coverage['pairsSHA']
    assert len(objective.gaps)==pool['comparisons']
    del margins
    vector,log=objective.fit()
    tensor=dict(coordinates=list(objective.keys),float32le=b64encode(vector.numpy().astype('<f4').tobytes()).decode())
    key=f'{mode}-roleCounts36-full'
    settings=info['simulation']
    source=digest(original(mode))
    params=dict(arm=settings['arm'],inputCondition='input4',menu=info['dataset'],source=source,
        backbone=source,projection='counted',seed=settings['seed'],context=info['context'],
        tranche='stories',corpus='roleCounts36',treatment='full',coefficients=sha256(packed(tensor)).hexdigest(),
        trainer=digest(Path(__file__)),collector=digest(here.parent/'storyPointer35/train_stories.py'),
        torch=torch.__version__,pool=digest(base/'pool.json'),countCoverage=digest(work/'coverage.json'),
        **gates,**{k:pool[k] for k in ('slots','roleData','roleTrace','roleRows','roleSlots','schedules')})
    data=dict(name=key,mode=mode,params=params,log=log,binding=tensor,parity=objective.examples)
    data['sha256']=bundle(data,True)
    with (work/(key+'.json')).open('xb') as f:f.write(packed(data)+b'\n')
    print(key,log['before'],log['after'],log['pairs'])


if __name__=='__main__':
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    fit(sys.argv[1])
