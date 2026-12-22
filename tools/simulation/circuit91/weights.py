"""Prepare verified single-goal views with the same total weight per source.

Run with no arguments to freeze the training rows. Use --parent order74 or
--parent blend86 only when the predecessor for the actual fit is known.
"""
from collections import Counter, defaultdict
from copy import deepcopy
from hashlib import sha256
from pathlib import Path
import argparse,gzip,json,sys
import numpy as np

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'contrasts74'))
from schedule import data,logs,runs,read,digest,save,dump,verify,root
index=data/'circuit91/manifest.json'
stage='units91'
dest=logs/stage
source=logs/'blend86/schedule.json'
screen=logs/'circuit91/screen.json'
spec=read(source)
meta=read(index)
assert digest(index)==read(screen)['manifest']
assert not read(screen)['development']
assert digest(source)==read(source.with_name('inventory.json'))['schedule']

def store(name,entry,v):
    assert v.dtype==np.dtype('<f4') and len(v)==entry['rows'] and min(v)>0
    f=dest/'weights'/(name+'.f32')
    save(f,v.tobytes())
    return dict(entry,weightFile=f.relative_to(logs).as_posix(),weights=digest(f))

def lengths(key,record,ops=None):
    with np.load(runs/key/'input4.npz') as f:
        assert not f['dev'].any()
        gold=f['gold']
        assert np.array_equal(gold[gold[:,2]==0,0],np.arange(record['rows']))
        if ops is not None:
            assert 'mask' not in f or np.all(f['mask'])
            ops.update(menu[i] or 'STOP' for i in gold[:,2])
        return np.bincount(gold[:,0])

menu=read(runs/next(iter(spec['sources']))/'input4.json')['menu']['ops']
def pack(name,ops):
    key='mass38/'+name
    original='mass38/'+name.removeprefix('circuit91-')
    old=spec['sources'][original]
    w=logs/old['weightFile']
    assert digest(w)==old['weights']
    prior=np.fromfile(w,dtype='<f4')
    first=lengths(original,old)
    assert len(prior)==len(first)==old['rows']
    folder=runs/key
    proof=read(folder/'units.json')
    assert digest(screen)==proof['screen']
    p=folder/'input4.json'
    m=read(p)
    assert digest(p)==proof['metadata']
    assert m['rows']==meta['turns'][name]
    assert m['menu']['ops']==menu and m['menu']['dataset']==read(logs/'coverage/classes.json')['dataset']
    assert digest(folder/'input4.npz')==proof['packed']
    assert proof['trace']==m['trace']==digest(folder/'input4.jsonl')
    assert digest(runs/name/'scene.jsonl')==m['accepted']==proof['origin']==meta['scenes'][name]
    assert proof['encoder']==digest(here/'encode.mjs')
    units=lengths(key,m,ops)
    assert len(units)==m['rows']
    count=0
    groups=defaultdict(list)
    traces=list((runs/original/'input4.jsonl').read_bytes().splitlines(keepends=True))
    for i,(raw,new) in enumerate(zip(map(json.loads,(runs/name/'scene.jsonl').open()),
                                    map(json.loads,(folder/'input4.jsonl').open()),strict=True)):
        j=raw['origin']['index']
        old_trace=json.loads(traces[j])
        assert raw['origin']['source']==original
        assert raw['origin']['id']==old_trace['id'] and raw['parent']==new['parent']==old_trace['parent']
        assert raw['origin']['trace'] in (sha256(traces[j]).hexdigest(),sha256(traces[j].rstrip()).hexdigest())
        assert new['id']==raw['id'] and new['circuit91']['unit']==len(groups[j])
        assert new['prefix']+2==units[i]
        groups[j].append(i)
        count+=1
    assert count==len(units)
    before=prior.copy()
    after=np.zeros(len(units),'<f4')
    for j,ids in groups.items():
        n=int(units[ids].sum())
        assert len(ids)>1 and n==first[j]+len(ids)-1
        before[j]=prior[j]/2
        after[ids]=prior[j]*first[j]/(2*n)
    start=np.sum(first*prior,dtype=np.float64)
    final=np.sum(first*before,dtype=np.float64)+np.sum(units*after,dtype=np.float64)
    assert np.isclose(start,final,rtol=1e-6)
    r={k:m[k] for k in ('rows','accepted','trace','overlap','encoder')}
    r.update(zone='units',writer='circuit91',packed=proof['packed'],metadata=proof['metadata'])
    result=dict(original=original,sourceProof=digest(folder/'units.json'),originalWeights=old['weights'],
                episodes=len(groups),rows=len(units),decisions=int(units.sum()),withHistory=m['withHistory'],
                originalMass=float(start),finalMass=float(final))
    return store(name,r,after),store(name.removeprefix('circuit91-'),old,before),result

def build():
    ops=Counter()
    rows={};modified={};reports={}
    for name in meta['scenes']:
        key='mass38/'+name
        new,old,record=pack(name,ops)
        rows[key]=new
        modified[record['original']]=old
        reports[key]=record
    assert ops==Counter(meta['operations'])
    for k,v in [('episodes','acceptedSplit'),('rows','units'),('decisions','decisions'),('withHistory','withHistory')]:
        assert sum(r[k] for r in reports.values())==meta['counts'][v]
    receipt=dict(base=digest(source),manifest=digest(index),code=digest(here/'weights.py'),split=digest(screen),
        weighting='Half the original decision mass stays intact. The other half is distributed over every verified component and stop for that message.',
        rows=rows,adjusted=modified,byPack=reports,operations=ops)
    dump(dest/'components.json',receipt)
    print('Approved component views',dict(ops))

def assemble(parent):
    report=read(dest/'components.json')
    assert report['manifest']==digest(index) and report['base']==digest(source)
    archive=read(logs/parent/'audit.json')['archives']['wireVSS']['archive']
    assert archive==digest(runs/'mass38'/f'wireVSS-mass38-{parent}-731.zip')
    out=deepcopy(spec)
    out.update(parent=parent,stage=stage,parents={'wireVSS':archive},prior=digest(logs/parent/'schedule.json'),control=digest(source))
    out['sources'].update(report['adjusted'])
    out['sources'].update(report['rows'])
    out['units']=dict(manifest=digest(index),record=digest(dest/'components.json'),weighting=report['weighting'])
    n=meta['counts']
    out['zones']['units']=dict(families=read(screen)['families'],turns=n['units'],
        withHistory=n['withHistory'],decisions=n['decisions'],operations=report['operations'])
    out['operations']=Counter(spec['operations'])+Counter(report['operations'])
    out['rows']+=n['units']
    out['added']+=n['units']
    out['decisionsAdded']+=n['decisions']
    verify(out)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--parent',choices=['order74','blend86'])
    args=parser.parse_args()
    if args.parent:assemble(args.parent)
    else:build()
