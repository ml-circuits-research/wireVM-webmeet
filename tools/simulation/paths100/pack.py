"""Verify paths100 in the unchanged joint input4 contract and index both lanes."""
import argparse
from collections import Counter, defaultdict
import gzip
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import numpy as np

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from clauses99.pack import encode as pack_input, menu_from_control, pinned_code, verify_row
from paths100.collect import (archive, blend, campaigns, checked, collect, control, control_hash, derived, digest,
                              document, fold, folder, here, implementation, lanes, logs, owner, read,
                              root, runs, selection, shard, shards, source, stage, verify_files, work)


def pins():
    return {**pinned_code(), 'tools/simulation/paths100/pack.py': digest(here / 'pack.py'),
            'tools/simulation/paths100/recorded.mjs': digest(here / 'recorded.mjs')}


def encode(scene, path, lock):
    assert lock['committedHistory'] == digest(here / 'recorded.mjs')
    os.environ['WEBMEET_COMMITTED_HISTORY'] = '1'
    pack_input(scene, path, lock)


def inputs():
    record = read(selection)
    assert record['stage'] == stage and record['probe'] is None and record['forced'] and not record['policyInference']
    assert record['control'] == control_hash == digest(control)
    assert record['implementation'] == implementation() and tuple(record['campaigns']) == campaigns
    assert record['reader'] == read(control)['reader'] and record['menu'] == read(control)['menu']
    assert list(record['shards']) == shards and record['header'] == blend.original_menu
    verify_files(root, record['tools'])
    verify_files(source, record['sourceFiles'])
    verify_files(owner, record['writerFiles'])
    verify_files(runs, {k: v for k, v in record['outputs'].items() if k.startswith(stage + '/')})
    assert len(record['packets']) == 100
    for i, packet in enumerate(record['packets']):
        local = i//3
        provider = owner / campaigns[i % 3]
        assert packet['part'] == i and packet['writerPart'] == local and packet['campaign'] == provider.name
        assert packet['claim'] == digest(provider / f'sent-{local}.json')
        assert packet['receipt'] == digest(provider / f'part-{local}.jsonl')
        path = derived if i in record['recoveredPackets'] else archive
        assert packet['stream'] == path.name
        assert packet['header'] == digest(path / f'part-{i}.json')
        assert packet['compressed'] == digest(path / f'part-{i}.jsonl.gz')
        if path == derived:
            assert packet['original']['header'] == digest(archive / f'part-{i}.json')
            assert packet['original']['compressed'] == digest(archive / f'part-{i}.jsonl.gz')
            assert not any(packet['originalCounts'].values())
            verify_files(root, packet['extraTools'])
    lock = read(work / 'overlap.json')
    assert set(lock['excludeParents']) == {r['family'] for r in lock['hits']}
    earlier = lock['earlier']['excludedParents'] if lock['earlier'] else []
    assert set(record['excludedParents']) == set(lock['prior']) | set(lock['excludeParents']) | set(earlier)
    assert record['developmentParents'] == sorted(p for p in record['families'] if fold(p) == 'development')
    return record, lock


