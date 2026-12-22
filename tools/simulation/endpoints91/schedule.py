"""Assemble endpoint supervision over the exact ordered blend86 rows.

Use --parent order74 to start from the same weights as blend86. Without
that option the verified full blend86 archive is the starting checkpoint.
The data source and parent model are recorded separately in either case.
"""
import argparse
from collections import Counter, defaultdict
from copy import deepcopy
import gzip
from hashlib import sha256
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path

import numpy as np

from endpoint_product import Product, declarations
from merge import check_receipt
from repack import (arrow, base, body, destination, digest, find, here, lineage, load, manifest,
                    patch_dir, read_selection, root, runs, save, stage)


def parent_archive(name, source, old_dataset):
    mode='wireVSS'
    record=lineage/name
    old=record/'schedule.json'
    audit=load(record/'audit.json')['archives'][mode]
    archive=root/'models'/mode/'weights/candidates/mass38'/f'{mode}-mass38-{name}-731.zip'
    info=load(archive.with_suffix('.json'))
    assert digest(archive.with_suffix('.json'))==audit['manifest']
    assert digest(archive)==audit['archive']==info['sha256']==digest(runs/'mass38'/archive.name)
    params=info['params']
    assert params['relabel']==digest(old)==params['joint']['relabel']
    assert params['profileTraining']=='profile43' and params['menu']==old_dataset
    assert params['argumentContext']=='prefix' and params['inputProjection']=='pointer'
    assert params['sourceOrder'] and params['reader']==source['reader']
    assert params['acknowledgement'] and params['nominalSpans'] and params['inputCondition']=='input4'
    return dict(parent=name,parents={mode:audit['archive']},prior=digest(old))


def weights(entry):
    if 'weights' not in entry:
        return None
    path=lineage/entry['weightFile']
    assert digest(path)==entry['weights']
    values=np.fromfile(path,dtype='<f4')
    assert len(values)==entry['rows'] and np.isfinite(values).all() and (values>0).all()
    return values


def labels(key):
    with np.load(runs/key/'input4.npz',allow_pickle=False) as z:
        assert not z['dev'].any()
        return z['gold'],z['lens']


def verify_replacement(key,entry,old,new,product,proof):
    """Validate the sparse ledger and every untouched row against the control."""
    dest=destination(key)
    path=runs/dest
    before,after=old[0],new[0]
    n=entry['rows']
    assert len(old[1])==len(new[1])==n
    size=np.bincount(before[:,0])
    final=np.bincount(after[:,0])
    assert len(size)==len(final)==n and (size>=final).all() and final.min()>0
    removed=size-final
    assert int(removed.sum())==proof['totals']['removedLookups']
    changed=removed>0
    assert int(changed.sum())==proof['totals']['changedRows']
    assert np.array_equal(old[1][~changed],new[1][~changed])
    assert np.array_equal(before[~changed[before[:,0]]],after[~changed[after[:,0]]])
    calls=Counter(before[:,2])
    calls[product.target['ops'].index(find)]-=int(removed.sum())
    assert calls==Counter(after[:,2])
    assert np.array_equal(np.flatnonzero(after[:,2]==0),final.cumsum()-1)
    original=load(runs/key/'input4.json')
    updated=load(path/'input4.json')
    assert product.header(updated['menu'])=='endpoints'
    assert updated['accepted']==entry['accepted'] and updated['trace']==proof['files']['input4.jsonl']
    assert updated['decisions']==len(after)
    for field,v in original.items():
        if field not in ('menu','trace','decisions','encoder'):
            assert updated[field]==v,(key,field)
    migration=updated['endpointReplay']
    assert migration['source']==key and migration['original']==entry['trace']
    assert migration['labels']==proof['files']['labels.jsonl.gz']
    assert migration['originalHeader']==proof['header']
    with gzip.open(path/'labels.jsonl.gz') as records, (runs/key/'input4.jsonl').open('rb') as src, \
            (path/'input4.jsonl').open('rb') as dst:
        cursor=0
        for i,(left,right) in enumerate(zip(src,dst,strict=True)):
            if not changed[i]:
                assert left==right,('Unexpected trace change',key,i)
            else:
                receipt=json.loads(next(records))
                trace=json.loads(right)
                assert receipt['index']==i and receipt['id']==trace['id'] and receipt['family']==trace['parent']
                assert receipt['trace']==sha256(left).hexdigest()
                assert receipt['resultTrace']==sha256(right).hexdigest()
                assert receipt['labels']==trace['labels']==sha256(body(receipt['calls'])).hexdigest()
                types=[product.target['ops'][op] for op in after[cursor:cursor+final[i],2]]
                assert types==[c['type'] for c in receipt['calls']]+[None]
                assert sum(x['removed'] for x in trace['relabel']['changes'])==removed[i]
            cursor+=final[i]
        assert i+1==n and cursor==len(after) and not records.read(1)
    return dict(entry,trace=updated['trace'],packed=proof['files']['input4.npz'],
                metadata=proof['files']['input4.json'],overlap=proof['files']['overlap.json'],
                encoder=updated['encoder'],endpointSource=key,endpointProof=digest(path/'proof.json'))


def check_proof(key,entry,plan):
    folder=runs/destination(key)
    proof=load(folder/'proof.json')
    assert proof['implementation']==digest(here/'merge.py')
    assert proof['selection']==digest(manifest) and proof['source']==key and proof['original']==entry
    assert proof['rows']==entry['rows'] and proof['header']==plan['header']
    assert proof['receipt']==digest(patch_dir(key)/'receipt.json')
    check_receipt(key,plan)
    assert proof['scene']==plan['scene'] and proof['sceneHash']==entry['accepted']==digest(runs/plan['scene'])
    assert entry['packed']==digest(runs/key/'input4.npz')
    assert entry['trace']==digest(runs/key/'input4.jsonl')
    assert bool(proof['files'])==bool(proof['totals'].get('changedRows'))
    for filename,token in proof['files'].items():
        # The shared schedule verifier independently hashes the full tensor archive.
        if filename!='input4.npz':
            assert digest(folder/filename)==token,(key,filename)
    return proof


