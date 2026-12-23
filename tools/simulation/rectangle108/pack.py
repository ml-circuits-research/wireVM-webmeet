"""Encode the held-family edit contrast and check every input4 pointer and STOP."""
import argparse
from collections import Counter
import gzip
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import numpy as np

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from clauses99.pack import menu_from_control, verify_row
from paths100.pack import encode, pins as parent_pins, summary
from rectangle108.collect import (assigned, blend, campaigns, checked, collect, collection, control,
                                  control_hash, digest, document, here, logs, out, plan_manifest, read,
                                  root, runs, shard, shards, source, stage, verify_files, work, writer_manifest)


def pins():
    files = [here / k for k in ('collect.py','pack.py')]
    return {**parent_pins(), **{p.relative_to(root).as_posix():digest(p) for p in files}}


def inputs():
    base = read(control)
    assert digest(control) == control_hash
    record = read(collection)
    assert record['stage'] == stage and record['probe'] is None and record['forced'] and not record['policyInference']
    assert record['control'] == control_hash and record['reader'] == base['reader'] and record['menu'] == base['menu']
    assert record['source'] == digest(here / 'collect.py')
    assert record['plans'] == plan_manifest == digest(source / 'manifest.json')
    assert record['writers'] == writer_manifest == digest(source / 'writers.json')
    assert record['attempts'] == 12000 and len(record['packets']) == 120
    assert tuple(record['shards']) == shards
    verify_files(root, record['tools'])
    for i, q in enumerate(record['packets']):
        assert q['part'] == i
        assert digest(source / f'replay/part-{i}.json') == q['header']
        assert digest(source / f'replay/part-{i}.jsonl.gz') == q['compressed']
        path = assigned / campaigns[i%3]
        assert digest(path / f'part-{i//3}.jsonl') == q['file']
        assert digest(path / f'sent-{i//3}.json') == q['claim']
    return record


def lock_for(record, location, shard):
    assert digest(location / 'overlap.json') == record['overlap']
    assert digest(location / 'ledger.jsonl.gz') == record['ledger']
    spec = record['shards'][shard]
    lock = read(location / 'overlap.json')
    assert set(record['excludedParents']) == set(lock['prior']) | set(lock['excludeParents'])
    return dict(rows=spec['rows'], accepted=spec['accepted'], alreadyFiltered=True, reader=record['reader'],
                development={'cases/'+k: v for k, v in lock['files'].items()},
                excludeParents=sorted(set(record['excludedParents'] + record['developmentParents'])),
                familyAudit=record['overlap'], ledger=record['ledger'], committedHistory=digest(here.parent / 'paths100/recorded.mjs'),
                collection=digest(collection if record['probe'] is None else location / 'collection.json'))


def inspect(scene, path, menu, lock, spec, slug=None):
    assert digest(scene) == lock['accepted'] and read(path / 'overlap.json') == lock
    meta, gold, stops = blend.packed(path, menu)
    assert meta['rows'] == lock['rows'] and meta['accepted'] == lock['accepted']
    assert meta['encoder'] == digest(here.parent / 'fit31/encode.mjs')
    vocabulary = read(logs / 'coverage/classes.json')
    classes, constants = vocabulary['classes'], vocabulary['catalog']
    assert len(constants) == menu['constants'] and vocabulary['dataset'] == menu['dataset']
    with np.load(path / 'input4.npz', allow_pickle=False) as data:
        wire, types, memory, lens = (data[k] for k in ('wire', 'types', 'memory', 'lens'))
        starts = np.r_[0, lens.cumsum()]
        assert len(memory) == len(lens) and starts[-1] == len(wire)
    ops, writers, families = Counter(), Counter(), Counter()
    previous, situations = -1, 0
    pairs = zip(blend.lines(scene), blend.lines(path / 'input4.jsonl'), strict=True)
    for i, (row, trace) in enumerate(pairs):
        assert row['parent'] not in lock['excludeParents'] and spec['lane'] == row['kind']
        if slug:
            assert slug == shard(row['parent'])
        pointer = row['packet'] * 100 + row['packetIndex']
        assert row['situation'] == f'rectangle108-{pointer:05d}'
        assert row['kind'] == 'whole' and row['isFinal'] and row['goals'] == 1
        assert previous < pointer
        previous = pointer
        situations += 1
        block = gold[stops[i]:stops[i+1]]
        ops.update(verify_row(row, trace, block, menu, []))
        assert memory[i] == trace['context']['world']
        local = types[wire[starts[i]:starts[i+1]]]
        for number, limit, code, *args in block:
            assert number == i and 0 <= limit <= len(local)
            slots = menu['slots'][code]
            assert all(n == -1 for n in args[len(slots):])
            for slot, address in enumerate(args[:len(slots)]):
                assert 0 <= address < len(constants) + limit
                kind = classes.index(constants[address]['type']) if address < len(constants) else local[address-len(constants)]
                assert menu['domain'][code][slot][kind], (slug, i, code, slot, kind)
        families[row['parent']] += 1
        writers[row['writer']] += 1
    assert len(families) == meta['parents'] == spec['families'] and writers == meta['writer']
    assert meta['withHistory'] == 0 and situations == ops['STOP'] == meta['rows']
    assert spec['operations'] == ops and spec['decisions'] == meta['decisions']
    return dict(operations=ops, writers=writers, families=families, situations=situations, withHistory=0)