def allocation(slug, record, lock):
    group = record['shards'][slug]
    return dict(accepted=group['accepted'], rows=group['rows'], alreadyFiltered=True,
                committedHistory=digest(here / 'recorded.mjs'),
                excludeParents=sorted(set(record['excludedParents']) | set(record['developmentParents'])),
                development={'cases/' + k: v for k, v in lock['files'].items()}, reader=record['reader'],
                collection=digest(selection), familyAudit=record['outputs'][stage + '/overlap.json'],
                ledger=record['outputs'][stage + '/ledger.jsonl.gz'])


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
    previous, past, histories, situations = -1, [], 0, 0
    pairs = zip(blend.lines(scene), blend.lines(path / 'input4.jsonl'), strict=True)
    for i, (row, trace) in enumerate(pairs):
        assert row['parent'] not in lock['excludeParents'] and spec['lane'] == row['kind']
        if slug:
            assert slug == shard(row['parent'], row['kind'])
        pointer = row['packet'] * 100 + row['packetIndex']
        assert row['situation'] == f'paths100-{pointer:05d}'
        if not past:
            assert previous < pointer
            previous = pointer
            situations += 1
        else:
            assert previous == pointer
            past[-1]['after'] = row['scene']
            histories += 1
        block = gold[stops[i]:stops[i+1]]
        ops.update(verify_row(row, trace, block, menu, past))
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
        past = [] if row['isFinal'] else [*past, row]
    assert not past and len(families) == meta['parents'] == spec['families'] and writers == meta['writer']
    assert histories == meta['withHistory'] and histories + situations == ops['STOP'] == meta['rows']
    assert spec['operations'] == ops and spec['decisions'] == meta['decisions']
    return dict(operations=ops, writers=writers, families=families, situations=situations, withHistory=histories)


def probe(part, menu, tag):
    assert tag.isalnum()
    record, lock = collect(probe=part, probe_tag=tag)
    location = work / f'probe-{part}-{tag}-sources'
    output = work / f'probe-{part}-{tag}'
    output.mkdir()
    proof = dict(source=digest(location / 'probe.json'), implementation=pins(), lanes={})
    checked(output / 'start.json', document(proof))
    for lane in lanes:
        scene = location / (lane + '.jsonl')
        spec = record['shards'][lane]
        local = dict(probe=True, accepted=spec['accepted'], rows=spec['rows'], excludeParents=lock['excludeParents'],
                     committedHistory=digest(here / 'recorded.mjs'))
        path = output / lane
        encode(scene, path, local)
        result = inspect(scene, path, menu, local, spec)
        proof['lanes'][lane] = dict(result, files={p.name: digest(p) for p in sorted(path.iterdir())})
        print('Probe verified', part, lane, result['operations'], 'history', result['withHistory'], flush=True)
    assert proof['implementation'] == pins()
    checked(output / 'proof.json', document(proof))


def proof_for(slug, path, record, lock, menu):
    spec = record['shards'][slug]
    stats = inspect(runs / slug / 'scene.jsonl', path, menu, allocation(slug, record, lock), spec, slug)
    meta = read(path / 'input4.json')
    entry = dict(rows=meta['rows'], trace=meta['trace'], accepted=meta['accepted'], packed=digest(path / 'input4.npz'),
                 overlap=meta['overlap'], metadata=digest(path / 'input4.json'), encoder=meta['encoder'],
                 writer=stage, zone=stage)
    return dict(stats, lane=spec['lane'], key='mass38/' + slug, entry=entry, collection=digest(selection),
                implementation=pins())


def group(slug, record, lock, menu):
    dest = runs / 'mass38' / slug
    if dest.exists():
        assert proof_for(slug, dest, record, lock, menu) == read(dest / 'proof.json')
        return
    before = pins()
    with TemporaryDirectory(dir=dest.parent, prefix=slug + '.') as directory:
        path = Path(directory) / 'pack'
        encode(runs / slug / 'scene.jsonl', path, allocation(slug, record, lock))
        proof = proof_for(slug, path, record, lock, menu)
        assert proof['implementation'] == before
        checked(path / 'proof.json', document(proof))
        path.rename(dest)
    print('Verified', slug, proof['operations'], 'with history', proof['withHistory'], flush=True)


