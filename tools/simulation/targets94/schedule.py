"""Verify the complete paired targets94 schedule before a training run."""
from collections import Counter
from copy import deepcopy
import gzip
from hashlib import sha256
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path
import sys

import numpy as np

if not __package__:
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from targets94.contract import base, canonical, digest, directory, edits, find, here, lineage, read, root, runs
from targets94.merge import contraction
from targets94.product import Product, declarations, labels, parent_archive, weights
from targets94.repack import check_receipt, destination, manifest, patch_dir, read_selection


def grouping(control, lengths):
    """Replay the archived sampler over original lengths, without a model."""
    record=root/'models/wireVSS/weights/candidates/mass38/wireVSS-mass38-blend86-731.json'
    assert digest(record)==read(base.with_name('audit.json'))['archives']['wireVSS']['manifest']
    joint=read(record)['params']['joint']
    assert joint['relabel']==digest(base) and joint['source']==control['parents']['wireVSS']
    assert list(lengths)==list(control['sources'])
    rng=np.random.default_rng(joint['seed'])
    for expected in joint['schedule']:
        batches=[]
        for i,lens in enumerate(lengths.values()):
            ids=rng.permutation(len(lens))
            ids=ids[np.argsort(lens[ids]//48,kind='stable')]
            batches.extend((i,ids[start:start+24].tolist()) for start in range(0,len(ids),24))
        rng.shuffle(batches)
        assert canonical(batches)==expected, 'Training order differs from blend86'
    return joint['schedule']


def check_proof(key, entry, plan):
    folder=runs/destination(key)
    proof=read(folder/'proof.json')
    assert proof['implementation']==digest(here/'merge.py')
    assert proof['combiner']==digest(here.parent/'endpoints91/merge.py')
    assert proof['selection']==digest(manifest) and proof['source']==key and proof['original']==entry
    assert proof['rows']==entry['rows'] and proof['header']==plan['header']
    assert proof['receipt']==digest(patch_dir(key)/'receipt.json')
    check_receipt(key,plan)
    assert proof['scene']==plan['scene'] and proof['sceneHash']==entry['accepted']==digest(runs/plan['scene'])
    assert entry['packed']==digest(runs/key/'input4.npz')
    assert entry['trace']==digest(runs/key/'input4.jsonl')
    assert bool(proof['files'])==bool(proof['totals'].get('changedRows'))
    for name,token in proof['files'].items():
        # The shared full-schedule verifier also hashes the final NPZ.
        if name!='input4.npz':
            assert digest(folder/name)==token,(key,name)
    return proof


def verify_changes(key, entry, previous, revised, product, proof):
    folder=runs/destination(key)
    original=read(runs/key/'input4.json')
    updated=read(folder/'input4.json')
    assert updated['menu']==product.target and updated['trace']==proof['files']['input4.jsonl']
    assert updated['accepted']==entry['accepted'] and updated['decisions']==len(revised[0])
    assert all(updated[k]==v for k,v in original.items() if k not in ('menu','encoder','trace','decisions'))
    migration=updated['targetReplay']
    assert migration['source']==key and migration['original']==entry['trace']
    assert migration['labels']==proof['files']['labels.jsonl.gz']
    assert migration['originalHeader']==proof['header']
    left,right=previous[0],revised[0]
    size=np.bincount(left[:,0])
    final=np.bincount(right[:,0])
    assert len(size)==len(final)==entry['rows'] and (size>=final).all() and final.min()>0
    assert np.array_equal(np.flatnonzero(right[:,2]==0),final.cumsum()-1)
    changed=size>final
    assert int(changed.sum())==proof['totals']['changedRows']
    assert int(size.sum()-final.sum())==proof['totals']['removedLookups']
    assert np.array_equal(previous[1][~changed],revised[1][~changed])
    assert np.array_equal(left[~changed[left[:,0]]],right[~changed[right[:,0]]])
    with gzip.open(patch_dir(key)/'indices.jsonl.gz') as stream:
        records=[r for r in map(json.loads,stream) if not r['legacy']]
    before=np.r_[0,size.cumsum()]
    after=np.r_[0,final.cumsum()]
    edits_seen=Counter()
    with gzip.open(folder/'labels.jsonl.gz') as ledger,(runs/key/'input4.jsonl').open('rb') as src, \
            (folder/'input4.jsonl').open('rb') as dest:
        for i,(a,b) in enumerate(zip(src,dest,strict=True)):
            if not changed[i]:
                assert a==b,('Unchanged program has a different receipt',key,i)
                continue
            receipt=json.loads(next(ledger))
            record=records[receipt['patchIndex']]
            assert all(receipt[k]==v for k,v in record.items() if k!='calls')
            assert receipt['index']==i and receipt['trace']==sha256(a).hexdigest()
            assert receipt['resultTrace']==sha256(b).hexdigest()
            trace=json.loads(b)
            assert receipt['labels']==trace['labels'] and receipt['id']==trace['id']
            got,actual,_=contraction(record['calls'],trace['relabel'],left[before[i]:before[i+1]],
                                     right[after[i]:after[i+1]],product.target)
            assert got==receipt['calls']
            edits_seen.update(actual)
        assert i+1==entry['rows'] and not ledger.read(1)
    assert edits_seen==Counter(proof['accepted'])
    return dict(entry,trace=updated['trace'],packed=proof['files']['input4.npz'],
                metadata=proof['files']['input4.json'],overlap=proof['files']['overlap.json'],
                encoder=updated['encoder'],targetSource=key,targetProof=digest(folder/'proof.json'))


def assemble():
    control=read(base)
    plan=read_selection()
    product=Product(read(directory/'menu.json'),declarations())
    assert control['stage']=='blend86' and control['menu']==plan['menu']==product.base_digest
    assert list(plan['packs'])==list(control['sources'])
    # Use the same initialization and number of passes as the control.
    model=parent_archive('order74',control,product.base['dataset'])
    assert all(control[k]==v for k,v in model.items())
    report=deepcopy(control)
    report.update(stage='targets94',sources={},refreshed={},control=digest(base),
                  targetMenu=plan['targetMenu'],**model)
    counts,legacy,verified,failures,signs,zone_cut=(Counter() for _ in range(6))
    ledger,lengths={},{}
    mass_before=mass_after=0.
    for key,entry in control['sources'].items():
        choice=plan['packs'][key]
        assert digest(runs/key/'input4.json')==choice['header']
        old=new=labels(key)
        lengths[key]=old[1]
        assert sha256(old[0].tobytes()).hexdigest()==choice['gold']
        current,record=key,entry
        if choice['selected']:
            proof=check_proof(key,entry,choice)
            details=proof['totals']
            counts.update(details)
            legacy.update(proof['legacy'])
            verified.update(proof['accepted'])
            failures.update(proof['attemptFailures'])
            signs.update(proof['dynamicRoles'])
            ledger[key]=dict(proof=digest(runs/choice['dest']/'proof.json'),receipt=proof['receipt'],
                             original=entry,totals=details,accepted=proof['accepted'],legacy=proof['legacy'])
            if proof['files']:
                current=choice['dest']
                new=labels(current)
                record=verify_changes(key,entry,old,new,product,proof)
                if 'zone' in entry:
                    zone_cut[entry['zone']]+=details['removedLookups']
                report['refreshed'][current]=dict(original=key,proof=ledger[key]['proof'],rows=entry['rows'],
                                                 trace=record['trace'],counts=details)
        w=weights(entry)
        if w is not None:
            mass_before+=float(np.sum(w[old[0][:,0]],dtype=np.float64))
            mass_after+=float(np.sum(w[new[0][:,0]],dtype=np.float64))
        assert current not in report['sources'] and record['rows']==entry['rows']
        report['sources'][current]=record
    assert len(ledger)==plan['selected'] and len(report['sources'])==len(control['sources'])
    assert abs(mass_before-control['weightedDecisions'])<1 and mass_after<=mass_before
    assert counts['candidateRows']==plan['totals']['candidateRows']==counts['encodedRows']+counts['legacyRows']
    assert counts['removedLookups']==verified.total()==signs.total()
    assert verified.total()>0, 'No target edits passed replay validation'
    status={}
    for op in edits:
        assignments=plan['totals']['edits'][op]
        pairs=plan['totals']['adjacent'][op]
        anchored=plan['totals']['withScene'][op]
        status[op]=dict(total=assignments,noAdjacentLookup=assignments-pairs,noOrderedScene=pairs-anchored,
                        legacy=legacy[op],retainedFind=anchored-legacy[op]-verified[op],direct=verified[op])
        assert all(n>=0 for n in status[op].values())
    report['operations'][find]-=counts['removedLookups']
    report['weightedDecisions']=mass_after
    assert report['operations'][find]>=0 and report['operations']['STOP']==control['rows']==report['rows']
    for zone,n in zone_cut.items():
        v=report['zones'][zone]
        v['operations'][find]-=n
        v['decisions']-=n
        assert sum(v['operations'].values())==v['decisions'] and v['operations'][find]>=0
    report['decisionsAdded']-=zone_cut.total()
    assert sum(v['decisions'] for v in report['zones'].values())==report['decisionsAdded']
    report['missing']=[op for op in product.target['ops'][1:] if not report['operations'].get(op)]
    report['batches']=grouping(control,lengths)
    report['targets']=dict(selection=digest(manifest),targetDigest=plan['targetDigest'],
        dataSource='blend86',dataSelection=digest(base),parentWeights=model['parent'],reader=control['reader'],
        priorControl=control['control'],priorRefresh=control['refreshed'],originalInventory=plan['inventory'],
        scope='Inherited blend statistics describe the original split. Operations and zones count post-replay labels.',
        outcome='Only the lookup immediately before an approved edit is removed. Row and sampling weights are fixed.',
        byOperation=status,attemptFailures=failures,attemptNote='Separate attempts can follow a rejected joint proposal.',
        counts=counts,dynamicRoles=signs,originalWeightedDecisions=mass_before,
        removedWeightedDecisions=mass_before-mass_after,byPack=ledger,
        implementation={**plan['implementation'],**{str(p.relative_to(root)):digest(p) for p in [
            here/'merge.py',here/'schedule.py',here/'coverage.py',here/'preflight.py',
            here.parent/'contrasts74/schedule.py',*(here.parent/'endpoints91'/k for k in
            ('coverage.py','merge.py','schedule.py'))]}})
    return report


def main():
    spec=assemble()
    module=spec_from_file_location('contrast_schedule',here.parent/'contrasts74/schedule.py')
    prior=module_from_spec(module)
    module.loader.exec_module(prior)
    prior.verify(spec)
    print(spec['targets']['byOperation'],flush=True)


if __name__=='__main__':
    main()
