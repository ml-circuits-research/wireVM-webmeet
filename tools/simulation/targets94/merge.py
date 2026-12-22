"""Verify same-clause replay receipts and rebuild only packs with approved edits."""
import argparse
from collections import Counter
from copy import deepcopy
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import numpy as np

if not __package__:
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from targets94.contract import base, digest, directory, edits, find, here, read, runs
from targets94.product import arrays, body, combine, save, slices
from targets94.repack import (candidates, check_receipt, destination, group, manifest, patch_dir,
                              read_selection)


def confirm_clause(change, slots, parameters, constants, limit):
    """Check every non-public argument is grounded in one shared clause."""
    clause = change['clause']
    evidence = change['evidence']
    expected = {k for k,p in zip(slots,parameters) if p >= constants}
    assert 'target' in expected and set(evidence)==expected
    assert set(clause)==expected|{'id'} and clause['id']
    for k,p in zip(slots,parameters):
        if k in expected:
            assert constants<=p<constants+limit
            assert clause[k]==[clause['id']] and isinstance(evidence[k],list) and evidence[k], (k,clause)
    return tuple(sorted(expected))


def contraction(calls, audit, before, after, menu):
    """Reconstruct final calls and check unchanged edit arguments and STOP."""
    assert audit['originalLabels']==sha256(body(calls)).hexdigest()
    assert [menu['ops'][i] for i in before[:,2]]==[t['type'] for t in calls]+[None]
    assert before[0,1]==after[0,1]
    deleted=set()
    changed={}
    verified, combinations=Counter(),Counter()
    for c in audit['changes']:
        i=c['step']
        assert c['removed']==1 and i>0 and i not in changed and calls[i-1]['type']==find
        op=calls[i]['type']
        assert op in edits and calls[i]['args']['target']==c['target']
        expected=dict(calls[i]['args'],target=calls[i-1]['args']['query'])
        assert c['args']==expected
        deleted.add(i-1)
        changed[i]=dict(calls[i],args=c['args'])
        j=i-len(changed)
        assert j>=0 and before[i,2]==after[j,2]
        slots=menu['slots'][before[i,2]]
        q=menu['slots'][before[i-1,2]].index('query')
        assert slots[0]=='target' and before[i-1,3+q]==after[j,3]
        assert np.array_equal(before[i,4:],after[j,4:]), 'Non-target pointers changed'
        dynamic=confirm_clause(c,slots,after[j,3:],menu['constants'],before[0,1])
        verified[op]+=1
        combinations[op+'('+','.join(dynamic)+')']+=1
    assert list(changed)==sorted(changed) and len(changed)<=audit['proposed']
    trial=deepcopy(calls)
    for i,t in changed.items():
        trial[i]=t
    for correction in audit['patched']:
        i,k=correction['step'],correction['slot']
        assert i not in changed and i not in deleted and trial[i]['args'][k]==correction['old']
        trial[i]['args'][k]=correction['id']
    final=[t for i,t in enumerate(trial) if i not in deleted]
    assert sha256(body(final)).hexdigest()==audit['labels']
    assert [menu['ops'][i] for i in after[:,2]]==[t['type'] for t in final]+[None]
    assert len(before)-len(after)==len(deleted)==verified.total()==combinations.total()
    if not changed:
        assert not audit['patched'] and np.array_equal(before[:,1:],after[:,1:])
    return final, verified, combinations


def inspect_rows(key, folder, source_rows, old, patch, index, target):
    starts,_=slices(old)
    changes={}
    labels=bytearray()
    accepted,legacy,signatures,failures=Counter(),Counter(),Counter(),Counter()
    totals=Counter(sourceRows=len(source_rows),candidateRows=len(index))
    for r in index:
        i=r['index']
        assert sha256(source_rows[i]).hexdigest()==r['trace']
        if r['legacy']:
            totals['legacyRows']+=1
            legacy.update(candidates(old['gold'][starts[i]],target)[2])
    ordered=[r for r in index if not r['legacy']]
    totals['encodedRows']=len(ordered)
    if ordered:
        pstarts,_=slices(patch)
        assert len(pstarts)==len(ordered)
        with (folder/'input4.jsonl').open('rb') as encoded:
            for j,(r,line) in enumerate(zip(ordered,encoded,strict=True)):
                i=r['index']
                prior,current=json.loads(source_rows[i]),json.loads(line)
                assert r['id']==current['id'] and r['family']==current['parent']
                for field in ('id','parent','writer','turns','input','before','after','context','operation','query'):
                    assert prior[field]==current[field],(key,i,field)
                audit=current['relabel']
                assert prior['labels']==audit['originalLabels'] and current['labels']==audit['labels']
                post=patch['gold'][pstarts[j]]
                final,verified,signs=contraction(r['calls'],audit,old['gold'][starts[i]],post,target)
                assert current['prefix']==len(final)-1==prior['prefix']-verified.total()
                assert current['step']==int(post[-2,1])
                totals['proposed']+=audit['proposed']
                failures.update(a['failure'] for a in audit['attempts'])
                if not verified:
                    continue
                accepted.update(verified)
                signatures.update(signs)
                totals['changedRows']+=1
                totals['patchedArguments']+=len(audit['patched'])
                changes[i]=j
                replacement=dict(r,patchIndex=j,calls=final,labels=current['labels'],resultTrace=sha256(line).hexdigest())
                labels.extend(body(replacement)+b'\n')
                source_rows[i]=line
    totals['removedLookups']=accepted.total()
    return changes,bytes(labels),dict(totals=totals,accepted=accepted,legacy=legacy,
                                      dynamicRoles=signatures,attemptFailures=failures)


