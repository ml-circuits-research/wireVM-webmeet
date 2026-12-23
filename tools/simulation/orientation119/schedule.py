"""Publish the matched source-first training schedule and verify the coverage receipt."""
from argparse import ArgumentParser
from collections import Counter
from copy import deepcopy
import gzip
import json
from pathlib import Path

import numpy as np

from build import groups, selection, reference, signed, verify_input
from audit import digest, here, home, lineage, pins, read, root, runs, save
from contrasts74.schedule import dump, verify

name='orientation119'
out=lineage/name
control=pins['repair112']


def inspect(folder,key):
    entry,choices=selection(key)
    source,header,allocation,_=verify_input(key,entry)
    proof=read(folder/'proof.json')
    assert proof['source']==key and proof['control']==control and proof['audit']==signed
    assert proof['entry']==entry and proof['compared']==entry['rows']
    assert proof['trainingOnly'] and not proof['policyInference'] and not proof['freshReadings']
    assert proof['key']==folder.relative_to(runs).as_posix()
    item=proof['replacement']
    changed=proof['indices']
    assert item['original']==key and item['replaced']==len(changed)==len(choices)
    assert [r['row'] for r in changed]==list(choices)
    assert all(item.get(k)==entry.get(k) for k in ('writer','zone','weights','weightFile','rows'))
    for kind,ext in [('trace','jsonl'),('metadata','json'),('packed','npz')]:
        assert digest(folder/('input4.'+ext))==item[kind]
    updated=read(folder/'input4.json')
    assert updated['menu']==header['menu'] and updated['trace']==item['trace']
    patch=runs/proof['patch']
    assert all(digest(patch/k)==v for k,v in proof['files'].items())
    lock=read(patch/'encoded/overlap.json')
    assert all(lock[k]==v for k,v in allocation.items() if k not in ('accepted','rows'))
    assert lock['accepted']==updated['patch']==digest(patch/'scene.jsonl')
    assert lock['rows']==len(changed) and lock['orientation119']['source']==key
    assert lock['orientation119']['proof']==digest(patch/'replay.jsonl')
    assert lock['orientation119']['original']==entry['accepted']
    mapping={r['row']:r for r in changed}
    with (source/'input4.jsonl').open('rb') as old,(folder/'input4.jsonl').open('rb') as new:
        for i,(a,b) in enumerate(zip(old,new,strict=True)):
            if i not in mapping:
                assert a==b
            else:
                x,y=json.loads(a),json.loads(b)
                r=mapping[i]
                assert r['id']==choices[i]['id']==x['id'] and r['parent']==x['parent']
                assert r['parent'] not in allocation['excludeParents']
                assert r['old']==x['labels'] and r['new']!=r['old']
                assert y==dict(x,labels=r['new'])
        assert i+1==entry['rows']
    with np.load(source/'input4.npz',allow_pickle=False) as a,np.load(folder/'input4.npz',allow_pickle=False) as b:
        assert set(a.files)==set(b.files)
        assert all(np.array_equal(a[k],b[k]) for k in ('lens','memory','dev','mask') if k in a)
        assert not a['dev'].any()
        y=a['gold'].copy()
        for i,record in choices.items():
            steps=np.flatnonzero(y[:,0]==i)
            assert len(steps)==4
            assert y[steps[:2],3].tolist()==record['findQueries']
            assert y[steps[2],3:5].tolist()==record['ends']
            y[steps[:2],3]=record['fromToQueries']
        assert np.array_equal(y,b['gold'])
    return proof


def compose(tag,check):
    assert tag.isalnum() and digest(reference)==control
    baseline=read(reference)
    spec=deepcopy(baseline)
    assert baseline['stage']=='repair112' and baseline['rows']==233128
    assert digest(lineage/'repair112/packs.json')==baseline['history']['selection']
    assert len(baseline['refreshed'])==18 and list(baseline['sources'])[-5:]==groups
    mapping={}
    proofs={}
    indices=[]
    methods=None
    for key in groups:
        folder=home/tag/'packs'/Path(key).name
        proof=inspect(folder,key)
        if methods is None:
            methods=proof['methods']
        assert methods==proof['methods']
        current=mapping[key]=proof['key']
        proofs[current]=digest(folder/'proof.json')
        spec['sources'][current]=proof['replacement']
        del spec['sources'][key]
        indices.extend(dict(source=key,**r) for r in proof['indices'])
    assert list(spec['sources'])==[mapping.get(k,k) for k in baseline['sources']]
    assert len(indices)==740==len({r['id'] for r in indices})
    assert Counter(r['pairedCell'] for r in indices)==Counter({'V1':446,None:294})
    ledger=gzip.compress(b''.join((json.dumps(x,separators=(',',':'))+'\n').encode() for x in indices),mtime=0)
    if check:
        assert all((out/k).is_file() for k in ('changes.jsonl.gz','packs.json','schedule.json','inventory.json'))
    manifest=dict(stage=name,tag=tag,control=control,reference='repair112',parent=baseline['parent'],
                  orientation='source first',selection=signed,changed=len(indices),mapped=mapping,proofs=proofs,
                  changes=save(out/'changes.jsonl.gz',ledger),methods=methods,schedule=digest(Path(__file__)),
                  trainingOnly=True,policyInference=False,freshReadings=False,alignment=baseline['history'],
                  epochs=baseline['history']['epochs'])
    dump(out/'packs.json',manifest)
    spec.update(stage=name,control=control)
    spec['history']=dict(baseline['history'],reference='repair112',selection=digest(out/'packs.json'),
                         unit='One verified pair of adjacent lookups per changed arrow.',
                         scope='Same schedule and board. Only two query addresses and their recorded outcomes move.')
    spec['orientation']=dict(affected=len(indices),source='rectangle108',canonical=['from','to'],
                             original=baseline['history']['selection'],proof=manifest['changes'])
    if check:
        assert read(out/'schedule.json')==spec
        assert list(read(out/'schedule.json')['sources'])==list(spec['sources'])
        # Verify only the precomputed aggregate. No prompts enter this code.
        stats=read(out/'inventory.json')
        assert stats['schedule']==digest(out/'schedule.json') and stats['menu']==spec['menu']
        for key,entry in spec['sources'].items():
            assert all(stats['sources'][key][k]==entry[k] for k in ('rows','trace'))
        assert gzip.decompress((out/'patterns.tsv.gz').read_bytes())==gzip.decompress(
            (lineage/'repair112/patterns.tsv.gz').read_bytes())
        print('All typed frequencies unchanged',stats['total'],stats['seen'],stats['empty'])
    else:
        verify(spec)
    print(name,tag,'same row order, masks and weights, changed rows',len(indices),digest(out/'schedule.json'))


if __name__=='__main__':
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('tag')
    cli.add_argument('--check',action='store_true')
    opts=cli.parse_args()
    compose(opts.tag,opts.check)