def summary(proofs, record, ledger):
    selected = {p['lane'] for p in proofs}
    offered, verified, retained = set(), set(), set()
    origins = Counter()
    for row in ledger:
        for name in selected:
            if name == 'pieces' and row['goals'] == 1:
                continue
            offered.add(row['id'])
            if row['verified'][name]:
                verified.add(row['id'])
                if row['fold'] == 'train' and not row['quarantine']:
                    retained.add(row['id'])
                    origins[name] += 1
    sources, files = {}, {}
    writers, operations = Counter(), Counter()
    families = defaultdict(Counter)
    for proof in proofs:
        lane, key = proof['lane'], proof['key']
        assert key not in sources
        sources[key] = proof['entry']
        files[key] = digest(runs / key / 'proof.json')
        writers.update(proof['writers'])
        operations.update(proof['operations'])
        for name, count in proof['families'].items():
            assert lane not in families[name]
            families[name][lane] = count
    assert not set(families).intersection(record['excludedParents'] + record['developmentParents'])
    situations = sum(p['situations'] for p in proofs)
    with_history = sum(p['withHistory'] for p in proofs)
    counts = record['counts']['train']
    assert origins.total() == situations and situations + with_history == operations['STOP']
    assert sum(s['rows'] for s in sources.values()) == operations['STOP'] == writers.total()
    assert operations['STOP'] == sum(counts['whole' if lane == 'whole' else 'pieceRows'] for lane in selected)
    assert with_history == (counts['withHistory'] if 'pieces' in selected else 0)
    info = dict(attempts=len(offered), verified=len(verified), retained=len(retained), situations=situations,
                families=len(families), turns=operations['STOP'], decisions=operations.total(), withHistory=with_history,
                operations=dict(sorted(operations.items())), writers=dict(sorted(writers.items())))
    return dict(sources=sources, proofs=files, operations=info['operations'], families=dict(sorted(families.items())),
                summary=info, rows=operations['STOP'], decisions=operations.total())


def aggregate(record, lock, menu, check):
    collect(check=True)
    proofs = []
    for slug in shards:
        path = runs / 'mass38' / slug
        proof = proof_for(slug, path, record, lock, menu)
        assert proof == read(path / 'proof.json')
        proofs.append(proof)
    with gzip.open(work / 'ledger.jsonl.gz') as stream:
        ledger = list(map(json.loads, stream))
    groups = {k: summary([p for p in proofs if p['lane'] == k], record, ledger) for k in lanes}
    combined = summary(proofs, record, ledger)
    assert combined['summary']['attempts'] == len(ledger) == 10000
    assert groups['pieces']['summary']['attempts'] == 5000
    assert combined['rows'] == record['rows'] == sum(g['rows'] for g in groups.values())
    out = dict(combined, source=stage, stage=stage, zone=stage, control=record['control'], menu=record['menu'],
               reader=record['reader'], header=record['header'], collection=digest(selection), counts=record['counts'],
               lanes=groups, packing=pins(), shards=record['shards'], overlap=record['outputs'][stage + '/overlap.json'],
               coverage=record['outputs'][stage + '/ledger.jsonl.gz'], excludedParents=record['excludedParents'],
               developmentParents=record['developmentParents'], inheritedTrainingRows=record['inheritedTrainingRows'],
               pairs=record['verified'], rawVerified=record['rawVerified'], recoveredPackets=record['recoveredPackets'])
    token = checked(folder / 'packs.json', document(out), check)
    print('Verified', {name: g['rows'] for name, g in groups.items()}, token, flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='action', required=True)
    sample = commands.add_parser('probe')
    sample.add_argument('part', type=int)
    sample.add_argument('--tag', default='committed')
    build = commands.add_parser('groups')
    build.add_argument('first', type=int, nargs='?', default=0)
    build.add_argument('stride', type=int, nargs='?', default=1)
    commands.add_parser('check').add_argument('--verify', action='store_true')
    args = parser.parse_args()
    menu = menu_from_control()
    if args.action == 'probe':
        return probe(args.part, menu, args.tag)
    record, lock = inputs()
    if args.action == 'check':
        aggregate(record, lock, menu, args.verify)
    else:
        assert 0 <= args.first < args.stride <= len(shards)
        for slug in shards[args.first::args.stride]:
            group(slug, record, lock, menu)


if __name__ == '__main__':
    main()
