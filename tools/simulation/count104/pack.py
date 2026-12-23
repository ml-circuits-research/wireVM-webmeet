"""Prepare and verify one input4 row per completely witnessed train-family message."""
import argparse
from base64 import b64decode
from collections import Counter
import gzip
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import numpy as np

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from clauses99.pack import encode as encode_joint, pinned_code, verify_row
from count104.collect import (assets, assigned, blend, campaigns, checked, collect, collection, control_hash,
                              digest, document, fold, here, menu_digest, out, overlay_digest, plan_manifest, read,
                              root, runs, sha, shards, source, stage, verify_files, work, writer_manifest)
from quantity100.overlay import codec, contract
from quantity100.patch import boundaries, refs, role, live_role, seed

packs = out / 'packs.json'


def pins():
    files = [here / k for k in ('collect.py', 'pack.py')]
    files += [here.parent / k for k in ('clauses99/collect.py', 'pairs96/collect.py', 'openings86/blend.py',
                                       'contrasts74/schedule.py', 'quantity100/training.py', 'quantity100/overlay.py',
                                       'quantity100/patch.py', 'quantity100/symbols.mjs', 'quantity100/adapter.py')]
    return {**pinned_code(), **{p.relative_to(root).as_posix(): digest(p) for p in files}}


def inputs():
    base, header = assets()
    record = read(collection)
    assert record['stage'] == stage and record['probe'] is None and record['forced'] and not record['policyInference']
    assert record['control'] == control_hash and record['reader'] == base['reader'] and record['menu'] == base['menu']
    assert record['source'] == digest(here / 'collect.py')
    assert record['quantity'] == dict(menu=menu_digest, overlay=overlay_digest)
    assert record['plans'] == plan_manifest == digest(source / 'manifest.json')
    assert record['writers'] == writer_manifest == digest(source / 'writers.json')
    assert record['attempts'] == 3000 and len(record['packets']) == 30
    assert tuple(record['shards']) == shards
    verify_files(root, record['tools'])
    for i, q in enumerate(record['packets']):
        assert q['part'] == i
        assert digest(source / f'replay/part-{i}.json') == q['header']
        assert digest(source / f'replay/part-{i}.jsonl.gz') == q['compressed']
        path = assigned / campaigns[i%3]
        assert digest(path / f'part-{i//3}.jsonl') == q['file']
        assert digest(path / f'sent-{i//3}.json') == q['claim']
    return record, header


def lock_for(record, location, shard):
    assert digest(location / 'overlap.json') == record['overlap']
    assert digest(location / 'ledger.jsonl.gz') == record['ledger']
    spec = record['shards'][shard]
    lock = read(location / 'overlap.json')
    assert set(record['excludedParents']) == set(lock['prior']) | set(lock['excludeParents'])
    return dict(rows=spec['rows'], accepted=spec['accepted'], alreadyFiltered=True, reader=record['reader'],
                development={'cases/'+k: v for k, v in lock['files'].items()},
                excludeParents=sorted(set(record['excludedParents'] + record['developmentParents'])),
                familyAudit=record['overlap'], ledger=record['ledger'], quantity=record['quantity'],
                collection=digest(collection if record['probe'] is None else location / 'collection.json'))


def encode(scene, path, lock):
    os.environ['WEBMEET_QUANTITY_INPUT'] = '1'
    os.environ['WEBMEET_COMMITTED_HISTORY'] = '1'
    encode_joint(scene, path, lock)


def numeric_edges(a, start, first, positions, trace, physical, header, vectors):
    # The SOP codec of the frozen overlay independently recomputes all
    # occurrences. The actual packed graph must point to their exact slots.
    n, choices = physical
    classes, c = header['menu']['classes'], header['menu']['constants']
    w = a['wire'][start:start+first]
    stop = first-len(choices)
    assert stop >= n > 0
    live = classes.index('profile.live-source')
    assert (a['types'][w[stop-n:stop]] == live).all()
    num = classes.index('vm.num')
    assert (a['types'][w[stop:]] == num).all() and not (a['types'][w[:stop]] == num).any()
    for j, (q, opt) in enumerate(zip(choices, trace['numbers'], strict=True)):
        assert all(q[key] == val for key, val in opt['proof'].items())
        assert q['id'] == opt['pointer'] and c+stop+j == opt['address']
        assert 0 <= q['owner'] < n
        link, = refs(a, w[stop-n+q['owner']])
        anchor, kind = link
        assert kind == live_role and c <= anchor < c+stop-n
        owner = w[anchor-c]
        assert a['atoms'][positions[owner], 1] == seed('vsyntax.nominal')
        offset = 3+2*q['slot']
        assert offset < a['sizes'][owner]
        assert a['atoms'][positions[owner]+offset].tolist() == [q['slotRole'], q['slotValue']]
        assert q['slotValue'] == seed('v'+opt['text'])
        symbol = w[stop+j]
        assert refs(a, symbol).tolist() == [[anchor, role]]
        raw = vectors[str(q['quantity'])]
        features = np.asarray(raw['features'], dtype=np.uint32)
        begin = positions[symbol]
        end = begin+a['sizes'][symbol]
        assert np.array_equal(a['atoms'][begin:end], features[:, :2])
        assert np.array_equal(a['terms'][begin:end], features[:, 2])
        assert np.array_equal(a['vectors'][symbol], np.frombuffer(b64decode(raw['vector']), dtype='i1'))


