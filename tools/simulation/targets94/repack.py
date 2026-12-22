"""Select current lookup→edit groups from blend86. Dispatch groups through pworker."""
import argparse
from collections import Counter
import gzip
from hashlib import sha256
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import numpy as np

if not __package__:
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from targets94.contract import base, digest, directory, edits, find, here, lineage, read, root, runs
from targets94.product import Product, body, declarations, save

manifest = directory/'selection.json'


def implementation():
    files = [here/k for k in ('declarations.mjs','menu.mjs','relabel.mjs','contract.py','product.py','repack.py')]
    files += [here.parent/k for k in ('fit31/prepare.py','fit31/encode.mjs','endpoints91/repack.py',
              'endpoints91/endpoint_product.py','endpoints91/contract.py','contrasts74/reader.mjs')]
    files += [root/k for k in ('tools/context/encode.mjs','tools/context/fit.py','models/common/encoder.mjs',
              'wireVMTools/common/policy-contract.mjs','wireVMTools/diagram/target-menu.mjs',
              'wireVMTools/diagram/draw.mjs','wireVMTools/profiling/sequence.mjs')]
    files += sorted((root/'wireVMTools/diagram/parameters').glob('*.mjs'))
    return {p.relative_to(root).as_posix():digest(p) for p in files}


def patch_dir(key):
    return runs/'targets94/patches'/Path(key).name


def destination(key):
    assert key.startswith('mass38/')
    return 'mass38/targets94-'+Path(key).name


def candidates(gold, menu):
    """Selection is over pre-existing typed programs. No wording is inspected."""
    ops = gold[:,2]
    assert not len(ops) or ops[-1] == 0
    prior_find = np.roll(ops,1) == menu['ops'].index(find)
    chosen = np.zeros(len(ops),bool)
    all_edits, adjacent = {}, {}
    for op in edits:
        selected = ops == menu['ops'].index(op)
        mask = selected & prior_find
        all_edits[op] = int(selected.sum())
        adjacent[op] = int(mask.sum())
        chosen |= mask
    return np.unique(gold[chosen,0]), all_edits, adjacent


def selection(source, product):
    assert source['stage'] == 'blend86' and source['menu'] == product.base_digest
    previous = read(base.with_name('inventory.json'))
    assert digest(base) == previous['schedule']
    all_edits, adjacent, pinned = Counter(),Counter(),Counter()
    packs = {}
    for key,entry in source['sources'].items():
        path = runs/key
        meta = read(path/'input4.json')
        assert product.header(meta['menu']) == 'original'
        assert previous['sources'][key]['trace'] == meta['trace'] == entry['trace']
        assert previous['sources'][key]['rows'] == meta['rows'] == entry['rows']
        with np.load(path/'input4.npz',allow_pickle=False) as z:
            gold = z['gold']
            ids,totals,pairs = candidates(gold,meta['menu'])
            assert not z['dev'].any() and len(z['lens']) == entry['rows']
            if len(ids) and 'accepted' in entry:
                assert 'mask' not in z, ('Unexpectedly masked ordered source',key)
        proof = dict(rows=entry['rows'],header=digest(path/'input4.json'),selected=False,
                     gold=sha256(gold.tobytes()).hexdigest(),allEdits=totals,adjacent=pairs,candidateRows=len(ids))
        if len(ids) and 'accepted' in entry:
            location = meta.get('selection',{}).get('scene',Path(key).name+'/scene.jsonl')
            assert (runs/location).is_file() and entry['accepted'] == meta['accepted']
            assert entry.get('packed') and meta['overlap'] == digest(path/'overlap.json')
            proof.update(selected=True,scene=location,sceneHash=entry['accepted'],dest=destination(key),
                         indices=sha256(ids.astype('<i8').tobytes()).hexdigest())
            pinned.update(pairs)
        elif len(ids):
            proof['reason'] = 'Source schedule has no pinned ordered scene'
        packs[key] = proof
        all_edits.update(totals)
        adjacent.update(pairs)
    picked = [v for v in packs.values() if v['selected']]
    assert len({v['dest'] for v in picked}) == len(picked)
    return dict(source=digest(base),inventory=digest(base.with_name('inventory.json')),
                menu=product.base_digest,targetMenu=digest(directory/'menu.json'),targetDigest=product.token,
                reader=source['reader'],implementation=implementation(),packs=packs,selected=len(picked),
                totals=dict(rows=source['rows'],edits=all_edits,adjacent=adjacent,withScene=pinned,
                            withoutScene=adjacent-pinned,candidateRows=sum(v['candidateRows'] for v in picked)))


