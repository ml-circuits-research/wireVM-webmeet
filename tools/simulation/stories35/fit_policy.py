"""Continue input4 with supervised stories or a matched rehearsal of their own parents."""
from pathlib import Path
import importlib.util,sys
import numpy as np
import torch
here=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('policy',here.parent/'web31/continue.py')
fit=importlib.util.module_from_spec(spec)
spec.loader.exec_module(fit)
work=fit.ROOT/'runs/stories35'
fit.out=work
ledger=fit.ROOT/'tests/lineage/simulation/coverage'
read=fit.read
sha=fit.digest

def run(mode,seed):
    assert mode in ('toolVSS','wireVSS') and seed in (731,732,733)
    torch.set_num_threads(2)
    ctx='copied' if mode=='wireVSS' else 'sum'
    source=fit.ROOT/f'models/{mode}/weights/candidates/exchanges-v1/{mode}-input4-{ctx}.zip'
    assert sha(source)==read(source.with_suffix('.json'))['sha256']
    info,state=fit.unpack(source)
    control=read(ledger/'rehearsal.json')
    gate=read(work/'coverage.json')
    assert gate==read(ledger/'scene.json') and gate['pass'] and not gate['missing']
    assert control['controlOnly'] and control['allocation']==sha(work/'rehearsal.json')
    assert set(control['missing'])==set(read(ledger/'original.json')['missing'])
    assert sha(work/'scene.jsonl')==gate['accepted']==control['accepted']
    new,meta,_=fit.data(work/'scene/input4',info)
    assert meta['accepted']==gate['accepted'] and meta['trace']==gate['trace']==control['trace']
    assert meta['rows']==gate['turns']==control['turns']==len(new.actions)
    old=np.array(read(work/'rehearsal.json'),dtype=np.int64)
    assert np.array_equal(old[old],old)
    assert all(1<int(x)<=10 for x in new.actions)
    assert int(sum(new.actions[old]))==control['decisions']
    assert int(sum(new.actions))==gate['decisions']
    rng=np.random.default_rng(seed)
    plan=[]
    for _ in range(3):
        ids=rng.permutation(len(old))
        plan.append([(False,ids[j:j+12],old[ids[j:j+12]]) for j in range(0,len(ids),12)])
    shared=dict(source=sha(source),menu=info['dataset'],accepted=gate['accepted'],trace=gate['trace'],
                gate=sha(ledger/'scene.json'),control=sha(ledger/'rehearsal.json'),
                schedule=fit.sha([[a.tolist() for _,a,b in epoch] for epoch in plan]),steps=len(plan[0]))
    for arm,coverage in [('backward',gate),('replay',control)]:
        path=work/f'{mode}-stories35-input4-{arm}-{seed}.json'
        if path.exists():
            assert sha(path.with_suffix('.zip'))==read(path)['sha256']
            assert read(path)['params']['gate']==shared['gate']
            continue
        totals=fit.train(info,state,mode,meta['menu'],seed,'input4',arm,plan,new,new,shared,False,'stories35')
        assert totals==[coverage['decisions']]*3
if __name__=='__main__':run(sys.argv[1],int(sys.argv[2]))
