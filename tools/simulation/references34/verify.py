"""Check schedules, allocations, unchanged rehearsal and exact exported policy bytes."""
from collections import Counter
from hashlib import sha256
import json
import sys

from restore import work,ledger,here,root,read,sha,rebuild


def lines(path):
    return list(map(json.loads,path.read_bytes().splitlines()))


def deposit(path):
    target = ledger/path.relative_to(work)
    if not target.exists():
        target.parent.mkdir(parents=True,exist_ok=True)
        with target.open('xb') as f:
            f.write(path.read_bytes())
    assert sha(target) == sha(path)


def digest(data):
    return sha256(json.dumps(data,sort_keys=True).encode()).hexdigest()


def archive():
    for k in ['input4.json','input4.jsonl','sources.json']:
        deposit(work/k)
    for a in ('repeat','explicit'):
        entries = [p for p in (work/a).iterdir() if p.suffix in ('.json','.jsonl')]
        assert len(entries) == 36
        for f in entries:
            deposit(f)


def check_source():
    source = read(ledger/'sources.json')
    original = read(ledger.parent/'references32/sources.json')
    assert source['base'] == sha(ledger.parent/'references32/sources.json')
    label = root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31/subscription/control'
    assert source['source'] == sha(label/'accepted.jsonl')
    assert source['verification'] == sha(label/'verification.jsonl')
    assert source['original'] + source['added'] == source['total'] and not source['smoke']
    assert source['rowIds'][:source['original']] == original['orderedIds']
    assert source['rowIds'][source['original']:] == [a['control'] for a in source['substitutions']]
    assert source['repeat'] == list(range(source['original']))+[a['original'] for a in source['substitutions']]
    assert source['added'] == 2*(source['verifiedParents']-len(source['excluded']))
    cfg = read(ledger/'input4.json')
    trace = lines(ledger/'input4.jsonl')
    assert cfg['trace'] == sha(ledger/'input4.jsonl') and cfg['data'] == sha(ledger/'sources.json')
    assert cfg['encoder'] == sha(here.parent/'fit31/encode.mjs')
    assert cfg['rows'] == source['total'] == len(trace)//2
    for i,j in enumerate(source['repeat']):
        past,final = trace[2*i:2*i+2]
        orig,edit = trace[2*j:2*j+2]
        assert past['id'] == final['id']+'/inspect' and final['id'] == source['rowIds'][i]
        assert all(past[k]==orig[k] for k in ('input','query','before','after','operation','labels'))
        assert past['after'] == final['before']
        assert final['turns']==1 and final['context']['turns']==['user','assistant']
        assert final['operation']==edit['operation']
        if i!=j:
            assert final['after']!=edit['after'] and final['labels']!=edit['labels']
            assert final['parent']=='control-'+edit['parent']
            sibling = trace[2*(i^1)+1]
            assert sibling['parent']==final['parent']
            assert all(sibling[k]==final[k] for k in ('input','after','before','labels','operation'))
    return source,cfg


def check_schedules(source,cfg):
    for seed in ('731','732','733'):
        schedules,totals = {},[]
        for mode in ('wireVSS','toolVSS'):
            for allocation in ('repeat','explicit'):
                directory = ledger/allocation/'parents'
                name = f'{mode}-input4-references32-full-{seed}'
                summary = read(directory/f'{name}.json')
                plan = read(directory/f'{mode}-{seed}-schedule.json')
                params = summary['params']
                assert params['allocation']==allocation and params['study']=='references34'
                assert params['data']==cfg['data'] and params['newTrace']==cfg['trace']
                assert params['schedule']==digest(plan)
                assert len(plan)==3 and all(s['new']==4*source['total'] for s in summary['log'])
                assert plan==schedules.setdefault(allocation,plan)
                totals.append([s['decisions'] for s in summary['log']])
        assert all(t==totals[0] for t in totals)
        for repeat,explicit in zip(schedules['repeat'],schedules['explicit'],strict=True):
            assert sorted(i for old,ids in explicit if not old for i in ids)==list(range(2*source['total']))
            for left,right in zip(repeat,explicit,strict=True):
                assert left[0]==right[0]
                if left[0]:
                    assert left==right
                else:
                    assert left[1]==[2*source['repeat'][i//2]+i%2 for i in right[1]]
        print(seed,'matched',totals[0])


def check_weights():
    draws = {}
    for mode in ('wireVSS','toolVSS'):
        for allocation in ('repeat','explicit'):
            for seed in ('731','732','733'):
                probes = read(ledger/allocation/f'{mode}-input4-{seed}.parity.json')
                for arm, probe in zip(('random','contrast'),probes,strict=True):
                    _,path = rebuild(mode,allocation,seed,arm)
                    record = read(path)
                    assert record['sha256'] == probe['weights'] and probe['maxError'] < 1e-8
                    assert probe['source']==record['params']['source'] and probe['checked']==len(record['parity'])
                    trace = path.with_suffix('.jsonl')
                    assert record['params']['pairs']==sha(trace)
                    assert record['params']['adapter']==sha(here/'project34.py')
                    reference = read(root/'models'/mode/'weights/candidates/fit31'/path.name)
                    assert all(record['params'][k]==reference['params'][k] for k in
                               ('draw','trace','trainScript','accepted','menu','inputCondition'))
                    rows = lines(trace)
                    assert all(r['bad']==r['uniform' if arm=='random' else 'hard'] for r in rows)
                    common = [[r[k] for k in ('parent','id','step','slot','op','good','available','uniform')] for r in rows]
                    assert common==draws.setdefault(seed,common)
                print(mode,allocation,seed,'verified')


if __name__ == '__main__':
    if '--archive' in sys.argv:
        archive()
    check_schedules(*check_source())
    check_weights()
