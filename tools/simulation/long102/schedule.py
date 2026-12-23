"""Create one immutable pairs96-matched schedule with verified input4 replacements."""
from argparse import ArgumentParser
from collections import Counter
from copy import deepcopy
import gzip
from importlib.util import module_from_spec, spec_from_file_location
import json
import sys

import numpy as np

from common import (HERE, ROOT, RUNS, LOG, check, checksum, compact, digest, frozen, read, rows,
                    write_json, write_rows)
from collect import STAGE, CONTROL, MATCHED, control
from pack import boundaries, pins

FOLDER=LOG/STAGE
INVENTORY='a7d1ad9e0501a962ff2bbfca78abc197f49da51e8841168f15eb3a68570af48d'
PATTERNS='0d5384ca02ac62b0690726801abe710f167595143cade0632bef8b6da9a103e6'
module=spec_from_file_location('long102_recipe',HERE.parent/'contrasts74/schedule.py')
recipe=module_from_spec(module)
module.loader.exec_module(recipe)


def freeze(path,obj,check_only):
    if check_only:
        assert path.exists(),path
    return write_json(path,obj)


def verify_tensors(old,folder,entry,indices,report):
    # No row may appear twice or be moved. STOPs, all operations and all
    # previous masks are identical. Only the submitted input4 examples can move
    # argument and prefix addresses within their own row.
    target=folder/'replacement'
    with np.load(old/'input4.npz',allow_pickle=False) as control_data, \
         np.load(folder/'input4.npz',allow_pickle=False) as updated, \
         np.load(target/'input4.npz',allow_pickle=False) as patch:
        get=lambda d:{k:d[k] for k in ('gold','memory','lens','dev','wire')}
        a,b,c=map(get,(control_data,updated,patch))
        assert ('mask' in control_data)==('mask' in updated)
        if 'mask' in control_data:
            assert np.array_equal(control_data['mask'],updated['mask'])
        assert not a['dev'].any() and not b['dev'].any() and not c['dev'].any()
        assert len(a['lens'])==len(b['lens'])==entry['rows']
        assert np.array_equal(a['gold'][:,[0,2]],b['gold'][:,[0,2]])
        controls,_=boundaries(a)
        after,_=boundaries(b)
        fresh,_=boundaries(c)
        assert np.array_equal(controls,after) and len(fresh)==len(indices)+1
        mapping={n:i for i,n in enumerate(indices)}
        assert len(mapping)==len(indices)
        for i,(left,right) in enumerate(zip(after[:-1],after[1:],strict=True)):
            expected=a
            j=i
            first,last=left,right
            if i in mapping:
                expected=c
                j=mapping[i]
                first,last=fresh[j:j+2]
                rec=report[i]
                assert rec['accepted'] and rec['targetHash']==digest(c['gold'][first:last,1:].tolist())
            assert np.array_equal(b['gold'][left:right,1:],expected['gold'][first:last,1:])
            assert all(b[k][i]==expected[k][j] for k in ('memory','lens'))


def checked_pack(key,folder,matched,spec,collection,ledger):
    prior=matched['sources'][key]
    proof=read(folder/'proof.json')
    assert proof['original']==key and proof['sourceTrace']==prior['trace']
    assert proof['control']==MATCHED and proof['selection']==collection and proof['implementation']==pins()
    new=folder.relative_to(RUNS).as_posix()
    entry=proof['entry']
    assert proof['key']==new and entry['original']==key and entry['rows']==prior['rows']
    assert entry['replaced']==spec['rows']==proof['operations']['STOP']
    assert all(entry.get(k)==prior.get(k) for k in ('weights','weightFile'))
    old=RUNS/key
    check(old/'input4.npz',proof['sourceArchive'])
    check(old/'input4.jsonl',prior['trace'])
    meta=read(folder/'input4.json',entry['metadata'])
    check(folder/'input4.npz',entry['packed'])
    check(folder/'input4.jsonl',entry['trace'])
    check(folder/'replacement/input4.npz',proof['encoderArchive'])
    check(folder/'replacement/input4.jsonl',proof['encoderTrace'])
    check(folder/'replacement/input4.json',proof['encoderHeader'])
    assert meta['trace']==entry['trace'] and meta['menu']==read(old/'input4.json')['menu']
    assert sorted(ledger)==spec['indices']
    verify_tensors(old,folder,entry,spec['indices'],ledger)
    before=(old/'input4.jsonl').read_bytes().splitlines(keepends=True)
    current=(folder/'input4.jsonl').read_bytes().splitlines(keepends=True)
    assert len(before)==len(current)==prior['rows']
    for i,(left,right) in enumerate(zip(before,current,strict=True)):
        if i not in ledger:
            assert left==right
        else:
            old_trace,new_trace=json.loads(left),json.loads(right)
            row=ledger[i]
            assert new_trace['id']==row['id'] and new_trace['parent']==row['parent']
            assert new_trace['labels']==old_trace['labels']==row['previous']['labels']
            assert new_trace['context']==row['context'] and new_trace['after']==row['after']
            assert new_trace['before']==row['before']
    if 'weightFile' in prior:
        weights=np.fromfile(check(LOG/prior['weightFile'],prior['weights']),dtype='<f4')
        assert len(weights)==prior['rows']
        assert all(float(weights[j])==float(r['previous']['weight']) for j,r in ledger.items())
    else:
        assert 'weights' not in prior and all(r['previous']['weight']==1 for r in ledger.values())
    return new,entry


