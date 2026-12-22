"""Splice verified pointer changes into immutable blend86 pack siblings.

Run groups I N through pworker after the corresponding repack group. This
step only reads the replay receipts and arrays. No model or reader runs.
"""
import argparse
from collections import Counter
from copy import deepcopy
import gzip
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

from repack import (arrow, base, body, candidates, destination, digest, find, here,
                    load, manifest, patch_dir, read_selection, runs, save, stage)


def slices(arrays):
    gold, lens = arrays['gold'], arrays['lens']
    steps=np.r_[0,np.flatnonzero(np.diff(gold[:,0]))+1,len(gold)]
    limits=np.r_[0,lens.cumsum()]
    assert limits[-1] == len(arrays['wire'])
    assert np.array_equal(np.arange(len(lens)),gold[steps[:-1],0])
    assert np.array_equal(np.flatnonzero(gold[:,2]==0),steps[1:]-1)
    return [slice(a,b) for a,b in zip(steps,steps[1:])], [slice(a,b) for a,b in zip(limits,limits[1:])]


def contraction(calls, proof, old, current, menu):
    """Reconstruct every new ordered call and check the corresponding gold block."""
    assert proof['originalLabels']==sha256(body(calls)).hexdigest()
    assert [menu['ops'][op] for op in old[:,2]]==[q['type'] for q in calls]+[None]
    assert old[0,1]==current[0,1]
    removed=set()
    rewrites={}
    roles=Counter()
    for change in proof['changes']:
        i,n=change['step'],change['removed']
        assert n in (1,2) and i>=n and i not in rewrites and calls[i]['type']==arrow
        assert all(change[k]==calls[i]['args'][k] for k in ('from','to'))
        assert all(calls[j]['type']==find and j not in removed for j in range(i-n,i))
        assert n==2 or i==1 or calls[i-2]['type']!=find
        queries={calls[j]['args']['query']:j for j in range(i-n,i)}
        assert len(queries)==n
        args=change['args']
        assert set(args)=={'from','to'} and set(queries)<=set(args.values())
        assert all(v in queries or v==change[k] for k,v in args.items())
        removed.update(range(i-n,i))
        rewrites[i]=dict(type=arrow,args=args)
        step=i-sum(j<i for j in removed)
        assert step>=0 and menu['ops'][current[step,2]]==arrow
        for slot,k in enumerate(('from','to')):
            if args[k] in queries:
                j=queries[args[k]]
                q=menu['slots'][old[j,2]].index('query')
                # These addresses point into the initial request. They cannot
                # move when later execution records are removed.
                assert current[step,3+slot]==old[j,3+q]
                roles[k]+=1
    assert list(rewrites)==sorted(rewrites)
    final=deepcopy(calls)
    for i,q in rewrites.items():
        final[i]=q
    for patch in proof['patched']:
        i,k=patch['step'],patch['slot']
        assert i not in removed and i not in rewrites
        assert final[i]['args'][k]==patch['old']
        final[i]['args'][k]=patch['id']
    final=[q for i,q in enumerate(final) if i not in removed]
    assert proof['labels']==sha256(body(final)).hexdigest()
    assert [menu['ops'][op] for op in current[:,2]]==[q['type'] for q in final]+[None]
    assert len(old)-len(current)==len(removed)==roles.total()
    assert len(rewrites)<=proof['proposed']
    if not rewrites:
        assert not proof['patched'] and np.array_equal(old[:,1:],current[:,1:])
    return final,roles


def arrays(folder):
    with np.load(folder/'input4.npz',allow_pickle=False) as z:
        assert 'mask' not in z and not z['dev'].any()
        return {k:z[k] for k in z.files}