def read_selection():
    s = read(manifest)
    assert s['source']==digest(base) and s['inventory']==digest(base.with_name('inventory.json'))
    assert s['targetMenu']==digest(directory/'menu.json')
    changed=[k for k,v in s['implementation'].items() if v!=digest(root/k)]
    assert not changed and s['implementation']==implementation(), ('Implementation changed',changed)
    return s


def group(packs, first, stride):
    """Greedy load balance by actual candidate count, with stable ties."""
    assert 0<=first<stride
    members=[[] for _ in range(stride)]
    cost=[0]*stride
    for key in sorted((k for k,r in packs.items() if r['selected']),key=lambda k:-packs[k]['candidateRows']):
        slot=min(range(stride),key=cost.__getitem__)
        members[slot].append(key)
        cost[slot]+=packs[key]['candidateRows']
    return members[first]


def gather(key, plan, source, stream):
    """Reconstruct only the retained split, in original input4 row order."""
    path = runs/key
    meta = read(path/'input4.json')
    entry = source['sources'][key]
    assert digest(path/'input4.json') == plan['header']
    assert digest(path/'input4.jsonl') == entry['trace'] == meta['trace']
    assert digest(path/'input4.npz') == entry['packed']
    assert digest(path/'overlap.json') == meta['overlap']
    with np.load(path/'input4.npz',allow_pickle=False) as z:
        gold = z['gold']
        assert sha256(gold.tobytes()).hexdigest()==plan['gold']
        ids,_,_ = candidates(gold,meta['menu'])
        assert sha256(ids.astype('<i8').tobytes()).hexdigest()==plan['indices']
    scene = runs/plan['scene']
    lock = read(path/'overlap.json')
    assert digest(scene)==plan['sceneHash']==lock['accepted']
    blocked = set(lock['excludeParents'])
    mapping = None
    if 'selection' in meta:
        indices = path/'source-indices.jsonl'
        assert digest(indices)==meta['selection']['mapping']
        mapping = list(map(json.loads,indices.read_bytes().splitlines()))
        assert len(mapping)==lock['rows']
    cursor = 0
    positions = set(map(int,ids))
    stops = np.r_[0,np.flatnonzero(np.diff(gold[:,0]))+1,len(gold)]
    index = []
    with scene.open('rb') as raw,(path/'input4.jsonl').open('rb') as traces:
        for i,line in enumerate(raw):
            if mapping is not None:
                m=mapping[i]
                assert m['sceneIndex']==i and m['sceneHash']==sha256(line).hexdigest()
                assert (m['split']=='development')==(m['family'] in blocked)
                if m['family'] in blocked:
                    assert m['trainIndex'] is None
                    continue
                assert m['trainIndex']==cursor
            elif blocked and json.loads(line)['parent'] in blocked:
                continue
            j=cursor
            cursor+=1
            trace=next(traces)
            if mapping is not None:
                assert sha256(trace).hexdigest()==m['traceHash']
            if j not in positions:
                continue
            row,old=json.loads(line),json.loads(trace)
            assert row['split']=='train' and row['parent'] not in source['excludedParents']
            assert all(row[k]==old[k] for k in ('id','parent','writer'))
            assert sha256(body(row['calls'])).hexdigest()==old['labels']
            codes=gold[stops[j]:stops[j+1],2]
            assert [meta['menu']['ops'][k] for k in codes]==[q['type'] for q in row['calls']]+[None]
            legacy = not row.get('sourceOrder')
            assert legacy == bool(row.get('legacyReceipt'))
            index.append(dict(index=j,sceneIndex=i,id=row['id'],family=row['parent'],legacy=legacy,
                              scene=sha256(line).hexdigest(),trace=sha256(trace).hexdigest(),calls=row['calls']))
            if not legacy:
                stream.write(line)
        assert not traces.read(1) and cursor==entry['rows'] and i+1==lock['rows']
    assert [r['index'] for r in index] == list(ids)
    return index


