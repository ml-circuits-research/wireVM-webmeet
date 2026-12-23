"""Build and verify training-only naming supervision against frozen edge features."""
from argparse import ArgumentParser
from collections import Counter
import gzip
from io import BytesIO
import json
from pathlib import Path
import sys

import numpy as np

here = Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0, str(here.parent))
from bindings141.audit import cohort, inventory, merge, physical, save
from bindings141.labels import ADD, FIELDS
from nodes146.index import build, verify
from nodes146.labels import VERSION, extract
from roles103.registry import digest, encode, graded, lineage, read, root, runs, subpath, weights

SCHEDULE = 'c851906817202c3164a23b1f92e63ffc95b5c4407b1707ee84d62dcd2b815c57'
FEATURES = Path('/dev/shm/webmeet-edges143')


def methods():
    files = [here/k for k in ('audit.py','labels.py','index.py')]
    files += [here.parent/k for k in ('bindings141/audit.py','bindings141/labels.py','bindings141/index.py',
                                      'roles103/registry.py','order106/program.py','quantity100/patch.py')]
    return {str(p.relative_to(root)):digest(p) for p in files}


def sources(feature_root):
    records, manifest = inventory(True)
    path = lineage/'sketch127/schedule.json'
    assert digest(path) == SCHEDULE
    schedule = read(path)
    roster = schedule['sources']
    assert list(records) == list(roster) and all(records[k][1] == v for k,v in roster.items())
    assert sum(v['rows'] for v in roster.values()) == schedule['rows']
    feature_methods = None
    for key, (_, _, meta) in records.items():
        proof = read(subpath(feature_root,key)/'proof.json')
        assert proof['version'] == 'directed-occurrences.v1' and proof['key'] == key
        assert all(proof[x] == meta[x] for x in ('packed','coordinates','rows'))
        if feature_methods is None:
            feature_methods = proof['methods']
            assert all(digest(subpath(root,k)) == v for k,v in feature_methods.items())
        assert proof['methods'] == feature_methods
    return records, manifest, feature_methods


def features(root_dir, key, parent, full):
    path = subpath(root_dir,key)
    proof = read(path/'proof.json')
    assert all(proof[k] == parent[k] for k in ('key','rows','packed','coordinates'))
    assert digest(path/'arrays.npz') == proof['cache']
    with np.load(path/'arrays.npz', allow_pickle=False) as z:
        data = {k:z[k] for k in ('addr_ptr','addr','step_ptr','dynamic_ptr','occ_ptr')}
        if full:
            # Copy only the address and interval, discarding lexical neighbours.
            occ = z['occ']
            compact = np.empty(len(occ),dtype=[('index','<u4'),('a','<u4'),('b','<u4')])
            for k in compact.dtype.names:
                compact[k] = occ[k]
            data['occ'] = compact
            del occ
            data['dynamic'] = np.ascontiguousarray(z['dynamic'][:,:5])
    assert data['step_ptr'][-1] == proof['choices'] and data['step_ptr'][0] == 0
    for name,n in [('addr',proof['rows']),('occ',proof['rows']),('dynamic',proof['choices'])]:
        ptr = data[name+'_ptr']
        assert len(ptr) == n+1 and ptr[0] == 0 and (np.diff(ptr)>=0).all()
        assert ptr[-1] == proof['counts'][name]
        if name in data:
            assert len(data[name]) == ptr[-1]
    return data, dict(featureProof=digest(path/'proof.json'), features=proof['cache'])


def check_counts(stats, columns, gold, add):
    rows, nodes, prefixes = (Counter(stats.get(k,{})) for k in ('rows','nodes','prefixes'))
    assert rows['physical'] == len(columns['length'])
    assert nodes['physical'] == nodes['scorable']+nodes['unscorable'] == int((gold[:,2]==add).sum())
    assert nodes['accepted'] >= nodes['exact'] >= nodes['scorable'] == len(columns['initial'])
    assert prefixes['physical'] == len(gold)
    assert prefixes['positives'] == len(columns['cells'])
    assert prefixes['safeForNegatives'] == int(columns['safe_negative'].sum())
    assert prefixes['safeEmpty'] + prefixes['safeOccupied'] == prefixes['safeForNegatives']
    assert nodes['physical'] == sum(stats.get('primary',{}).values())
    assert nodes['unscorable'] == int(columns['unknown'][columns['steps'][:-1]].sum())