def combine(old, patch, changes, constants):
    """Move whole symbol records without changing any local pointer or role."""
    assert old.keys()==patch.keys()
    oa, ow=slices(old)
    pa, pw=slices(patch)
    merged={k:old[k].copy() for k in ('lens','memory','dev')}
    blocks, wires=[],[]
    delta=len(old['types'])
    for i in range(len(oa)):
        if i in changes:
            j=changes[i]
            assert old['memory'][i]==patch['memory'][j]
            merged['lens'][i]=patch['lens'][j]
            block=patch['gold'][pa[j]].copy()
            block[:,0]=i
            blocks.append(block)
            wires.append(patch['wire'][pw[j]]+delta)
        else:
            blocks.append(old['gold'][oa[i]])
            wires.append(old['wire'][ow[i]])
    merged['gold']=np.concatenate(blocks)
    refs=np.concatenate(wires)
    active=np.zeros(delta+len(patch['types']),dtype=bool)
    active[:constants+1]=True
    active[refs]=True
    merged['wire']=(active.cumsum()-1)[refs].astype(old['wire'].dtype)
    assert np.array_equal(np.flatnonzero(active)[merged['wire']],refs)
    assert not active[delta:delta+constants+1].any()
    left,right=active[:delta],active[delta:]
    for key in ('types','sizes','vectors'):
        merged[key]=np.concatenate([old[key][left],patch[key][right]])
    for key in ('terms','atoms'):
        merged[key]=np.concatenate([old[key][np.repeat(left,old['sizes'])],
                                    patch[key][np.repeat(right,patch['sizes'])]])
    a,b=np.diff(old['offset']),np.diff(patch['offset'])
    merged['offset']=np.r_[0,np.concatenate([a[left],b[right]]).cumsum()].astype(old['offset'].dtype)
    merged['edges']=np.concatenate([old['edges'][np.repeat(left,a)],patch['edges'][np.repeat(right,b)]])
    assert merged['offset'][-1]==len(merged['edges'])
    assert merged['sizes'].sum()==len(merged['atoms'])==len(merged['terms'])
    assert merged.keys()==old.keys()
    dest,_=slices(merged)
    for i,step in enumerate(dest):
        if i not in changes:
            assert np.array_equal(merged['gold'][step],old['gold'][oa[i]])
    return merged


def check_receipt(key,plan):
    folder=patch_dir(key)
    receipt=load(folder/'receipt.json')
    assert receipt['source']==key and receipt['selection']==digest(manifest)
    assert receipt['encoded']+receipt['legacy']==plan['candidateRows']
    for name,token in receipt['files'].items():
        assert digest(folder/name)==token, (key,name)
    return receipt


