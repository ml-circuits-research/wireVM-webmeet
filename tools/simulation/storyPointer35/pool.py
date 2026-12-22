"""Freeze the typed choices visible at each admitted prefix and match repeated targets."""
from collections import Counter,defaultdict
from hashlib import sha256
from pathlib import Path
import json
import sys
import os

here=Path(__file__).resolve().parent
root=here.parents[2]
work=root/'runs/storyPointer35'
phase=os.environ.get('POINTER35_PHASE','scene')
assert phase in ('original','scene')
scene=root/'runs/stories35'/phase
source=root/'runs/stories35/scene.jsonl'
if phase=='original':
    work=work/'original'
    source=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31/subscription/stories/accepted.jsonl'
ledger=root/'tests/lineage/simulation/storyPointer35'


def digest(path):
    h=sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda:f.read(1048576),b''):
            h.update(chunk)
    return h.hexdigest()


def read(path):
    return json.loads(path.read_bytes())


def rows(path):
    with path.open() as f:
        return [json.loads(line) for line in f]


def emit(path,data):
    with path.open('x') as f:
        json.dump(data,f,indent=2)
        f.write('\n')


def original(mode):
    suffix={'toolVSS':'sum','wireVSS':'copied'}[mode]
    return root/'models'/mode/'weights/candidates/exchanges-v1'/f'{mode}-input4-{suffix}.zip'


def stratum(c):
    if c['objects']==1 and c['eligible'] and c['peers']:
        return c['previous'],c['op'],c['slot'],len(c['peers'])+1,c['eligible']


def schedules(slots):
    full=[i for i,c in enumerate(slots) if c['peers']]
    different=defaultdict(list)
    visited=Counter()
    for i in full:
        c=slots[i]
        key=stratum(c)
        if key and c['good'] not in c['prior']:
            different[key].append(i)
    repeat=[]
    for i in full:
        c=slots[i]
        key=stratum(c)
        if key and c['good'] in c['prior'] and different[key]:
            peers=different[key]
            substitute=peers[visited[key]%len(peers)]
            visited[key]+=1
            assert stratum(slots[substitute])==key
            repeat.append(substitute)
        else:
            repeat.append(i)
    def counts(order):
        return Counter((slots[i]['op'],slots[i]['slot'],len(slots[i]['peers'])) for i in order)
    assert counts(repeat)==counts(full)
    return dict(full=full,repeat=repeat)


def summary(slots,arms,ops):
    def count(subset):
        return dict(slots=len(subset),alternatives=sum(len(c['peers']) for c in subset),
                    requests=len({c['t'] for c in subset}),earlierInCall=sum(c['good'] in c['current'] for c in subset),
                    priorSelectable=sum(bool(c['eligible']) for c in subset),
                    priorRepeated=sum(c['good'] in c['prior'] for c in subset),
                    newSelectable=sum(bool(c['new']) for c in subset),
                    newChoices=sum(len(c['new']) for c in subset),
                    newSelected=sum(c['good'] in c['new'] for c in subset),
                    turnsWithNewSelection=len({c['t'] for c in subset if c['good'] in c['new']}))
    supervised=[slots[i] for i in arms['full']]
    changed=[i for i,j in zip(arms['full'],arms['repeat'],strict=True) if i!=j]
    used={j for i,j in zip(arms['full'],arms['repeat'],strict=True) if i!=j}
    eligible=[i for i in arms['full'] if stratum(slots[i]) and slots[i]['good'] in slots[i]['prior']]
    assert set(changed)<=set(eligible)
    arrow=lambda c:ops[c['op']]=='tool.draw-arrow'
    assert not any(arrow(slots[i]) for i in changed)
    assert not any(arrow(slots[i]) for i in used)
    return dict(allObjects=count(slots),singleton=count([c for c in slots if not c['peers']]),
                arrowEndpoints=count([c for c in slots if arrow(c)]),
                supervisedEndpoints=count([c for c in supervised if arrow(c)]),
                matched=len(changed),unmatched=len(eligible)-len(changed),distinctSubstitutes=len(used),
                full=count(supervised),repeat=count([slots[i] for i in arms['repeat']]),
                byOperation={ops[k]:count([c for c in supervised if c['op']==k]) for k in sorted({q['op'] for q in supervised})})


