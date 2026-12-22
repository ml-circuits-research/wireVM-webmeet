"""Verify complete sibling groups, archived prefix and matching deterministic fits."""
import sys
from pool import work,root,here,batch,labels,read,rows,digest,original,join_digest

ledger=root/'tests/lineage/simulation/balancedPointer34'


def store(file,folder=ledger):
    dest=folder/file.name
    if dest.exists() or '--check' in sys.argv:
        assert digest(file)==digest(dest)
    else:
        folder.mkdir(exist_ok=True,parents=True)
        with dest.open('xb') as f:
            f.write(file.read_bytes())


def verify_pool():
    cfg=read(work/'pool.json')
    assert cfg['goals']==digest(batch/'goals.jsonl')
    assert cfg['verification']==digest(batch/'verification.jsonl')
    assert cfg['groups']==digest(work/'groups.jsonl')
    assert cfg['supplement']==digest(batch/'accepted.jsonl')
    assert cfg['overlap']==digest(work/'overlap.json')
    groups=rows(work/'groups.jsonl')
    train={t['id'] for t in rows(work/'input1.jsonl')}
    slots=rows(work/'supplement.slots.jsonl')
    assert {q['id'] for q in slots}<=train
    assert all((m['id'] in train)==(g['accepted'] and not g['screened']) for g in groups for m in g['members'])
    assert len(train)+1874==cfg['roleRows']
    assert len(slots)+2896==cfg['roleSlots']
    assert sum(len(q['peers']) for q in slots)+19260==cfg['comparisons']
    assert cfg['slots']==join_digest(labels,work/'supplement.slots.jsonl')
    assert cfg['roleTrace']==join_digest(original/'input1.jsonl',work/'input1.jsonl')
    target=work/'screened.jsonl' if (work/'screened.jsonl').exists() else batch/'accepted.jsonl'
    assert cfg['roleData']==join_digest(original/'train.jsonl',target)
    for name in ('pool.json','overlap.json','direct-overlap.json','groups.jsonl','supplement.slots.jsonl','input1.json','input1.jsonl'):
        store(work/name)
    return cfg


def verify():
    cfg=verify_pool()
    schedule=None
    for mode in ('toolVSS','wireVSS'):
        key=mode+'-balancedPointer34-linked'
        path=work/(key+'.json')
        record=read(path)
        prior=root/'models'/mode/'weights/candidates/transfer32'/f'{mode}-transfer32-expanded-linked.json'
        params=record['params']
        params0=read(prior)['params']
        assert params['prefix']==digest(prior) and params['pool']==digest(work/'pool.json')
        assert params['trainer']==digest(here/'fit_balanced.py')
        for k in ('source','arm','inputCondition','menu','context','backbone','projection','seed'):
            assert params[k]==params0[k]
        for k in ('slots','roleData','roleTrace','roleRows','roleSlots','groups','supplement'):
            assert params[k]==cfg[k]
        assert params['tranche']=='balanced' and params['corpus']=='balancedPointer34'
        assert record['log']['pairs']==cfg['comparisons']
        if schedule is None:schedule=record['log']['pairsSHA']
        assert record['log']['pairsSHA']==schedule
        table=work/(key+'.parity.json')
        checks=work/(key+'.cross.json')
        [p]=read(table)
        assert p['name']==record['name']==key and p['sha256']==record['sha256']==digest(path.with_suffix('.zip'))
        assert p['maxError']<1e-8 and p['probes']==len(record['parity'])==len(read(checks))
        store(table)
        store(checks)
        store(path,root/'models'/mode/'weights/candidates/balancedPointer34')
        print(key,p['sha256'],p['probes'],p['maxError'])


if __name__=='__main__':
    verify()