def check_coverage(mapping,base,real):
    sys.path.insert(0,str(HERE.parent/'product38'))
    from exposures import packed,signature
    extra={}
    def typed(parts):
        return [(signature(t),active,signature(parts[i-1][0],t) if i else None)
                for i,(t,active) in enumerate(parts)]
    n=0
    for old,new in mapping.items():
        before=packed(old,old+'/input4',extra)
        after=packed(new,new+'/input4',extra)
        for i,(left,right) in enumerate(zip(before,after,strict=True)):
            assert typed(left)==typed(right),('Typed roles changed',old,i)
            n+=1
        assert extra[old]==base['sources'][old]
        assert extra[new]['trace']==real[new]['trace'] and extra[new]['rows']==real[new]['rows']
    print('Typed identities and adjacencies matched in',n,'rows',flush=True)
    return {mapping.get(k,k):extra[mapping[k]] if k in mapping else v for k,v in base['sources'].items()}


def main():
    cli=ArgumentParser()
    cli.add_argument('collection')
    cli.add_argument('--packs',default='packs')
    cli.add_argument('--check',action='store_true')
    args=cli.parse_args()
    work=(ROOT/args.collection).resolve()
    dest=(work/args.packs).resolve()
    assert work.is_relative_to(RUNS/STAGE) and dest.is_relative_to(work)
    lock=read(work/'collection.json')
    checksum_collection=checksum(work/'collection.json')
    assert lock['control']==MATCHED and lock['stage']==STAGE and not lock['policyInference']
    assert lock['script']==checksum(HERE/'collect.py')
    matched=control()
    assert lock['reader']==matched['reader'] and lock['menu']==matched['menu']
    check(work.parent/'distribution.json',lock['index'])
    check(work.parent/'flat.json',lock['flat'])
    for name,token in lock['evidence'].items():
        check(work.parent/lock['replay']/name,token)
    register={}
    for record in rows(work/'ledger.jsonl.gz',lock['ledger']):
        if record['status']=='verified':
            key=record['source']
            position=record['index']
            assert position not in register.setdefault(key,{})
            register[key][position]=record
    assert set(register)==set(lock['shards'])
    out=deepcopy(matched)
    out.update(stage=STAGE,control=MATCHED,sources={},refreshed={})
    mapping={}
    proofs={}
    for key,prior in matched['sources'].items():
        if key not in register:
            out['sources'][key]=prior
            continue
        spec=lock['shards'][key]
        path=dest/spec['stem']
        new,replacement=checked_pack(key,path,matched,spec,checksum_collection,register[key])
        assert new not in matched['sources'] and new not in out['sources']
        mapping[key]=new
        out['sources'][new]=replacement
        proofs[new]=checksum(path/'proof.json')
        out['refreshed'][new]=dict(original=key,rows=prior['rows'],trace=replacement['trace'],
                                   replacements=replacement['replaced'],proof=proofs[new])
    assert list(out['sources'])==[mapping.get(k,k) for k in matched['sources']]
    assert sum(v['replacements'] for v in out['refreshed'].values())==lock['summary']['all']['accepted']
    assert out['operations']==matched['operations'] and out['rows']==matched['rows']
    base=read(CONTROL/'inventory.json',INVENTORY)
    assert base['schedule']==MATCHED and base['menu']==out['menu']
    sources=check_coverage(mapping,base,out['sources'])
    opaque=set(base['sources'])-set(matched['sources'])
    assert set(sources)==set(out['sources'])|opaque
    assert all(sources[k]==base['sources'][k] for k in opaque)
    raw=check(CONTROL/'patterns.tsv.gz',PATTERNS).read_bytes()
    path=FOLDER/'patterns.tsv.gz'
    if args.check:
        assert path.exists() and (FOLDER/'schedule.json').exists()
    frozen(path,raw)
    collection=dict(stage=STAGE,control=MATCHED,reader=out['reader'],menu=out['menu'],rows=out['rows'],
                    writer='original authors',collection=checksum_collection,ledger=lock['ledger'],
                    source=work.relative_to(RUNS).as_posix(),status=lock['statuses'],summary=lock['summary'],
                    projection=lock['projection'],selection=out['refreshed'],proofs=proofs,mapping=mapping,
                    implementation={**pins(),'tools/simulation/long102/schedule.py':checksum(HERE/'schedule.py')})
    token=freeze(FOLDER/'packs.json',collection,args.check)
    out['history']=dict(controlRows=matched['rows'],selection=token,replaced=lock['summary']['all']['accepted'],
                        unit='One verified current-source input4 replay in the original source position.',
                        held='Full original row retained on any replay failure or missing context.',
                        scope='Same label sequence, parent, order, masks, weights and typed identities.')
    recipe.verify(out)
    result=dict(base,sources=sources,schedule=checksum(FOLDER/'schedule.json'))
    freeze(FOLDER/'inventory.json',result,args.check)
    print(STAGE,compact(out['history']),result['schedule'],flush=True)


if __name__=='__main__':
    main()
