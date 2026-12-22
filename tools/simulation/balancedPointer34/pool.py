"""Check complete balanced sibling groups, replay them and freeze object-address labels."""
from collections import Counter,defaultdict
from pathlib import Path
from hashlib import sha256
import importlib.util
import sys
import json

here=Path(__file__).resolve().parent
root=here.parents[2]
work=root/'runs/balancedPointer34'
original=root/'runs/roles32/expanded'
labels=root/'tests/lineage/simulation/roles32/expanded/toolVSS-expanded-731.slots.jsonl'
dataset=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31'
batch=dataset/'subscription/balanced'
source=batch/'accepted.jsonl'


def read(path):
    return json.loads(path.read_bytes())


def rows(path):
    return list(map(json.loads,path.read_bytes().splitlines()))


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def join_digest(*paths):
    sha=sha256()
    for path in paths:
        sha.update(path.read_bytes())
    return sha.hexdigest()


def emit(path,data):
    with path.open('x') as f:
        json.dump(data,f,indent=2)
        f.write('\n')


def write_rows(path,data):
    with path.open('x') as f:
        for q in data:
            f.write(json.dumps(q,separators=(',',':'))+'\n')


def verify():
    screen_path=root.parent/'nlu-demo/benchmarks/webmeet/scripts/context/fit31/overlap.py'
    spec=importlib.util.spec_from_file_location('screen',screen_path)
    screen=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(screen)
    screen.train=source
    sys.argv=['overlap.py',str(work/'direct-overlap.json')]
    screen.main()
    lock=read(work/'direct-overlap.json')
    assert lock['accepted']==digest(source)
    goals={r['parent']:r for r in rows(batch/'goals.jsonl')}
    check={r['parent']:r for r in rows(batch/'verification.jsonl')}
    approved={r['parent']:r for r in rows(source)}
    assert len(goals)==1512 and set(goals)==set(check)
    assert set(approved)=={k for k,t in check.items() if t['accepted']}
    assert len(approved)==lock['rows']
    excluded=set(lock['excludeParents'])
    groups={}
    counts=defaultdict(Counter)
    for parent,g in goals.items():
        verdict=check[parent]
        sibling=g.get('sibling')
        assert g['split']=='train' and len(g['branches'])==1
        group=parent
        if sibling:
            peer=goals[sibling]
            assert peer['sibling']==parent and g['scene']==peer['scene']
            assert (g['how']=='creation')!=(peer['how']=='creation')
            assert check[sibling]['accepted']==verdict['accepted']
            if parent in excluded or sibling in excluded:
                excluded.update((parent,sibling))
            group=min(parent,sibling)
        record=groups.setdefault(group,dict(group=group,accepted=verdict['accepted'],
                                              screened=parent in excluded,members=[]))
        record['members'].append(dict(parent=parent,id=verdict['id'],how=g['how'],
                                      status=verdict['status'],size=g['size']))
        c=counts[g['how']]
        c['submitted']+=1
        c['matchedScene']+=bool(verdict['matched'])
        c['confirmedMannerAndScene']+=bool(verdict['matched'] and verdict.get('manner')==g['how'])
        c['accepted']+=verdict['accepted']
        if parent in approved:
            q=approved[parent]
            assert verdict['matched'] and verdict['reachable'] and not verdict['overlap']
            assert q['split']=='train' and q['how']==verdict['manner']==g['how']
            assert q['id']==verdict['id'] and q['scene']==g['scene'] and not q['history']
            assert q['calls']==g['branches'][0]['calls'] and q['after']==g['branches'][0]['goal']
            assert len(q['calls'])==1
            c['retained']+=parent not in excluded
    lock['excludeParents']=sorted(excluded)
    assert sum(len(g['members'])==2 for g in groups.values())==432
    emit(work/'overlap.json',lock)
    write_rows(work/'groups.jsonl',groups.values())
    return dict(groups=len(groups),paired=sum(len(g['members'])==2 for g in groups.values()),
        pairedRetained=sum(len(g['members'])==2 and g['accepted'] and not g['screened'] for g in groups.values()),
        rows=len(approved),byManner={k:dict(v) for k,v in counts.items()})


def label(group_counts):
    sys.path.insert(0,str(here.parent/'fit31'))
    from prepare import prepare
    from fit_projection import read_training
    from fit import Batches
    import numpy as np
    prepare('input1',source,work)
    meta,records,data=read_training('input1',work)
    menu=meta['menu']
    cfg=Batches(menu,data,'cpu',1)
    omit=set(read(work/'overlap.json')['excludeParents'])
    training=[q for q in rows(source) if q['parent'] not in omit]
    pool=original/'train.jsonl'
    previous=read(original/'input1.json')
    assert previous['rows']==1874 and previous['accepted']==digest(pool)
    assert previous['trace']==digest(original/'input1.jsonl')
    assert previous['menu']['dataset']==menu['dataset']
    prefix=rows(labels)
    assert len(prefix)==2896 and sum(len(q['peers']) for q in prefix)==19260
    assert len({q['id'] for q in training+rows(pool)})==len(training)+previous['rows']
    assert not set(q['parent'] for q in training).intersection(q['parent'] for q in rows(pool))
    slots=[]
    by=Counter()
    peers=Counter()
    for t,(q,r) in enumerate(zip(training,records,strict=True)):
        assert q['id']==r['id']
        _,_,types,_,gold=cfg.batch(np.array([t]))
        _,step,op,*args=gold[0].tolist()
        call=q['calls'][0]
        assert menu['ops'][op]==call['type'] and len(gold)==2 and int(gold[1,2])==0
        ids={o['id'] for o in q['scene']['objects']}
        contributed=0
        for slot,key in enumerate(menu['slots'][op]):
            if call['args'][key] not in ids:continue
            good=args[slot]
            domain=menu['domain'][op][slot]
            indices=[j for j in range(menu['constants']+step) if domain[types[0,j]]]
            assert good in indices
            others=[j for j in indices if j!=good]
            if not others:continue
            slots.append(dict(id=r['id'],action=0,op=op,slot=slot,good=good,peers=others,current=args[:slot],prior=[]))
            contributed+=1
            by[q['how']]+=1
            peers[q['how']]+=len(others)
        assert bool(contributed)==(q['how']!='creation')
    for manner,info in group_counts['byManner'].items():
        info.update(slots=by[manner],alternatives=peers[manner])
    target=work/'supplement.slots.jsonl'
    write_rows(target,slots)
    # The original input bytes and exact labels stay reusable without re-fitting a backbone.
    for filename in (pool,source,labels):
        assert filename.read_bytes().endswith(b'\n')
    if omit:
        retained=work/'screened.jsonl'
        write_rows(retained,training)
    else:
        retained=source
    info=dict(original=previous['accepted'],priorSlots=digest(labels),supplement=digest(source),
        retained=digest(retained),verification=digest(batch/'verification.jsonl'),goals=digest(batch/'goals.jsonl'),
        groups=digest(work/'groups.jsonl'),overlap=digest(work/'overlap.json'),
        roleData=join_digest(pool,retained),roleTrace=join_digest(original/'input1.jsonl',work/'input1.jsonl'),
        roleRows=len(training)+previous['rows'],roleSlots=len(prefix)+len(slots),slots=join_digest(labels,target),
        comparisons=19260+sum(len(q['peers']) for q in slots),supplementCounts=group_counts)
    emit(work/'pool.json',info)
    print(json.dumps(info),flush=True)


if __name__=='__main__':
    work.mkdir(parents=True)
    label(verify())
