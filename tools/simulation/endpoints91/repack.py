"""Select every ordered find/arrow group in blend86. Encode only those rows.

Run select once before dispatching groups I N via pworker. All shards reuse
the single frozen selection, independent of completion order. The source
scene, previous training traces and weighted schedule remain untouched.
"""
import argparse
from collections import Counter
from hashlib import sha256
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import numpy as np

from endpoint_product import Product, declarations, digest, here, lineage, root, inventory

load = inventory.load
base = lineage/'blend86/schedule.json'
stage = lineage/'endpoints91'
runs = root/'runs'
manifest = stage/'selection.json'
find, arrow = 'tool.draw-find','tool.draw-arrow'


def body(row):
    return json.dumps(row,ensure_ascii=False,separators=(',',':')).encode()


def save(path, obj):
    raw = obj if isinstance(obj,bytes) else (json.dumps(obj,indent=2)+'\n').encode()
    path.parent.mkdir(parents=True,exist_ok=True)
    if not path.exists():
        with path.open('xb') as stream:
            stream.write(raw)
    assert path.read_bytes() == raw, path


def implementation():
    files = [here/'menu.mjs',here/'repack.py',here.parent/'connect87/relabel.mjs',
             here.parent/'fit31/prepare.py',here.parent/'fit31/encode.mjs',
             root/'tools/context/encode.mjs',root/'tools/context/fit.py',
             root/'wireVMTools/diagram/endpoint-menu.mjs',root/'wireVMTools/profiling/sequence.mjs',
             root/'wireVMTools/diagram/draw.mjs',*sorted((root/'wireVMTools/diagram/parameters').glob('*.mjs'))]
    return {p.relative_to(root).as_posix():digest(p) for p in files}


def patch_dir(key):
    return runs/'endpoints91/patches'/Path(key).name


def destination(key):
    assert key.startswith('mass38/')
    return 'mass38/endpoints91-'+Path(key).name


def candidates(gold, menu):
    """The last preceding lookup is necessary in both accepted contractions."""
    ops = gold[:,2]
    f,a = (menu['ops'].index(op) for op in (find,arrow))
    assert not len(ops) or ops[-1]==0
    eligible = (ops == a) & (np.roll(ops,1) == f)
    double = eligible & (np.roll(ops,2) == f)
    ids = np.unique(gold[eligible,0])
    return ids,dict(arrows=int((ops==a).sum()),adjacent=int(eligible.sum()),pairs=int(double.sum()),
                    singles=int((eligible & ~double).sum()),candidateRows=len(ids))


def selection(parent, product):
    assert parent['stage']=='blend86' and parent['menu']==product.base_digest
    assert digest(base)==load(base.with_name('inventory.json'))['schedule']
    packs, totals = {},Counter()
    for key,entry in parent['sources'].items():
        path = runs/key
        meta = load(path/'input4.json')
        assert product.header(meta['menu'])=='original'
        assert meta['trace']==entry['trace'] and entry['rows']==meta['rows']
        with np.load(path/'input4.npz',allow_pickle=False) as z:
            gold=z['gold']
            ids,counts=candidates(gold,meta['menu'])
            assert len(z['lens'])==entry['rows'] and not z['dev'].any()
            if len(ids) and 'accepted' in entry:
                assert 'mask' not in z, ('Ordered pack unexpectedly masked',key)
        proof=dict(**counts,rows=entry['rows'],header=digest(path/'input4.json'),
                   gold=sha256(gold.tobytes()).hexdigest(),selected=False)
        if len(ids) and 'accepted' in entry:
            location = meta.get('selection',{}).get('scene',Path(key).name+'/scene.jsonl')
            assert (runs/location).is_file() and entry['accepted']==meta['accepted']
            assert entry.get('packed') and meta['overlap']==digest(path/'overlap.json')
            proof.update(selected=True,scene=location,sceneHash=entry['accepted'],dest=destination(key),
                         indices=sha256(ids.astype('<i8').tobytes()).hexdigest())
            totals['candidateArrowsWithScene']+=counts['adjacent']
            totals['candidateRowsWithScene']+=len(ids)
        elif len(ids):
            proof['reason']='No pinned ordered scene in the source selection'
            totals['candidateArrowsWithoutScene']+=counts['adjacent']
        packs[key]=proof
        totals.update(counts)
    selected = [q['dest'] for q in packs.values() if q['selected']]
    assert len(set(selected))==len(selected)
    return dict(source=digest(base),menu=product.base_digest,endpointMenu=digest(stage/'menu.json'),
                endpointDigest=product.endpoint_digest,implementation=implementation(),totals=totals,
                packs=packs,selected=len(selected))


def read_selection():
    s=load(manifest)
    assert s['source']==digest(base) and s['endpointMenu']==digest(stage/'menu.json')
    assert s['implementation']==implementation(), 'The selected encoder implementation changed'
    return s