def check_receipt(key, plan):
    folder=patch_dir(key)
    receipt=read(folder/'receipt.json')
    assert receipt['selection']==digest(manifest) and receipt['source']==key
    assert receipt['encoded']+receipt['legacy']==plan['candidateRows']
    for name,token in receipt['files'].items():
        assert digest(folder/name)==token,(key,name)
    return receipt


def build(key, plan, source, target):
    folder = patch_dir(key)
    if folder.exists():
        check_receipt(key,plan)
        return
    folder.parent.mkdir(parents=True,exist_ok=True)
    token = digest(manifest)
    with TemporaryDirectory(dir=folder.parent,prefix=folder.name+'.') as temp:
        pending=Path(temp)/'pack'
        # Source scenes already exist and are pinned by the selection. Only
        # the index, ordered call list and sparse replay are stored a second time.
        scene=Path(temp)/'replay-input.jsonl'
        with scene.open('xb') as stream:
            records=gather(key,plan,source,stream)
        n=sum(not r['legacy'] for r in records)
        save(pending/'indices.jsonl.gz',gzip.compress(b''.join(body(r)+b'\n' for r in records),mtime=0))
        save(pending/'overlap.json',dict(accepted=digest(scene),rows=n,excludeParents=[],source=key,
             sourceOverlap=digest(runs/key/'overlap.json'),selection=token))
        if n:
            sys.path.insert(0,str(here.parent/'fit31'))
            from prepare import prepare
            prepare('input4',scene,pending,joint=True)
            m=read(pending/'input4.json')
            assert m['menu']==target and m['rows']==n and not m['excluded']
            assert digest(pending/'input4.jsonl')==m['trace']
            assert m['encoder']==digest(here.parent/'fit31/encode.mjs')
        assert token==digest(manifest) and implementation()==read(manifest)['implementation']
        files={p.name:digest(p) for p in sorted(pending.iterdir())}
        save(pending/'receipt.json',dict(selection=token,source=key,encoded=n,legacy=len(records)-n,files=files))
        pending.rename(folder)
    print(key,n,'replayed',len(records)-n,'legacy retained',flush=True)


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('action',choices=['select','groups'])
    cli.add_argument('first',type=int,nargs='?',default=0)
    cli.add_argument('stride',type=int,nargs='?',default=1)
    args=cli.parse_args()
    source=read(base)
    product=Product(read(directory/'menu.json'),declarations())
    if args.action=='select':
        report=selection(source,product)
        save(manifest,report)
        print(report['selected'],report['totals'],digest(manifest),flush=True)
        return
    os.environ.update(WEBMEET_ACK='1',WEBMEET_NOMINAL_SPANS='1',WEBMEET_ORDERED='1',WEBMEET_TARGETS='1',
                      WEBMEET_COMPOSE_KNOWLEDGE='1',WEBMEET_ENDPOINTS='0',WEBMEET_SEGMENTS='0',
                      WEBMEET_CIRCUIT_REPLAY='0')
    assert not os.environ.get('RELABEL54')
    packs=read_selection()['packs']
    for key in group(packs,args.first,args.stride):
        build(key,packs[key],source,product.target)


if __name__=='__main__':
    main()