def select(menu,objects,batches,records):
    import numpy as np
    n=menu['constants']
    for t,item in enumerate(records):
        _,_,types,_,labels=batches.batch(np.array([t]))
        kinds=types[0].tolist()
        actions=labels.tolist()
        assert len(actions)==item['prefix']+2 and actions[-1][2]==0
        first=n+actions[0][1]
        previous=None
        prior=[]
        for i,(_,step,op,*args) in enumerate(actions[:-1]):
            assert op and first<=n+step<len(kinds)
            args=args[:len(menu['slots'][op])]
            assert all(0<=j<n+step for j in args)
            count=sum(kinds[j] in objects for j in args)
            for slot,good in enumerate(args):
                if kinds[good] not in objects:
                    continue
                domain=menu['domain'][op][slot]
                choices=[j for j in range(n+step) if domain[kinds[j]]]
                assert good in choices
                yield dict(t=t,id=item['id'],action=i,step=step,op=op,slot=slot,good=good,kind=kinds[good],
                           peers=[j for j in choices if j!=good],kinds=[kinds[j] for j in choices],
                           objects=count,previous=previous,
                           current=args[:slot],prior=prior,eligible=len(set(prior).intersection(choices)),
                           new=[j for j in choices if j>=first and kinds[j] in objects])
            prior=args
            previous=op


def world(row,record,kinds,table):
    previous=row['history'][-1] if row['history'] else None
    ids=lambda scene:{v['id'] for v in scene['objects']}
    retained=len(ids(previous['after'])&ids(row['scene'])) if previous else 0
    visible={(table['classes'][i] or 'untyped') for i in kinds}
    stats=Counter()
    for obj in row['scene']['objects']:
        for prop,value in obj.items():
            if type(value) in (str,int,float,bool):
                stats[obj['kind'],prop,value]+=1
    largest={}
    for (kind,prop,_),n in stats.items():
        key=kind+'.'+prop
        largest[key]=max(largest.get(key,0),n)
    return dict(id=row['id'],turn=record['turns'],positionCount=len(row['calls']),
                world=sorted(visible),retained=retained,multiplicity=largest)


def prepare():
    # The corpus and its split have already been checked by fit31.prepare.
    sys.path.insert(0,str(here.parent/'roles32'))
    from fit_roles import read_training,Batches
    meta,records,arrays=read_training('input4',scene)
    menu=meta['menu']
    table=read(work/'classes.json')
    assert table['dataset']==menu['dataset']
    assert meta['overlap']==digest(scene/'overlap.json')
    assert meta['accepted']==digest(source)
    exclusions=set(read(scene/'overlap.json')['excludeParents'])
    batches=Batches(menu,arrays,'cpu',1)
    with source.open() as f,(work/'situations.jsonl').open('x') as out:
        included=(q for q in map(json.loads,f) if q['parent'] not in exclusions)
        for t,(row,rec) in enumerate(zip(included,records,strict=True)):
            assert row['split']=='train' and row['id']==rec['id'] and row['parent']==rec['parent']
            assert len(row['history'])==rec['turns'] and len(row['calls'])==rec['prefix']+1
            begin=batches.starts[t]
            wires=batches.wire[begin:begin+arrays['memory'][t]]
            record=world(row,rec,batches.types[wires].tolist(),table)
            out.write(json.dumps(record,separators=(',',':'))+'\n')
    slots=list(select(menu,table['objects'],batches,records))
    arms=schedules(slots)
    counts=summary(slots,arms,menu['ops'])
    with (work/'slots.jsonl').open('x') as f:
        for c in slots:
            f.write(json.dumps(c,separators=(',',':'))+'\n')
    emit(work/'schedules.json',arms)
    detail=dict(input='input4',phase=phase,situations=digest(work/'situations.jsonl'),roleData=meta['accepted'],roleTrace=meta['trace'],roleRows=len(records),
                source=source.resolve().relative_to(root.parent).as_posix(),parents=meta['parents'],
                withHistory=meta['withHistory'],roleSlots=counts['full']['slots'],comparisons=counts['full']['alternatives'],
                inputDigest=digest(scene/'input4.json'),classes=digest(work/'classes.json'),slots=digest(work/'slots.jsonl'),
                schedules=digest(work/'schedules.json'),counts=counts)
    emit(work/'pool.json',detail)
    print(json.dumps({k:v for k,v in counts.items() if k!='byOperation'}))


if __name__=='__main__':
    prepare()
