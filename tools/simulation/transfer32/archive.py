"""Verify fixed label pools and archive recipes for the two parent fits."""
from pathlib import Path
from hashlib import sha256
import json
import sys

here=Path(__file__).resolve().parent
root=here.parents[2]
work=root/'runs/transfer32'
ledger=root/'tests/lineage/simulation/transfer32'


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def read(path):
    return json.loads(path.read_bytes())


def store(path,folder=ledger):
    target=folder/path.name
    if target.exists() or '--check' in sys.argv:
        assert digest(path)==digest(target)
    else:
        folder.mkdir(exist_ok=True,parents=True)
        with target.open('xb') as f:
            f.write(path.read_bytes())


def verify(mode,tranche):
    path=work/f'{mode}-{tranche}.parity.json'
    checks={x['name']:x for x in read(path)}
    assert len(checks)==8
    store(path)
    models=root/'models'/mode/'weights/candidates'
    for arm in ('all','linked'):
        name=f'{mode}-transfer32-{tranche}-{arm}'
        fit=read(work/(name+'.json'))
        prior=read(models/'roles32'/f'{mode}-roles32-{tranche}-{arm}-731.json')
        assert fit['log']['pairsSHA']==prior['log']['pairsSHA']
        assert fit['log']['pairs']==prior['log']['pairs']
        for key in ('arm','inputCondition','menu','context','source','projection','tranche',
                    'slots','roleData','roleTrace','roleRows','roleSlots'):
            assert fit['params'][key]==prior['params'][key]
        assert digest(here/'clean.py')==fit['params']['trainer']
        for seed in (None,731,732,733):
            key=name if seed is None else name+'-'+str(seed)
            path=work/(key+'.json')
            data=read(path)
            params=data['params']
            assert data['name']==key and data['mode']==mode
            assert params['coefficients']==fit['params']['coefficients']
            assert checks[key]['maxError']<1e-8 and checks[key]['probes']==len(fit['parity'])>0
            assert checks[key]['sha256']==data['sha256']==digest(work/(key+'.zip'))==digest(work/'rebuild'/(key+'.zip'))
            assert digest(path)==digest(work/'rebuild'/(key+'.json'))
            if seed is None:
                assert params['source']==params['backbone']
                store(path,models/'transfer32')
            else:
                assert params['backbone']==digest(root/'runs/web31'/f'{mode}-web31-input1-backward-{seed}.zip')
                assert params['seed']==seed and params['recipe']==digest(work/(name+'.json'))
                store(path)
        report=fit['log']
        print(name,'before',report['before'],'after',report['after'],'pairs',report['pairs'])


for mode in ('toolVSS','wireVSS'):
    for tranche in ('expanded','base'):
        if tranche=='base' and '--expanded' in sys.argv:continue
        verify(mode,tranche)
