"""Archive compact tensors, verify source control copies and recount the schedules."""
from base64 import b64decode
from hashlib import sha256
import gzip
import json
import sys

from exposure import check,direction_table,paired_arrows
from pool import work,root,here,scene,ledger,phase,original,read,rows,digest,schedules,summary


def save(path,folder):
    destination=folder/path.name
    if destination.is_file() or '--check' in sys.argv:
        assert digest(destination)==digest(path)
    else:
        folder.mkdir(exist_ok=True,parents=True)
        with destination.open('xb') as f:f.write(path.read_bytes())


def archive_pool():
    folder=ledger/'original' if phase=='original' else ledger
    pool=read(work/'pool.json')
    meta=read(scene/'input4.json')
    menu=meta['menu']
    assert pool['phase']==phase and pool['inputDigest']==digest(scene/'input4.json')
    assert pool['roleData']==meta['accepted']==digest(root.parent/pool['source'])
    assert pool['roleTrace']==meta['trace']==digest(scene/'input4.jsonl')
    slots=rows(work/'slots.jsonl')
    arms=read(work/'schedules.json')
    coverage=read(work/'coverage.json')
    assert arms==schedules(slots)
    counts=summary(slots,arms,menu['ops'])
    assert counts==pool['counts'] and pool['parents']==meta['parents']
    assert pool['roleSlots']==counts['full']['slots'] and pool['comparisons']==counts['full']['alternatives']
    assert coverage['pool']==digest(work/'pool.json') and coverage['code']==digest(here/'exposure.py')
    assert coverage['accepted']==pool['roleData']
    tables=gzip.decompress((work/'coverage-tables.json.gz').read_bytes())
    assert sha256(tables).hexdigest()==coverage['tablesSHA256']
    counters=json.loads(tables)
    missing=[]
    for arm,order in arms.items():
        selected=[slots[i] for i in order]
        result=coverage['arms'][arm]
        assert sum(r['total'] for r in counters[arm]['operations'])==len(selected)==result['slots']
        assert result['alternatives']==sum(len(c['peers']) for c in selected)
        assert paired_arrows(selected,menu)==result['pairedArrows']
        for name in ('strata','byPosition'):
            directions,holes=direction_table(selected,arm,menu,name=='byPosition')
            assert directions==result[name]
            missing.extend(dict(arm=arm,**r) for r in holes)
    assert missing==coverage['missing']
    assert coverage['pass']==(not missing and counts['matched']>0)
    for name in ['classes.json','slots.jsonl','schedules.json','situations.jsonl','pool.json','coverage.json','coverage-tables.json.gz']:
        save(work/name,folder)
    diagnostic=work/'ambiguity.json'
    assert read(diagnostic)['slots']==pool['slots']
    save(diagnostic,folder)
    print(phase,pool['roleRows'],pool['roleSlots'],pool['comparisons'],coverage['pass'])
    return pool,slots,arms


def archive_models(pool,slots,arms):
    gates=check()
    for arm,order in arms.items():
        address_order=sha256()
        for i in order:
            c=slots[i]
            for bad in c['peers']:
                key=[c[k] for k in ('t','step','op','slot','good')]+[bad]
                address_order.update(json.dumps(key).encode())
        for mode in ('toolVSS','wireVSS'):
            name=mode+'-storyPointer35-'+arm
            path=work/(name+'.json')
            data=read(path)
            params=data['params']
            assert data['log']['pairsSHA']==address_order.hexdigest()
            assert data['log']['pairs']==pool['comparisons']
            assert params['trainer']==digest(here/'train_stories.py') and params['pool']==digest(work/'pool.json')
            assert params['source']==params['backbone']==digest(original(mode))
            assert len(b64decode(data['binding']['float32le'],validate=True))==4*len(data['binding']['coordinates'])
            assert params['coefficients']==sha256(json.dumps(data['binding'],separators=(',',':')).encode()).hexdigest()
            assert params['arm']=='frozen' and params['inputCondition']=='input4' and params['projection']=='linked'
            assert params['treatment']==arm and params['tranche']=='stories' and params['corpus']=='storyPointer35'
            assert all(params[k]==v for k,v in gates.items())
            assert all(params[k]==pool[k] for k in ('roleData','roleTrace','roleRows','roleSlots','slots','schedules'))
            checks=work/(name+'.cross.json')
            status=work/(name+'.parity.json')
            [p]=read(status)
            assert 0<=p['maxError']<1e-8 and p['probes']==len(data['parity'])==len(read(checks))
            assert p['name']==data['name']==name and p['sha256']==data['sha256']==digest(path.with_suffix('.zip'))
            bounds=work/(mode+'.bounds.json')
            assert read(bounds)['ambiguity']==digest(work/'ambiguity.json')
            save(bounds,ledger)
            save(path,root/'models'/mode/'weights/candidates/storyPointer35')
            save(checks,ledger)
            save(status,ledger)
            print(name,p['probes'],p['maxError'],p['sha256'])


if __name__=='__main__':
    args=archive_pool()
    if phase=='scene' and '--pool' not in sys.argv:
        archive_models(*args)