def build(key,plan,parent,target,dest):
    source=runs/key
    folder=patch_dir(key)
    entry=parent['sources'][key]
    receipt=check_receipt(key,plan)
    meta=load(source/'input4.json')
    assert plan['header']==digest(source/'input4.json')
    assert entry['trace']==digest(source/'input4.jsonl')==meta['trace']
    assert entry['packed']==digest(source/'input4.npz')
    assert meta['overlap']==digest(source/'overlap.json')
    proof=dict(source=key,selection=digest(manifest),receipt=digest(folder/'receipt.json'),
               implementation=digest(here/'merge.py'),original=entry,header=plan['header'],
               scene=plan['scene'],sceneHash=plan['sceneHash'],rows=entry['rows'])
    old=arrays(source)
    so,_=slices(old)
    before=(source/'input4.jsonl').read_bytes().splitlines(keepends=True)
    assert len(before)==len(so)==entry['rows']
    index=load(folder/'indices.json')
    assert len(index['indices'])==receipt['encoded'] and len(index['legacy'])==receipt['legacy']
    ids,counts=candidates(old['gold'],meta['menu'])
    assert counts['adjacent']==plan['adjacent']
    assert sorted(r['index'] for part in ('indices','legacy') for r in index[part])==list(ids)
    changed,labels={},bytearray()
    attempts,roles=Counter(),Counter()
    tally=Counter(sourceRows=entry['rows'],candidateRows=len(ids),candidateArrows=plan['adjacent'],
                  legacyRows=len(index['legacy']),encodedRows=len(index['indices']))
    for ref in index['legacy']:
        i=ref['index']
        assert sha256(before[i]).hexdigest()==ref['trace']
        tally['legacyArrows']+=candidates(old['gold'][so[i]],meta['menu'])[1]['adjacent']
    if index['indices']:
        encoded=load(folder/'input4.json')
        assert encoded['menu']==target and encoded['rows']==len(index['indices'])
        assert encoded['trace']==digest(folder/'input4.jsonl')
        patch=arrays(folder)
        sp,_=slices(patch)
        assert len(sp)==encoded['rows']
        with (folder/'scene.jsonl').open('rb') as scenes,(folder/'input4.jsonl').open('rb') as traces:
            for j,(ref,line,raw) in enumerate(zip(index['indices'],scenes,traces,strict=True)):
                i=ref['index']
                assert sha256(line).hexdigest()==ref['scene'] and sha256(before[i]).hexdigest()==ref['trace']
                row,prior,current=json.loads(line),json.loads(before[i]),json.loads(raw)
                assert ref['id']==row['id']==current['id'] and ref['family']==current['parent']
                for k in ('id','parent','writer','turns','input','before','after','context','operation','query'):
                    assert prior[k]==current[k],(key,i,k)
                audit=current['relabel']
                assert prior['labels']==audit['originalLabels'] and current['labels']==audit['labels']
                calls,points=contraction(row['calls'],audit,old['gold'][so[i]],patch['gold'][sp[j]],target)
                assert current['prefix']==len(calls)-1==prior['prefix']-points.total()
                assert current['step']==int(patch['gold'][sp[j]][-2,1])
                tally['proposed']+=audit['proposed']
                attempts.update(a['failure'] for a in audit['attempts'])
                if not audit['changes']:
                    continue
                roles.update(points)
                tally['changedRows']+=1
                tally['changedArrows']+=len(audit['changes'])
                tally['removedLookups']+=points.total()
                tally['patchedArguments']+=len(audit['patched'])
                for change in audit['changes']:
                    tally['paired' if change['removed']==2 else 'single']+=1
                changed[i]=j
                labels.extend(body(dict(**ref,patchIndex=j,labels=current['labels'],calls=calls,
                                        resultTrace=sha256(raw).hexdigest()))+b'\n')
                before[i]=raw
    tally['orderedArrows']=tally['candidateArrows']-tally['legacyArrows']
    tally['unconvertedArrows']=tally['orderedArrows']-tally['changedArrows']
    assert 0<=tally['changedArrows']<=tally['proposed']<=tally['orderedArrows']
    assert roles.total()==tally['single']+2*tally['paired']==tally['removedLookups']
    stats=dict(totals=tally,hintRoles=roles,attemptFailures=attempts,files={})
    if not changed:
        return dict(proof,**stats)
    # Source scenes remain in place. The sparse ledger gives the exact
    # replacement calls, original position and line hash for every change.
    save(dest/'labels.jsonl.gz',gzip.compress(bytes(labels),mtime=0))
    save(dest/'input4.jsonl',b''.join(before))
    save(dest/'overlap.json',(source/'overlap.json').read_bytes())
    if 'selection' in meta:
        assert digest(source/'source-indices.jsonl')==meta['selection']['mapping']
        save(dest/'source-indices.jsonl',(source/'source-indices.jsonl').read_bytes())
    merged=combine(old,patch,changed,target['constants'])
    assert len(old['gold'])-len(merged['gold'])==tally['removedLookups']
    counts=Counter(old['gold'][:,2])
    counts[target['ops'].index(find)]-=tally['removedLookups']
    assert counts==Counter(merged['gold'][:,2])
    with (dest/'input4.npz').open('xb') as stream:
        np.savez_compressed(stream,**merged)
    patch_meta=dict(source=key,original=entry['trace'],originalHeader=plan['header'],
                    originalScene=plan['scene'],originalEncoder=meta['encoder'],receipt=proof['receipt'],
                    selection=proof['selection'],labels=digest(dest/'labels.jsonl.gz'),changedRows=len(changed))
    save(dest/'input4.json',dict(meta,menu=target,trace=digest(dest/'input4.jsonl'),
                                 decisions=len(merged['gold']),encoder=encoded['encoder'],endpointReplay=patch_meta))
    stats['files']={f.name:digest(f) for f in sorted(dest.iterdir())}
    return dict(proof,**stats)


def publish(key,plan,parent,target):
    folder=runs/destination(key)
    if folder.exists():
        proof=load(folder/'proof.json')
        assert proof['selection']==digest(manifest) and proof['source']==key
        assert proof['implementation']==digest(here/'merge.py')
        assert all(digest(folder/k)==v for k,v in proof['files'].items())
        return
    with TemporaryDirectory(dir=folder.parent,prefix=folder.name+'.') as temporary:
        dest=Path(temporary)/'complete'
        dest.mkdir()
        proof=build(key,plan,parent,target,dest)
        save(dest/'proof.json',proof)
        dest.rename(folder)
    print(key,dict(proof['totals']),flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=['groups'])
    parser.add_argument('first',type=int,nargs='?',default=0)
    parser.add_argument('stride',type=int,nargs='?',default=1)
    args=parser.parse_args()
    assert 0<=args.first<args.stride
    parent=load(base)
    target=load(stage/'menu.json')['menu']
    packs=read_selection()['packs']
    order=sorted((k for k,p in packs.items() if p['selected']),key=lambda k:-packs[k]['candidateRows'])
    for key in order[args.first::args.stride]:
        publish(key,packs[key],parent,target)


if __name__=='__main__':
    main()
