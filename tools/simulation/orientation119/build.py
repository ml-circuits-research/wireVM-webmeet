"""Replay and re-encode just the proven destination-first rectangle108 rows."""
from argparse import ArgumentParser
from collections import Counter
from copy import deepcopy
import gzip
import json
import os
from pathlib import Path
import subprocess
import sys

import numpy as np

from audit import (arrow, code, destination, digest, encode, find, here, home, inventory,
                   hash_prefix, lineage, lock, pins, read, root, runs, save, token)
# long102's immutable offline splicer uses local common and collect imports.
sys.path.insert(0, str(here.parent/'long102'))
from pack import boundaries, encode as pack_rows, load, splice

signed = 'f86463234aead7e454f953d4af984fb90ab83402f925df45b976f8d09db5efba'
reference = lineage/'repair112/schedule.json'
groups = [f'mass38/rectangle108-{i}' for i in range(5)]
sources = [here/'build.py',here/'swap.mjs',here.parent/'paths100/recorded.mjs',
           here.parent/'live55/world.mjs',here.parent/'fit31/prepare.py',here.parent/'fit31/encode.mjs',
           here.parent/'long102/pack.py',here.parent/'long102/common.py',here.parent/'long102/collect.py',
           here.parent/'fit.py',root/'tools/context/encode.mjs',root/'models/common/space.mjs']


def implementation():
    # Save actual host hashes too. Future feature flags may exist in the VM,
    # but they may never alter this physical input or any retained prefix.
    paths={f.relative_to(root).as_posix() for f in sources} | set(read(inventory)['methods'])
    return {name:digest(root/name) for name in sorted(paths)}


def selection(key):
    assert key in groups
    assert digest(inventory)==lock and digest(reference)==pins['repair112']
    base=read(reference)
    assert list(base['sources'])[-5:]==groups
    entry=base['sources'][key]
    audit=destination('a')
    assert digest(audit/'report.json')==signed
    report=read(audit/'report.json')
    assert report['trainingOnly'] and report['methods']==code()
    result=report['sources'][key]
    part=audit/result['file']
    assert digest(part)==result['digest']
    meta=read(part)
    assert meta['source']==key and meta['entry']==token(entry)
    assert meta['receipt']['packed']==entry['packed']
    assert digest(part.with_suffix('.jsonl.gz'))==meta['trace']
    choices={}
    with gzip.open(part.with_suffix('.jsonl.gz')) as f:
        rows=list(map(json.loads,f))
    for row in rows:
        assert row['source']==key and row['active'] and row['weight']==1 and row['strict']
        assert row['step']==2 and row['standalone'] and row['order'] in ('from','to')
        assert not any(row['fresh']) and not any(row['repeated'])
        assert row['ends'][0]!=row['ends'][1]
        if row['order']=='to':
            assert row['found']==row['ends'][::-1]
            assert row['row'] not in choices
            choices[row['row']]=row
    assert len(rows)==meta['counts']['arrows']
    assert len(choices)==meta['counts']['lookups/to']
    return entry,choices


def verify_input(key,entry):
    folder=runs/key
    header=read(folder/'input4.json')
    assert digest(folder/'input4.json')==entry['metadata']
    for k,ext in [('trace','jsonl'),('packed','npz')]:
        assert digest(folder/('input4.'+ext))==entry[k]
    assert digest(folder/'overlap.json')==entry['overlap']==header['overlap']
    assert header['input']=='input4' and header['rows']==entry['rows']
    assert header['encoder']==entry['encoder']
    previous=read(folder/'overlap.json')
    assert previous['alreadyFiltered']
    scene=runs/Path(key).name/'scene.jsonl'
    assert digest(scene)==previous['accepted']==entry['accepted']==header['accepted']
    return folder,header,previous,scene