def assemble(name,parent):
    assert Path(name).name==name and (name=='endpoints91' or name.startswith('endpoints91-'))
    source=load(base)
    plan=read_selection()
    product=Product(load(stage/'menu.json'),declarations())
    assert source['stage']=='blend86' and source['menu']==plan['menu']==product.base_digest
    assert list(plan['packs'])==list(source['sources'])
    model=parent_archive(parent,source,product.base['dataset'])
    report=deepcopy(source)
    report.update(stage=name,sources={},refreshed={},control=digest(base),endpointMenu=plan['endpointMenu'],**model)
    counts,attempts,roles=Counter(),Counter(),Counter()
    ledger={}
    zone_delta=Counter()
    mass_before=mass_after=0.
    for key,entry in source['sources'].items():
        choice=plan['packs'][key]
        assert digest(runs/key/'input4.json')==choice['header']
        current=key
        record=entry
        w=weights(entry)
        if choice['selected'] or w is not None:
            old=new=labels(key)
            assert sha256(old[0].tobytes()).hexdigest()==choice['gold']
        if choice['selected']:
            proof=check_proof(key,entry,choice)
            details=proof['totals']
            counts.update(details)
            attempts.update(proof['attemptFailures'])
            roles.update(proof['hintRoles'])
            ledger[key]=dict(proof=digest(runs/choice['dest']/'proof.json'),receipt=proof['receipt'],
                             original=entry,totals=details)
            if proof['files']:
                current=choice['dest']
                new=labels(current)
                record=verify_replacement(key,entry,old,new,product,proof)
                if 'zone' in entry:
                    zone_delta[entry['zone']]+=details['removedLookups']
                report['refreshed'][current]=dict(original=key,proof=ledger[key]['proof'],rows=entry['rows'],
                                                 trace=record['trace'],counts=details)
        if w is not None:
            mass_before+=float(np.sum(w[old[0][:,0]],dtype=np.float64))
            mass_after+=float(np.sum(w[new[0][:,0]],dtype=np.float64))
        assert current not in report['sources'] and entry['rows']==record['rows']
        report['sources'][current]=record
    assert len(ledger)==plan['selected'] and len(report['sources'])==len(source['sources'])
    assert abs(mass_before-source['weightedDecisions'])<1 and mass_after<=mass_before
    assert counts['candidateArrows']==plan['totals']['candidateArrowsWithScene']
    assert counts['candidateRows']==plan['totals']['candidateRowsWithScene']
    assert counts['candidateRows']==counts['encodedRows']+counts['legacyRows']
    assert counts['orderedArrows']==counts['changedArrows']+counts['unconvertedArrows']
    assert counts['changedArrows']==counts['single']+counts['paired']
    assert counts['removedLookups']==counts['single']+2*counts['paired']==roles.total()
    assert counts['changedArrows']>0, 'No verified contractions. No new training target.'
    report['operations'][find]-=counts['removedLookups']
    report['weightedDecisions']=mass_after
    assert report['operations'][arrow]==source['operations'][arrow]
    assert report['operations']['STOP']==source['rows']==report['rows']
    for zone,removed in zone_delta.items():
        part=report['zones'][zone]
        part['operations'][find]-=removed
        part['decisions']-=removed
        assert sum(part['operations'].values())==part['decisions'] and part['operations'][find]>=0
    report['decisionsAdded']-=zone_delta.total()
    assert sum(z['decisions'] for z in report['zones'].values())==report['decisionsAdded']
    report['missing']=[op for op in product.target['ops'][1:] if not report['operations'].get(op)]
    report['endpoints']=dict(selection=digest(manifest),endpointDigest=plan['endpointDigest'],
        dataSource='blend86',dataSelection=digest(base),parentWeights=parent,reader=source['reader'],
        priorControl=source['control'],priorRefresh=source['refreshed'],originalInventory=digest(base.with_name('inventory.json')),
        scope='The inherited blend ledger records source authoring and split. Active counts are in operations and zones.',
        outcome='Only earlier lookups are removed. All edits, answers, STOPs and row weights are retained.',
        structural=plan['totals'],attemptFailures=attempts,attemptNote='A rejected proposal may be retried separately.',
        counts=counts,hintRoles=roles,originalWeightedDecisions=mass_before,
        removedWeightedDecisions=mass_before-mass_after,byPack=ledger,
        implementation={**plan['implementation'],**{str((here/k).relative_to(root)):digest(here/k)
                       for k in ('merge.py','schedule.py','coverage.py','endpoint_product.py')}})
    return report


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--parent',choices=['blend86','order74'],default='blend86')
    parser.add_argument('--stage',default='endpoints91')
    args=parser.parse_args()
    spec=assemble(args.stage,args.parent)
    if args.stage!=stage.name:
        other=lineage/args.stage
        save(other/'menu.json',(stage/'menu.json').read_bytes())
        save(other/'selection.json',manifest.read_bytes())
    path=here.parent/'contrasts74/schedule.py'
    module=spec_from_file_location('contrast_schedule',path)
    prior=module_from_spec(module)
    module.loader.exec_module(prior)
    prior.verify(spec)
    print('Endpoint contractions',dict(spec['endpoints']['counts']),flush=True)


if __name__=='__main__':
    main()
