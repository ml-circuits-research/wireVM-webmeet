"""Verify paired training traces and archive the compact tensor recipes."""
from pathlib import Path
from collections import Counter
import json
import sys
from hashlib import sha256

here=Path(__file__).resolve().parent
root=here.parents[2]
work=root/'runs/roles32'
ledger=root/'tests/lineage/simulation/roles32'
dataset=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31'


def read(path):
    return json.loads(path.read_bytes())


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def copy(path,dest=ledger):
    file=dest/path.name
    if file.exists() or '--check' in sys.argv:
        assert digest(file)==digest(path),file
    else:
        dest.mkdir(parents=True,exist_ok=True)
        with file.open('xb') as f:
            f.write(path.read_bytes())


def archive(tranche):
    assert tranche in ('base','expanded')
    folder=root/'runs/fit31' if tranche=='base' else work/'expanded'
    meta=read(folder/'input1.json')
    screen=read(folder/'overlap.json')
    assert digest(folder/'input1.jsonl')==meta['trace']
    assert screen['accepted']==meta['accepted'] and not screen['matches']
    if tranche=='base':
        assert digest(dataset/'accepted.jsonl')==screen['accepted']
    else:
        sources=read(folder/'sources.json')
        assert digest(folder/'train.jsonl')==sources['accepted']==screen['accepted']
        assert all(digest(dataset/r['path'])==r['sha256'] for r in sources['inputs'])
        for name in ('sources.json','overlap.json','input1.json','input1.jsonl'):
            copy(folder/name,ledger/'expanded')
    schedule=None
    trace=None
    for mode in ('toolVSS','wireVSS'):
        saved=root/'models'/mode/'weights/candidates/roles32'
        for seed in (731,732,733):
            key=f'{mode}-{tranche}-{seed}'
            file=work/(key+'.slots.jsonl')
            if trace is None:
                trace=digest(file)
                records=list(map(json.loads,file.read_bytes().splitlines()))
                print(tranche,len(records),'slots across',len({r['id'] for r in records}),'commands')
                print(Counter(meta['menu']['ops'][r['op']] for r in records))
                assert all(r['good'] not in r['peers'] and r['peers'] for r in records)
                copy(file,ledger/tranche)
            assert digest(file)==trace
            parity=work/(key+'.parity.json')
            checks={r['name']:r for r in read(parity)}
            assert len(checks)==3
            copy(parity)
            src=root/'runs/web31'/f'{mode}-web31-input1-backward-{seed}.zip'
            for arm in ('all','order','linked'):
                name=f'{mode}-roles32-{tranche}-{arm}-{seed}'
                path=work/(name+'.json')
                data=read(path)
                params=data['params']
                assert data['mode']==mode and data['name']==name
                assert params['seed']==seed and params['continued']==digest(src)
                assert params['tranche']==tranche and params['projection']==arm
                assert params['roleData']==meta['accepted'] and params['roleTrace']==meta['trace']
                assert params['slots']==trace and params['trainer']==digest(here/'fit_roles.py')
                assert params['roleSlots']==len(records) and params['roleRows']==meta['rows']
                assert data['log']['pairs']==sum(len(r['peers']) for r in records)
                if schedule is None:schedule=data['log']['pairsSHA']
                assert data['log']['pairsSHA']==schedule
                check=checks[name]
                assert check['maxError']<1e-8 and check['probes']==len(data['parity'])>0
                assert check['sha256']==data['sha256']==digest(work/(name+'.zip'))==digest(work/'rebuild'/(name+'.zip'))
                if arm=='linked':
                    probes=work/(name+'.cross.json')
                    assert len(read(probes))==check['probes']
                    copy(probes)
                copy(path,saved)


if __name__=='__main__':
    for tranche in ('base','expanded'):
        if tranche=='expanded' and '--base' in sys.argv:continue
        archive(tranche)