def switched(original,receipt,choice):
    assert original['id']==receipt['id']==choice['id']
    assert original['split']=='train' and not original['history']
    assert original['expectedStart']==receipt['input']
    assert original['afterDigest']==receipt['final']
    assert receipt['exchange']==original['exchange']
    assert token([original['reply'],original['replySyntax']])==receipt['reply']
    calls=original['calls']
    assert token(calls)==receipt['old']
    assert [v['type'] for v in calls]==[find,find,arrow]
    args=calls[-1]['args']
    assert [e['object'] for e in receipt['before']]==[args['to'],args['from']]
    assert receipt['after']==receipt['before'][::-1]
    out=deepcopy(original)
    out['calls']=[calls[1],calls[0],calls[2]]
    assert token(out['calls'])==receipt['labels']
    assert [p[2] for p in out['targets'][:2]]==choice['findQueries']
    assert out['targets'][2][2:4]==choice['ends']
    a,b=out['targets'][:2]
    a[2],b[2]=b[2],a[2]
    assert out['targets']==receipt['targets']
    # Keep the original external witness attached to the original ordering.
    out['orientation119']=dict(sourceProgram=original['program'],sourceReceipt=original['receipt'],
                               sourceLabels=receipt['old'],sourceTargets=original['targets'],
                               verifiedLabels=receipt['labels'],proof=token(receipt))
    return out


def replay(folder,key,entry,choices,previous,scene):
    selected=[]
    excluded=set(previous['excludeParents'])
    with scene.open('rb') as f:
        for i,raw in enumerate(f):
            if i in choices:
                row=json.loads(raw)
                assert row['parent'] not in excluded and row['split']=='train'
                selected.append(row)
        assert i+1==entry['rows']
    assert list(choices)==sorted(choices) and len(selected)==len(choices)
    data=b''.join(encode(row)+b'\n' for row in selected)
    proofs=folder/'replay.jsonl'
    if not proofs.exists():
        proc=subprocess.run(['node',here/'swap.mjs'],cwd=root,input=data,stdout=subprocess.PIPE,check=True)
        results=list(map(json.loads,proc.stdout.splitlines()))
    else:
        results=list(map(json.loads,proofs.read_bytes().splitlines()))
    rows=[switched(a,b,c) for a,b,c in zip(selected,results,choices.values(),strict=True)]
    proof=save(proofs,b''.join(encode(t)+b'\n' for t in results))
    file=folder/'scene.jsonl'
    frozen=save(file,b''.join(encode(t)+b'\n' for t in rows))
    binding=dict(previous,rows=len(rows),accepted=frozen,orientation119=dict(
        control=pins['repair112'],source=key,orderAudit=signed,original=entry['accepted'],proof=proof))
    return file,binding,rows


def validate_arrays(old,patch,indices,rows,n):
    before,words=boundaries(old)
    after,changed=boundaries(patch)
    assert len(patch['lens'])==len(indices)==len(rows)
    assert np.array_equal(old['lens'][indices],patch['lens'])
    assert np.array_equal(old['memory'][indices],patch['memory'])
    for j,i in enumerate(indices):
        x=old['gold'][before[i]:before[i+1]]
        z=patch['gold'][after[j]:after[j+1]]
        expect=x[:,1:].copy()
        expect[0,2],expect[1,2]=int(expect[1,2]),int(expect[0,2])
        assert np.array_equal(expect,z[:,1:]) and np.array_equal(expect,rows[j]['targets'])
        assert all(0<=p<n+expect[0,0] for p in [expect[0,2],expect[1,2],*expect[2,2:4]])
    merged=splice(old,patch,indices,n)
    match=np.flatnonzero(np.any(old['gold']!=merged['gold'],axis=1))
    assert np.array_equal(match,np.array([[before[i],before[i]+1] for i in indices]).ravel())
    for k in ('dev','lens','memory','mask'):
        if k in old:
            assert np.array_equal(old[k],merged[k])
    return merged

def compare_inputs(old,patched,indices,n):
    # Compare all requests, complete inherited traces, and the original
    # arrow/STOP suffix. The middle is the field under study.
    assert np.array_equal(old['lens'],patched['lens'])
    steps,starts=boundaries(old)
    changed=set(indices)
    a,b=hash_prefix(old),hash_prefix(patched)
    assert a(np.arange(1,n+1))==b(np.arange(1,n+1))
    for i in range(len(steps)-1):
        start,end=starts[i],starts[i+1]
        original=old['wire'][start:end]
        new=patched['wire'][start:end]
        if i in changed:
            x=old['gold'][steps[i]:steps[i+1]]
            limit,after=x[0,1],x[2,1]
            assert a(original[:limit])==b(new[:limit])
            assert a(original[after:])==b(new[after:])
            assert a(original[limit:after])!=b(new[limit:after])
        else:
            assert a(original)==b(new)
    return len(steps)-1