def inspect(scene, path, record, header, location, shard):
    lock = lock_for(record, location, shard)
    assert digest(scene) == lock['accepted'] and read(path / 'overlap.json') == lock
    menu = {k:v for k, v in header['menu'].items() if k != 'classes'}
    meta, gold, stops = blend.packed(path, menu)
    assert meta['rows'] == lock['rows'] and meta['accepted'] == lock['accepted'] and not meta['withHistory']
    assert meta['encoder'] == digest(here.parent / 'fit31/encode.mjs')
    classes, c, catalog = header['menu']['classes'], menu['constants'], header['catalog']
    assert c == len(catalog)
    with gzip.open(location / 'ledger.jsonl.gz') as stream:
        ledger = {d['id']:d for d in map(json.loads, stream)}
    assert len(ledger) == record['attempts']
    with np.load(path / 'input4.npz', allow_pickle=False) as data:
        a = dict(data)
    start, pointers = boundaries(a)
    assert np.array_equal(stops, pointers)
    pos = np.cumsum(a['sizes']) - a['sizes']
    rows = list(blend.lines(scene))
    with codec() as (fresh, send):
        assert fresh == header
        readings = []
        for i in range(0,len(rows),100):
            readings.extend(send([r['syntax'] for r in rows[i:i+100]]))
        vectors = send(None)
    kinds, writers, ops, bound, families = (Counter() for _ in range(5))
    options = paired = 0
    for i, (row, audit, reading) in enumerate(zip(rows, blend.lines(path / 'input4.jsonl'), readings, strict=True)):
        assert row['parent'] not in lock['excludeParents'] and fold(row['parent']) == 'train'
        proof = ledger[row['situation']]
        assert proof['verified']['whole'] and proof['role'] == 'train'
        assert all(proof[k] == row[k] for k in ('parent','writer','receipt','program','packet'))
        assert proof['index'] == row['packetIndex']
        steps = gold[stops[i]:stops[i+1]]
        ops.update(verify_row(row,audit,steps,menu,[]))
        assert a['memory'][i] == audit['context']['world']
        numeric_edges(a, start[i], int(steps[0,1]), pos, proof, reading, header, vectors)
        options += len(proof['numbers'])
        paired += int(len(proof['numbers'])>1)
        for j, (idx, limit, op, *args) in enumerate(steps):
            assert i == idx and 0 <= limit < a['lens'][i]
            fields = menu['slots'][op]
            assert all(k==-1 for k in args[len(fields):])
            for s, address in enumerate(args[:len(fields)]):
                assert 0 <= address < c+limit
                if address < c:
                    typ = classes.index(catalog[address]['type'])
                else:
                    symbol = a['wire'][start[i]+address-c]
                    typ = a['types'][symbol]
                assert menu['domain'][op][s][typ]
                if menu['ops'][op] != 'tool.draw-node':
                    continue
                b = proof['bindings'][j]
                assert b['address'] == address and address >= c and b['goal'] == j
                assert b['type'] == classes[typ] == b['wire']['type']
                assert b['pointer'] == b['wire']['id'] == row['calls'][j]['args']['name']
                bound[b['type']] += 1
                if b['type']=='vm.value':
                    label, = [v for k, _, v in b['wire']['slots'] if k=='text']
                    assert a['atoms'][pos[symbol]+3,1] == seed('v'+label)
                else:
                    assert b['type']=='vm.num' and proof['kind']=='count'
                    chosen, = [t for t in proof['numbers'] if t['address']==address]
                    assert chosen['pointer']==b['pointer'] and chosen['plannedRoles']==['quantity']
        writers[row['writer']] += 1
        families[row['parent']] += 1
        kinds[proof['kind']] += 1
    assert bound['vm.num'] == kinds['count']
    assert bound.total() == ops['tool.draw-node'] and kinds['remark'] == ops['tool.dialog-reply']
    assert ops['STOP'] == meta['rows'] and ops.total() == meta['decisions']
    assert len(families) == meta['parents'] == record['shards'][shard]['families'] and writers == meta['writer']
    entry = dict(rows=meta['rows'],trace=meta['trace'],accepted=meta['accepted'],packed=digest(path / 'input4.npz'),
                 overlap=meta['overlap'],metadata=digest(path / 'input4.json'),encoder=meta['encoder'],
                 writer=stage,zone=stage)
    return dict(key='mass38/'+shard, entry=entry, families=families, writers=writers, classes=kinds, bound=bound,
                operations=ops, options=options, multiple=paired, collection=lock['collection'], implementation=pins())