def process(folder, feature_root, key, data, signature, existing=None):
    path, coords, menu, pin = physical(key, data, signature)
    mass = weights(key, data[1])
    target = subpath(folder,key)
    feature, hashes = features(feature_root,key,pin,existing is None)
    pin.update(hashes)
    add = menu['ops'].index(ADD)
    with np.load(path/'input4.npz',allow_pickle=False) as z:
        keys = FIELDS if existing is None else ('gold','mask','dev')
        a = {k:z[k] for k in keys if k in z}
    assert len(a['dev']) == pin['rows'] and not a['dev'].any()
    gold = a['gold']
    opmask = a.get('mask',np.ones(len(gold),bool)) > 0
    pin.update(decisions=len(gold),zeroWeight=int((mass==0).sum()))
    if existing is None:
        active,_ = graded(a,mass)
        raw = BytesIO()
        with gzip.open(coords,'rb') as orders, gzip.GzipFile(fileobj=raw, mode='wb',mtime=0,compresslevel=4) as proof:
            records = extract(a,menu,map(json.loads,orders),mass,cohort(key)=='pieces')
            columns,stats = build(records,feature,lambda r:proof.write(encode(r)+b'\n'))
    else:
        assert all(existing[k]==v for k,v in pin.items())
        assert digest(target/'nodes.npz') == existing['cache']
        assert digest(target/'proof.jsonl.gz') == existing['proof']
        active = (opmask|(gold[:,3:]>=0).any(axis=1))&(mass[gold[:,0]]>0)
        with np.load(target/'nodes.npz',allow_pickle=False) as z:
            columns = {k:z[k] for k in z}
        stats = existing['stats']
    verify(columns,feature,gold,menu['constants'],add,active,opmask)
    check_counts(stats,columns,gold,add)
    if existing is not None:
        return
    stream = BytesIO()
    np.savez_compressed(stream,**columns)
    return dict(pin,cache=save(target/'nodes.npz',stream.getbuffer()),
                proof=save(target/'proof.jsonl.gz',raw.getbuffer()),stats=stats)


def main():
    cli = ArgumentParser(description=__doc__)
    cli.add_argument('tag')
    cli.add_argument('worker',help='zero-based worker index or collect')
    cli.add_argument('workers',type=int)
    cli.add_argument('--features',default='a',help='Registered edges143 cache tag')
    args = cli.parse_args()
    if not __debug__ or not args.tag.isalnum() or not args.features.isalnum():
        cli.error('Checks must be active and tags alphanumeric')
    folder = runs/'nodes146'/args.tag
    feature_root = FEATURES/args.features
    records, manifest, feature_methods = sources(feature_root)
    keys = list(records)
    n = args.workers
    assert 0 < n <= len(keys)
    meta = dict(version=VERSION,schedule=SCHEDULE,sources=manifest,workers=n,methods=methods(),
                features=args.features,featureMethods=feature_methods)
    if args.worker != 'collect':
        index = int(args.worker)
        assert 0 <= index < n
        packs = {}
        for key in keys[index::n]:
            receipt = packs[key] = process(folder,feature_root,key,records[key],manifest[records[key][0]])
            print(key,receipt['stats'].get('nodes',{}),receipt['cache'],flush=True)
        assert methods()==meta['methods']
        doc = dict(meta,worker=index,packs=packs)
        print('Worker',save(folder/'workers'/f'{index}.json',encode(doc)+b'\n'))
        return
    workers,entries = {},{}
    for index in range(n):
        path = folder/'workers'/f'{index}.json'
        doc = read(path)
        batch = doc.pop('packs')
        assert doc == dict(meta,worker=index) and list(batch)==keys[index::n]
        workers[str(index)] = digest(path)
        entries.update(batch)
    assert entries.keys()==records.keys()
    packs = {k:entries[k] for k in keys}
    for key, entry in packs.items():
        process(folder,feature_root,key,records[key],manifest[records[key][0]],existing=entry)
    assert methods()==meta['methods']
    counts = merge(packs)
    for group,item in manifest.items():
        assert counts[group]['rows']['physical']==item['rows']
    for group,tallies in counts.items():
        print(group,tallies.get('nodes',{}),tallies.get('primary',{}),tallies['prefixes'],flush=True)
    doc = dict(meta,parts=workers,packs=packs,counts=counts)
    print('Manifest',save(folder/'manifest.json',encode(doc)+b'\n'))


if __name__=='__main__':
    main()