def build(tag,group):
    assert tag.isalnum()
    name=groups[group]
    entry,choices=selection(name)
    source,header,previous,scene=verify_input(name,entry)
    target=home/tag/'packs'/Path(name).name
    task=home/tag/'changes'/Path(name).name
    target.mkdir(parents=True,exist_ok=True)
    task.mkdir(parents=True,exist_ok=True)
    methods=implementation()
    declaration=dict(methods=methods,source=name,control=pins['repair112'],entry=entry,audit=signed)
    save(task/'binding.json',encode(declaration)+b'\n')
    file,binding,rows=replay(task,name,entry,choices,previous,scene)
    patch=task/'encoded'
    for key in ('WEBMEET_QUANTITY_INPUT','WEBMEET_RELATION','WEBMEET_RELATION107'):
        assert os.environ.get(key,'0')=='0'
    if not (patch/'input4.json').exists():
        pack_rows(file,patch,binding)
    meta=read(patch/'input4.json')
    assert meta['accepted']==digest(file)==binding['accepted']
    assert meta['encoder']==digest(here.parent/'fit31/encode.mjs')
    assert meta['overlap']==digest(patch/'overlap.json') and read(patch/'overlap.json')==binding
    assert meta['rows']==len(rows) and meta['withHistory']==0 and meta['menu']==header['menu']
    assert meta['trace']==digest(patch/'input4.jsonl')
    trace=(source/'input4.jsonl').read_bytes().splitlines(keepends=True)
    proofs=(patch/'input4.jsonl').read_bytes().splitlines(keepends=True)
    assert len(trace)==entry['rows']
    mapping=[]
    for index,raw,row in zip(choices,proofs,rows,strict=True):
        previous_row=json.loads(trace[index])
        assert previous_row['id']==row['id'] and previous_row['labels']==row['orientation119']['sourceLabels']
        updated=json.loads(raw)
        assert updated==dict(previous_row,labels=token(row['calls'])), (name,index,row['id'])
        mapping.append(dict(row=index,id=row['id'],parent=row['parent'],old=previous_row['labels'],
                            new=updated['labels'],proof=row['orientation119']['proof'],
                            pairedCell=choices[index].get('pairedCell')))
        trace[index]=raw
    original,new=load(source),load(patch)
    indices=list(choices)
    n=meta['menu']['constants']
    merged=validate_arrays(original,new,indices,rows,n)
    compared=compare_inputs(original,merged,indices,n)
    packed=target/'input4.npz'
    if packed.exists():
        array=load(target)
        assert array.keys()==merged.keys() and all(np.array_equal(merged[k],array[k]) for k in array)
    else:
        with packed.open('xb') as f:
            np.savez_compressed(f,**merged)
    trace_hash=save(target/'input4.jsonl',b''.join(trace))
    head=dict(menu=header['menu'],input='input4',trace=trace_hash,rows=entry['rows'],
              source=name,sourceTrace=entry['trace'],patch=meta['accepted'],encoder=meta['encoder'],
              refreshed=len(indices),decisions=len(merged['gold']))
    header_hash=save(target/'input4.json',encode(head)+b'\n')
    item={k:v for k,v in entry.items() if k in ('weights','weightFile','zone','writer','rows')}
    item.update(trace=trace_hash,metadata=header_hash,packed=digest(packed),original=name,replaced=len(indices))
    assert implementation()==methods
    files={str(path.relative_to(task)):digest(path) for path in
           (file,task/'replay.jsonl',task/'binding.json',patch/'input4.npz',patch/'input4.json',
            patch/'input4.jsonl',patch/'overlap.json')}
    proof=dict(**declaration,key=target.relative_to(runs).as_posix(),replacement=item,indices=mapping,
               patch=task.relative_to(runs).as_posix(),files=files,compared=compared,
               trainingOnly=True,policyInference=False,freshReadings=False)
    print(name,len(indices),'of',compared,'verified',
          save(target/'proof.json',encode(proof)+b'\n'),flush=True)


if __name__=='__main__':
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('tag')
    cli.add_argument('group',type=int,choices=range(5))
    args=cli.parse_args()
    build(args.tag,args.group)