def group(shard, record, header):
    before = pins()
    dest = runs / 'mass38' / shard
    assert not dest.exists()
    scene = runs / shard / 'scene.jsonl'
    with TemporaryDirectory(dir=dest.parent) as tmp:
        path = Path(tmp) / 'pack'
        encode(scene, path, lock_for(record,work,shard))
        proof = inspect(scene,path,record,header,work,shard)
        assert proof['implementation'] == before
        checked(path / 'proof.json',document(proof))
        path.rename(dest)
    print('Verified',shard,proof['classes'],proof['bound'],flush=True)


def probe(part, replay, tag):
    assert 0 <= part < 30 and tag.isalnum()
    assert replay=='replay' or (replay.startswith('probe-') and replay[6:].replace('-', '').isalnum())
    path = source / replay if replay=='replay' else work / replay
    home = work / f'pack-{part}-{tag}'
    home.mkdir(parents=True)
    before = pins()
    checked(home/'start.json',document(before))
    record = collect(probe=part,location=home,folder=path)
    _, header = assets()
    scene = home/'whole.jsonl'
    encode(scene,home/'pack',lock_for(record,home,'whole'))
    proof = inspect(scene,home/'pack',record,header,home,'whole')
    assert proof['implementation'] == before
    checked(home/'proof.json',document(proof))
    print('Verified probe',part,proof['classes'],proof['operations'],proof['bound'],flush=True)


def verify(check):
    collect(check=True)
    record, header = inputs()
    sources, files, families = {}, {}, {}
    tables = {k:Counter() for k in ('operations','writers','classes','bound')}
    options = multiple = 0
    for shard in shards:
        path = runs / 'mass38' / shard
        proof = inspect(runs/shard/'scene.jsonl',path,record,header,work,shard)
        assert read(path/'proof.json') == proof
        key = proof['key']
        sources[key] = proof['entry']
        files[key] = digest(path/'proof.json')
        assert not set(proof['families']) & set(families)
        families.update(proof['families'])
        for k in tables:
            tables[k].update(proof[k])
        options += proof['options']
        multiple += proof['multiple']
    assert not set(families).intersection(record['excludedParents'] + record['developmentParents'])
    rows = sum(p['rows'] for p in sources.values())
    assert rows == tables['operations']['STOP'] == sum(families.values()) == record['counts']['train']['whole']
    assert tables['classes'].total() == tables['writers'].total() == rows
    retained = record['counts']['train']
    assert options == retained['wholeOptions'] and multiple == retained['wholeMultiple']
    assert all(n == record['byType']['train/'+kind]['whole'] for kind, n in tables['classes'].items())
    stats = dict(attempts=record['attempts'],verified=record['counts']['all']['whole'],retained=rows,turns=rows,
                 families=len(families),withHistory=0,decisions=tables['operations'].total(),
                 options=options,multiple=multiple,pairAvailable=retained['wholePairs'],**tables)
    summary = dict(stage=stage,source=stage,zone=stage,control=control_hash,reader=record['reader'],menu=record['menu'],
                   quantity=record['quantity'],contract=contract,collection=digest(collection),coverage=record['ledger'],
                   sources=sources,proofs=files,operations=tables['operations'],families=dict(sorted(families.items())),
                   summary=stats,rows=rows,decisions=stats['decisions'],packing=pins(),excludedParents=record['excludedParents'],
                   developmentParents=record['developmentParents'],inheritedTrainingRows=record['inheritedTrainingRows'],
                   publicHits=record['publicHits'],internalOverlap=record['internalOverlap'])
    token = checked(packs,document(summary),check)
    print('Verified',stats,token,flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='action',required=True)
    sample = commands.add_parser('probe')
    sample.add_argument('part',type=int)
    sample.add_argument('--replay',default='replay')
    sample.add_argument('--tag',required=True)
    commands.add_parser('collect')
    build = commands.add_parser('groups')
    build.add_argument('first',type=int,nargs='?',default=0)
    build.add_argument('stride',type=int,nargs='?',default=1)
    commands.add_parser('check').add_argument('--verify',action='store_true')
    args = parser.parse_args()
    if args.action == 'probe':
        probe(args.part,args.replay,args.tag)
    elif args.action == 'collect':
        collect()
    elif args.action == 'groups':
        assert 0 <= args.first < args.stride <= len(shards)
        record, header = inputs()
        for shard in shards[args.first::args.stride]:
            group(shard,record,header)
    else:
        verify(args.verify)