def build(key,plan,parent,target,dest):
    source=runs/key
    folder=patch_dir(key)
    receipt=check_receipt(key,plan)
    entry=parent['sources'][key]
    meta=read(source/'input4.json')
    assert digest(source/'input4.json')==plan['header']
    assert digest(source/'input4.jsonl')==entry['trace']==meta['trace']
    assert digest(source/'input4.npz')==entry['packed']
    assert digest(source/'overlap.json')==meta['overlap']
    proof=dict(source=key,selection=digest(manifest),receipt=digest(folder/'receipt.json'),
               implementation=digest(here/'merge.py'),combiner=digest(here.parent/'endpoints91/merge.py'),
               original=entry,header=plan['header'],scene=plan['scene'],sceneHash=plan['sceneHash'],
               rows=entry['rows'],files={})
    old=arrays(source)
    before=(source/'input4.jsonl').read_bytes().splitlines(keepends=True)
    assert len(before)==len(old['lens'])==entry['rows']
    with gzip.open(folder/'indices.jsonl.gz') as stream:
        index=list(map(json.loads,stream))
    ids,_,adjacent=candidates(old['gold'],meta['menu'])
    assert list(ids)==[r['index'] for r in index] and adjacent==plan['adjacent']
    patch=None
    if receipt['encoded']:
        encoded=read(folder/'input4.json')
        assert encoded['menu']==target and encoded['rows']==receipt['encoded']
        assert encoded['trace']==digest(folder/'input4.jsonl')
        patch=arrays(folder)
    changed,labels,detail=inspect_rows(key,folder,before,old,patch,index,target)
    proof.update(detail)
    stats=proof['totals']
    assert stats['encodedRows']==receipt['encoded'] and stats['legacyRows']==receipt['legacy']
    assert all(proof['accepted'][op]+proof['legacy'][op]<=n for op,n in adjacent.items())
    assert stats['removedLookups']<=stats['proposed']<=sum(adjacent.values())-proof['legacy'].total()
    if not changed:
        return proof
    save(dest/'labels.jsonl.gz',gzip.compress(labels,mtime=0))
    save(dest/'input4.jsonl',b''.join(before))
    save(dest/'overlap.json',(source/'overlap.json').read_bytes())
    if 'selection' in meta:
        assert digest(source/'source-indices.jsonl')==meta['selection']['mapping']
        save(dest/'source-indices.jsonl',(source/'source-indices.jsonl').read_bytes())
    merged=combine(old,patch,changed,target['constants'])
    assert len(old['gold'])-len(merged['gold'])==stats['removedLookups']
    expected=Counter(old['gold'][:,2])
    expected[target['ops'].index(find)]-=stats['removedLookups']
    assert Counter(merged['gold'][:,2])==expected
    with (dest/'input4.npz').open('xb') as stream:
        np.savez_compressed(stream,**merged)
    migration=dict(source=key,original=entry['trace'],originalHeader=plan['header'],
                   originalScene=plan['scene'],originalEncoder=meta['encoder'],receipt=proof['receipt'],
                   selection=proof['selection'],labels=digest(dest/'labels.jsonl.gz'),changedRows=len(changed))
    save(dest/'input4.json',dict(meta,menu=target,trace=digest(dest/'input4.jsonl'),
                                 decisions=len(merged['gold']),encoder=encoded['encoder'],targetReplay=migration))
    proof['files']={p.name:digest(p) for p in sorted(dest.iterdir())}
    return proof


def publish(key,plan,parent,target):
    folder=runs/destination(key)
    if folder.exists():
        proof=read(folder/'proof.json')
        assert proof['source']==key and proof['selection']==digest(manifest)
        assert proof['implementation']==digest(here/'merge.py')
        assert proof['combiner']==digest(here.parent/'endpoints91/merge.py')
        assert all(digest(folder/k)==v for k,v in proof['files'].items())
        return
    with TemporaryDirectory(dir=folder.parent,prefix=folder.name+'.') as temporary:
        dest=Path(temporary)/'complete'
        dest.mkdir()
        proof=build(key,plan,parent,target,dest)
        save(dest/'proof.json',proof)
        dest.rename(folder)
    print(key,dict(proof['totals']),dict(proof['accepted']),flush=True)


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('action',choices=['groups'])
    cli.add_argument('first',type=int,nargs='?',default=0)
    cli.add_argument('stride',type=int,nargs='?',default=1)
    args=cli.parse_args()
    parent=read(base)
    target=read(directory/'menu.json')['menu']
    packs=read_selection()['packs']
    for key in group(packs,args.first,args.stride):
        publish(key,packs[key],parent,target)


if __name__=='__main__':
    main()