def chosen(key, proof, parent):
    """Return source-indexed row bytes for candidate scenes in the actual split."""
    path=runs/key
    meta=load(path/'input4.json')
    entry=parent['sources'][key]
    assert digest(path/'input4.json')==proof['header']
    assert digest(path/'input4.jsonl')==entry['trace']==meta['trace']
    assert digest(path/'input4.npz')==entry['packed']
    assert digest(path/'overlap.json')==meta['overlap']
    with np.load(path/'input4.npz',allow_pickle=False) as z:
        gold=z['gold']
        assert sha256(gold.tobytes()).hexdigest()==proof['gold']
        ids,counts=candidates(gold,meta['menu'])
        assert sha256(ids.astype('<i8').tobytes()).hexdigest()==proof['indices']
    wanted=set(map(int,ids))
    scene=runs/proof['scene']
    lock=load(path/'overlap.json')
    assert digest(scene)==proof['sceneHash']==lock['accepted']
    blocked=set(lock['excludeParents'])
    mapping=None
    if 'selection' in meta:
        indices=path/'source-indices.jsonl'
        assert digest(indices)==meta['selection']['mapping']
        mapping=list(map(json.loads,indices.read_bytes().splitlines()))
        assert len(mapping)==lock['rows']
    raw,indices,legacy=bytearray(),[],[]
    cursor=0
    stops=np.r_[0,np.flatnonzero(np.diff(gold[:,0]))+1,len(gold)]
    with scene.open('rb') as stream,(path/'input4.jsonl').open('rb') as traces:
        for i,line in enumerate(stream):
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
            if j not in wanted:
                continue
            row,old=json.loads(line),json.loads(trace)
            assert row['split']=='train' and row['parent'] not in parent['excludedParents']
            assert all(row[k]==old[k] for k in ('id','parent','writer'))
            assert sha256(body(row['calls'])).hexdigest()==old['labels']
            codes=gold[stops[j]:stops[j+1],2]
            assert [meta['menu']['ops'][k] for k in codes]==[q['type'] for q in row['calls']]+[None]
            record=dict(index=j,sceneIndex=i,id=row['id'],family=row['parent'],
                        scene=sha256(line).hexdigest(),trace=sha256(trace).hexdigest())
            if not row.get('sourceOrder'):
                assert row['legacyReceipt']
                legacy.append(record)
                continue
            raw.extend(line)
            indices.append(record)
        assert not traces.read(1) and cursor==entry['rows'] and i+1==lock['rows']
    assert len(indices)+len(legacy)==counts['candidateRows']
    return bytes(raw),indices,legacy


def build(key, proof, parent, wanted):
    """Publish the sparse replay atomically so interrupted shards can resume."""
    folder=patch_dir(key)
    token=digest(manifest)
    if folder.exists():
        data=load(folder/'receipt.json')
        assert data['selection']==token and data['source']==key
        assert all(digest(folder/k)==h for k,h in data['files'].items())
        return
    selected,indices,legacy=chosen(key,proof,parent)
    folder.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=folder.parent,prefix=folder.name+'.') as temporary:
        pending=Path(temporary)/'patch'
        scene=pending/'scene.jsonl'
        save(scene,selected)
        save(pending/'indices.json',dict(source=key,indices=indices,legacy=legacy))
        save(pending/'overlap.json',dict(accepted=digest(scene),rows=len(indices),excludeParents=[],
             source=key,sourceOverlap=digest(runs/key/'overlap.json'),selection=token))
        if indices:
            # The caller dispatches this entry point through pworker.
            sys.path.insert(0,str(here.parent/'fit31'))
            from prepare import prepare
            prepare('input4',scene,pending,joint=True)
            m=load(pending/'input4.json')
            assert m['menu']==wanted and m['rows']==len(indices)
            assert not m['excluded'] and digest(pending/'input4.jsonl')==m['trace']
            assert m['encoder']==digest(here.parent/'fit31/encode.mjs')
        assert token==digest(manifest) and implementation()==load(manifest)['implementation']
        files={p.name:digest(p) for p in sorted(pending.iterdir())}
        save(pending/'receipt.json',dict(selection=token,source=key,encoded=len(indices),legacy=len(legacy),files=files))
        pending.rename(folder)
    print(key,len(indices),'replayed',len(legacy),'legacy retained',flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=['select','groups'])
    parser.add_argument('first',type=int,nargs='?',default=0)
    parser.add_argument('stride',type=int,nargs='?',default=1)
    args=parser.parse_args()
    parent=load(base)
    product=Product(load(stage/'menu.json'),declarations())
    if args.action=='select':
        report=selection(parent,product)
        save(manifest,report)
        print('endpoints91',report['selected'],dict(report['totals']),digest(manifest),flush=True)
        return
    assert 0<=args.first<args.stride
    os.environ.update(WEBMEET_ACK='1',WEBMEET_NOMINAL_SPANS='1',WEBMEET_ORDERED='1',
                      WEBMEET_ENDPOINTS='1',WEBMEET_COMPOSE_KNOWLEDGE='1',
                      WEBMEET_SEGMENTS='0',WEBMEET_CIRCUIT_REPLAY='0')
    assert not os.environ.get('RELABEL54')
    accepted=read_selection()['packs']
    keys=sorted((k for k,p in accepted.items() if p['selected']),key=lambda k:-accepted[k]['candidateRows'])
    for key in keys[args.first::args.stride]:
        build(key,accepted[key],parent,product.target)


if __name__=='__main__':
    main()