def probe(location, menu, tag):
    assert tag.isalnum() and location.parent.resolve() == work.resolve()
    record = read(location / 'collection.json')
    assert record['probe'] is not None and record['stage'] == stage
    scene = location / 'whole.jsonl'
    lock = lock_for(record, location, 'whole')
    path = work / ('pack-' + tag)
    encode(scene, path, lock)
    proof = inspect(scene, path, menu, lock, record['shards']['whole'])
    checked(path / 'proof.json', document(dict(proof, implementation=pins())))
    print('Probe verified', proof['operations'], flush=True)


def proof_for(slug, path, record, menu):
    spec = record['shards'][slug]
    stats = inspect(runs / slug / 'scene.jsonl', path, menu, lock_for(record, work, slug), spec, slug)
    meta = read(path / 'input4.json')
    entry = dict(rows=meta['rows'], trace=meta['trace'], accepted=meta['accepted'], packed=digest(path / 'input4.npz'),
                 overlap=meta['overlap'], metadata=digest(path / 'input4.json'), encoder=meta['encoder'],
                 writer=stage, zone=stage)
    return dict(stats, lane=spec['lane'], key='mass38/' + slug, entry=entry, collection=digest(collection),
                implementation=pins())


def group(slug, record, menu):
    dest = runs / 'mass38' / slug
    if dest.exists():
        assert proof_for(slug, dest, record, menu) == read(dest / 'proof.json')
        return
    before = pins()
    with TemporaryDirectory(dir=dest.parent, prefix=slug + '.') as directory:
        path = Path(directory) / 'pack'
        encode(runs / slug / 'scene.jsonl', path, lock_for(record, work, slug))
        proof = proof_for(slug, path, record, menu)
        assert proof['implementation'] == before
        checked(path / 'proof.json', document(proof))
        path.rename(dest)
    print('Verified', slug, proof['operations'], 'with history', proof['withHistory'], flush=True)


def aggregate(record, menu, check):
    collect(check=True)
    proofs = []
    for slug in shards:
        path = runs / 'mass38' / slug
        proof = proof_for(slug, path, record, menu)
        assert proof == read(path / 'proof.json')
        proofs.append(proof)
    with gzip.open(work / 'ledger.jsonl.gz') as stream:
        ledger = list(map(json.loads, stream))

    combined = summary(proofs, record, ledger)
    assert combined['summary']['attempts'] == len(ledger) == record['attempts'] == 12000
    assert combined['rows'] == record['counts']['train']['whole']
    result = dict(combined, source=stage, stage=stage, zone=stage, control=record['control'], menu=record['menu'],
                  reader=record['reader'], header=blend.original_menu, collection=digest(collection),
                  counts=record['counts'], packing=pins(), shards=record['shards'], overlap=record['overlap'],
                  coverage=record['ledger'], excludedParents=record['excludedParents'],
                  developmentParents=record['developmentParents'], inheritedTrainingRows=record['inheritedTrainingRows'])
    token = checked(out / 'packs.json', document(result), check)
    print('Verified', result['summary'], token, flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='action', required=True)
    sample = commands.add_parser('probe')
    sample.add_argument('folder')
    sample.add_argument('--tag', default='committed')
    build = commands.add_parser('groups')
    build.add_argument('first', type=int, nargs='?', default=0)
    build.add_argument('stride', type=int, nargs='?', default=1)
    commands.add_parser('check').add_argument('--verify', action='store_true')
    args = parser.parse_args()
    menu = menu_from_control()
    if args.action == 'probe':
        return probe(work / args.folder, menu, args.tag)
    record = inputs()
    if args.action == 'check':
        aggregate(record, menu, args.verify)
    else:
        assert 0 <= args.first < args.stride <= len(shards)
        for slug in shards[args.first::args.stride]:
            group(slug, record, menu)


if __name__ == '__main__':
    main()
