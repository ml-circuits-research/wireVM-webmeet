"""Verify and archive finished training evidence without rerunning any model."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import json
import sys

here = Path(__file__).resolve().parent
root = here.parents[2]
out = root/'runs/fit31'
ledger = root/'tests/lineage/simulation/fit31'
batch = root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31'


def read(file):
    return json.loads(file.read_bytes())


def lines(file):
    return list(map(json.loads,file.read_bytes().splitlines()))


def sha(file):
    return sha256(file.read_bytes()).hexdigest()


def archive(file,destination=ledger):
    path = destination/file.name
    if path.exists() or '--check' in sys.argv:
        assert sha(path)==sha(file),path
    else:
        destination.mkdir(exist_ok=True,parents=True)
        with path.open('xb') as f:
            f.write(file.read_bytes())


def check_inputs():
    lock=read(out/'overlap.json')
    assert lock['accepted']==sha(batch/'accepted.jsonl')
    source=[r for r in lines(batch/'accepted.jsonl') if r['parent'] not in lock['excludeParents']]
    ids=[r['id'] for r in source]
    assert len(ids)==len(set(ids))
    archive(out/'overlap.json')
    parents=Counter(q['parent'] for q in source if q['history'])
    print('Retained training parents',len(set(q['parent'] for q in source)),
          'history pairs',sum(n==2 for n in parents.values()))
    reference=None
    for i in (1,5,4):
        prefix=out/('input'+str(i))
        meta=read(prefix.with_suffix('.json'))
        data=lines(prefix.with_suffix('.jsonl'))
        assert meta['trace']==sha(prefix.with_suffix('.jsonl'))
        assert meta['input']=='input'+str(i)
        assert meta['accepted']==lock['accepted'] and meta['overlap']==sha(out/'overlap.json')
        assert meta['rows']==len(ids) and ids==[r['id'] for r in data]
        assert meta['encoder']==sha(here/'encode.mjs')
        # Pointer locations may move when history grows. IDs, alternatives and effects cannot.
        stable=[(r['id'],r['parent'],r['writer'],r['turns'],r['input'],r['before'],r['after'],
                 r['labels'],r['operation'],r['prefix'],r['excluded'],
                 [(c['slot'],c['id'],[(v['id'],v['after']) for v in c['others']]) for c in r['candidates']])
                for r in data]
        if reference is None:
            reference=stable
        assert stable==reference
        archive(prefix.with_suffix('.json'))
        archive(prefix.with_suffix('.jsonl'))
        print('input'+str(i),meta['rows'],meta['rowsWithContrasts'],meta['arguments'],meta['competitors'])


def check_fits():
    draws={}
    for mode,context in [('toolVSS','sum'),('wireVSS','copied')]:
        models=root/'models'/mode/'weights/candidates'
        for i in (1,5,4):
            key=mode+'-input'+str(i)
            file=out/(key+'.parity.json')
            checks={r['key']:r for r in read(file)}
            assert len(checks)==6
            archive(file)
            meta=read(out/('input'+str(i)+'.json'))
            parent=sha(models/'exchanges-v1'/(key+'-'+context+'.zip'))
            for seed in (731,732,733):
                previous=None
                for arm in ('random','contrast'):
                    name=key+'-'+arm+'-'+str(seed)
                    check=checks[name]
                    info=read(out/(name+'.json'))
                    params=info['params']
                    assert check['maxError']<1e-8 and check['checked']>0
                    assert check['source']==params['source']==parent
                    assert params['seed']==seed and params['projection']==arm
                    assert params['trainScript']==sha(here/'fit_projection.py')
                    assert params['draw']==draws.setdefault(seed,params['draw'])
                    assert params['accepted']==meta['accepted'] and params['trace']==meta['trace']
                    assert params['pairs']==sha(out/(name+'.jsonl'))
                    assert info['sha256']==sha(out/(name+'.zip'))==sha(out/'rebuild'/(name+'.zip'))==check['weights']
                    rows=lines(out/(name+'.jsonl'))
                    assert all(r['bad']==r['uniform' if arm=='random' else 'hard'] for r in rows)
                    common=[{k:v for k,v in r.items() if k not in ('bad','margin')} for r in rows]
                    if previous is not None:
                        assert previous==common
                    previous=common
                    archive(out/(name+'.json'),models/'fit31')
                    archive(out/(name+'.jsonl'))
            print('Archived',key)


if __name__=='__main__':
    check_inputs()
    if '--inputs' not in sys.argv:
        check_fits()
