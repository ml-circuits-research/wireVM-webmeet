"""Enumerate arrow training targets from signed physical packs. CPU only."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import sys

import numpy as np

here = Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0, str(here.parent))
from bindings141.index import build, verify
from bindings141.labels import ARROW, FIELDS, VERSION, extract
from roles103.registry import digest, encode, graded, lineage, read, root, runs, subpath, weights

coordinates = runs/'spans132/a'
receipts = dict(paths100='a04c4175d2e73f6dc3804d7051e892085a5e3c7820c0cbe4cc8701f0195e58a7',
                sketch127='a4fc3856db7e56e2a5120aa506b914bc88f59ad6cb8653904f21a762cea04e04')


def methods():
    paths = [here/k for k in ('audit.py', 'labels.py', 'index.py')]
    paths += [here.parent/k for k in ('roles103/registry.py', 'order106/program.py', 'quantity100/patch.py')]
    return {p.relative_to(root).as_posix():digest(p) for p in paths}


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    checksum = sha256(data).hexdigest()
    if path.is_file():
        assert digest(path) == checksum, ('Frozen file differs', path)
    else:
        with path.open('xb') as out:
            out.write(data)
    return checksum


def inventory(sketch):
    """Only registered inputs. The optional opening cohort is disjoint by physical key."""
    index, manifests = {}, {}
    for name in ('paths100', 'sketch127') if sketch else ('paths100',):
        path = coordinates/(name+'.json')
        assert digest(path) == receipts[name]
        data = read(path)
        assert data['scope'] == name and data['version'] == 'spans132.order.v1'
        assert all(digest(subpath(root, k)) == v for k, v in data['code'].items())
        target = lineage/name/('schedule.json' if name == 'paths100' else 'packs.json')
        assert digest(target) == data['selection']
        selection = read(target)
        assert selection['stage'] == name and selection['rows'] == data['rows']
        if name == 'sketch127':
            assert selection['control'] == manifests['paths100']['selection']
        entries = selection['sources']
        assert list(entries) == list(data['packs'])
        assert sum(e['rows'] for e in entries.values()) == data['rows']
        manifests[name] = dict(source=receipts[name], selection=data['selection'], rows=data['rows'],
                               packs=len(entries), menu=data['menu'])
        for key, entry in entries.items():
            coordinates_entry = data['packs'][key]
            assert key not in index and coordinates_entry['file'] == key+'/positions.jsonl.gz'
            assert all(coordinates_entry[f] == entry[f] for f in ('rows','trace'))
            for what, ref in (('packed','packed'), ('metadata','header')):
                assert what not in entry or entry[what] == coordinates_entry[ref]
            index[key] = (name, entry, coordinates_entry)
    return index, manifests


def physical(key, data, signature):
    group, entry, meta = data
    folder = subpath(runs, key)
    cache = subpath(coordinates, meta['file'])
    assert digest(cache) == meta['coordinates']
    assert digest(folder/'input4.npz') == meta['packed']
    assert digest(folder/'input4.json') == meta['header']
    assert digest(folder/'input4.jsonl') == meta['trace']
    header = read(folder/'input4.json')
    assert header['rows'] == entry['rows'] and header['trace'] == entry['trace']
    assert header['input'] == 'input4'
    menu = header['menu']
    assert sha256(json.dumps(menu, sort_keys=True).encode()).hexdigest() == signature['menu']
    pin = dict(group=group, key=key, rows=entry['rows'], trace=meta['trace'], header=meta['header'],
               packed=meta['packed'], coordinates=meta['coordinates'], weights=entry.get('weights'))
    return folder, cache, menu, pin


def check_census(stats, columns, decisions, arrows):
    rows, tally, prefixes = (Counter(stats.get(k, {})) for k in ('rows', 'arrows', 'prefixes'))
    assert rows['physical'] == len(columns['length'])
    assert rows['withArrow'] == rows['allScorable'] + rows['mixed'] + rows['allUnscorable']
    assert prefixes['physical'] == decisions
    assert prefixes['scorablePairs'] == len(columns['pairs'])
    assert prefixes['unscorableArrows'] == int(columns['unknown'].sum())
    assert tally['physical'] == arrows == tally['scorable']+tally['unscorable']
    assert tally['scorable'] == len(columns['initial'])
    assert tally['unscorable'] == int(columns['unknown'][columns['steps'][:-1]].sum())
    for label in ('status','address','primary','alternatives'):
        assert sum(stats.get(label, {}).values()) == arrows
    assert sum(stats.get('sources', {}).values()) == tally['scorable']


def produce(folder, key, data, signature):
    path, cache, menu, pin = physical(key, data, signature)
    mass = weights(key, data[1])
    with np.load(path/'input4.npz', allow_pickle=False) as z:
        arrays = {k:z[k] for k in FIELDS if k in z}
    assert len(arrays['dev']) == pin['rows'] and not arrays['dev'].any()
    code = menu['ops'].index(ARROW)
    active, _ = graded(arrays, mass)
    gold = arrays['gold']
    operation = arrays.get('mask', np.ones(len(gold), dtype=bool)) > 0
    records = BytesIO()
    with gzip.open(cache, 'rb') as order, gzip.GzipFile(fileobj=records, mode='wb', mtime=0, compresslevel=4) as proof:
        items = extract(arrays, menu, map(json.loads, order), mass)
        columns, stats = build(items, lambda r: proof.write(encode(r)+b'\n'))
    verify(columns, gold, menu['constants'], code, active, operation)
    arcs = int(np.count_nonzero(gold[:, 2] == code))
    check_census(stats, columns, len(gold), arcs)
    output = subpath(folder, key)
    stream = BytesIO()
    np.savez_compressed(stream, **columns)
    packed = save(output/'relations.npz', stream.getbuffer())
    evidence = save(output/'proof.jsonl.gz', records.getbuffer())
    return dict(pin, decisions=len(gold), arrows=arcs, cache=packed, proof=evidence,
                zeroWeight=int(np.count_nonzero(mass == 0)), stats=stats)


def worker(folder, selected, records, manifest, metadata):
    packs = {}
    for key in selected:
        group = records[key][0]
        p = packs[key] = produce(folder, key, records[key], manifest[group])
        print(key, p['rows'], p['decisions'], p['stats'].get('arrows', {}), p['cache'], flush=True)
    assert methods() == metadata['methods']
    return save(folder/'workers'/f"{metadata['worker']}.json", encode(dict(metadata, packs=packs))+b'\n')


def check_existing(folder, key, data, signature, saved):
    """Reopen the index and compare every prefix with its signed gold and initial rows."""
    path, _, menu, pin = physical(key, data, signature)
    assert all(saved[k] == v for k, v in pin.items())
    output = subpath(folder, key)
    assert digest(output/'relations.npz') == saved['cache']
    assert digest(output/'proof.jsonl.gz') == saved['proof']
    with np.load(output/'relations.npz', allow_pickle=False) as src:
        columns = {k:src[k] for k in src}
    with np.load(path/'input4.npz', allow_pickle=False) as raw:
        assert not raw['dev'].any()
        gold = raw['gold']
        opmask = raw['mask'] > 0 if 'mask' in raw else np.ones(len(gold), dtype=bool)
    code = menu['ops'].index(ARROW)
    mass = weights(key, data[1])
    active = (opmask | (gold[:, 3:] >= 0).any(axis=1)) & (mass[gold[:, 0]] > 0)
    verify(columns, gold, menu['constants'], code, active, opmask)
    assert saved['decisions'] == len(gold) and saved['arrows'] == int(np.count_nonzero(gold[:, 2] == code))
    check_census(saved['stats'], columns, len(gold), saved['arrows'])


def cohort(key):
    for prefix, name in [('paths100-whole-', 'whole'), ('paths100-pieces-', 'pieces'),
                         ('sketch127-', 'newSketch')]:
        if key.startswith('mass38/'+prefix):
            return name
    return 'inherited'


def merge(packs):
    stats = defaultdict(lambda: defaultdict(Counter))
    for key, item in packs.items():
        scopes = [item['group'], cohort(key)]
        if any(p['group'] == 'sketch127' for p in packs.values()):
            scopes.append('pathsWithSketch')
        for name in scopes:
            for metric, counts in item['stats'].items():
                stats[name][metric].update(counts)
    return {name:dict(group) for name, group in stats.items()}


def collect(folder, records, manifest, metadata):
    parts, entries = {}, {}
    keys = list(records)
    n = metadata['workers']
    for worker_id in range(n):
        file = folder/'workers'/f'{worker_id}.json'
        info = read(file)
        batch = info.pop('packs')
        assert info == dict(metadata, worker=worker_id)
        assert list(batch) == keys[worker_id::n] and not entries.keys() & batch.keys()
        parts[str(worker_id)] = digest(file)
        entries.update(batch)
    packs = {k:entries[k] for k in keys}
    assert entries.keys() == records.keys()
    for key, receipt in packs.items():
        check_existing(folder, key, records[key], manifest[receipt['group']], receipt)
    assert methods() == metadata['methods']
    counts = merge(packs)
    for group, item in manifest.items():
        assert counts[group]['rows']['physical'] == item['rows']
    for group, totals in counts.items():
        print(group, totals.get('arrows', {}), totals.get('primary', {}), totals['prefixes'], flush=True)
    return save(folder/'manifest.json', encode(dict(metadata, parts=parts, packs=packs, counts=counts))+b'\n')


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('tag')
    parser.add_argument('worker', help='zero-based worker index or collect')
    parser.add_argument('workers', type=int)
    parser.add_argument('--sketch', action='store_true', help='Append the five sketch127 training packs')
    args = parser.parse_args()
    assert args.tag.isalnum() and args.workers > 0
    folder = runs/'bindings141'/args.tag
    records, manifest = inventory(args.sketch)
    assert args.workers <= len(records)
    meta = dict(version=VERSION, sources=manifest, workers=args.workers, methods=methods())
    if args.worker == 'collect':
        print('Manifest', collect(folder, records, manifest, meta))
    else:
        i = int(args.worker)
        assert 0 <= i < args.workers
        print('Worker', worker(folder, list(records)[i::args.workers], records, manifest, dict(meta, worker=i)))


if __name__ == '__main__':
    main()
