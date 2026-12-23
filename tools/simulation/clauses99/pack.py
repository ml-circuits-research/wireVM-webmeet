"""Encode clauses99 in the unchanged pairs96 menu and verify every typed target."""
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
from clauses99.collect import (archive, blend, checked, collect, control, control_hash, digest,
                               document, fold, folder, here, implementation, lanes, logs, owner,
                               probe, read, root, runs, selection, sha, shard, shards, source,
                               verify_files, work)

zone = 'Q'


def pinned_code():
    paths = [here / 'pack.py', here.parent / 'fit.py', here.parent / 'fit31/prepare.py',
             here.parent / 'fit31/encode.mjs', root / 'tools/context/encode.mjs', root / 'tools/context/fit.py',
             root / 'models/common/encoder.mjs', root / 'wireVMTools/common/policy-contract.mjs',
             logs / 'coverage/classes.json']
    return {path.relative_to(root).as_posix(): digest(path) for path in paths}


def menu_from_control():
    assert digest(control) == control_hash
    base = read(control)
    assert base['menu'] == digest(logs / 'product38/menu.json')
    assert base['reader']['bundle'] == digest(root.parent / 'soplang-nlu/portableLib/dist/soplang-nlu.mjs')
    assert base['reader']['model'] == digest(root.parent / 'nlu-demo/docs/build/nlu/rvss.zip')
    path = runs / 'mass38/contrasts96-0/input4.json'
    assert digest(path) == base['sources']['mass38/contrasts96-0']['metadata']
    menu = read(path)['menu']
    assert sha(json.dumps(menu, sort_keys=True).encode()) == blend.original_menu
    assert 'currentSlots' not in menu
    return menu


def verified_inputs():
    record = read(selection)
    base = read(control)
    assert record['stage'] == 'clauses99' and record['forced'] and not record['policyInference']
    assert record['control'] == control_hash and record['implementation'] == implementation()
    assert record['reader'] == base['reader'] and record['menu'] == base['menu']
    assert list(record['shards']) == shards and record['header'] == blend.original_menu
    verify_files(root, record['tools'])
    verify_files(source, record['sourceFiles'])
    verify_files(owner, record['writerFiles'])
    verify_files(runs, {k: v for k, v in record['outputs'].items() if k.startswith('clauses99/')})
    assert len(record['packets']) == 100
    for i, packet in enumerate(record['packets']):
        assert packet['part'] == i and packet['claim'] == digest(owner / f'sent-{i}.json')
        assert packet['receipt'] == digest(owner / f'part-{i}.jsonl')
        assert packet['header'] == digest(archive / f'part-{i}.json')
        assert packet['compressed'] == digest(archive / f'part-{i}.jsonl.gz')
    overlap = read(work / 'overlap.json')
    assert set(overlap['excludeParents']) == {h['family'] for h in overlap['hits']}
    assert set(record['excludedParents']) == set(overlap['excludeParents']) | set(overlap['prior'])
    assert set(base['excludedParents']) <= set(overlap['prior'])
    assert record['developmentParents'] == sorted(p for p in record['families'] if fold(p) == 'development')
    return record, overlap, menu_from_control()


def lock_for(slug, record, overlap):
    group = record['shards'][slug]
    return dict(accepted=group['accepted'], rows=group['rows'], alreadyFiltered=True,
                excludeParents=sorted(set(record['excludedParents']) | set(record['developmentParents'])),
                development={'cases/' + k: v for k, v in overlap['files'].items()}, reader=record['reader'],
                collection=digest(selection), familyAudit=record['outputs']['clauses99/overlap.json'],
                ledger=record['outputs']['clauses99/ledger.jsonl.gz'])


def verify_row(row, trace, steps, menu, past):
    assert all(row[k] == trace[k] for k in ('id', 'parent', 'writer', 'context'))
    assert row['split'] == 'train' and fold(row['parent']) == 'train'
    assert row['sourceOrder'] and row['syntax'] and row['reply'] and row['replySyntax']
    assert row['turn'] == trace['turns'] == len(row['history']) == len(past)
    assert row['isFinal'] == (row['kind'] == 'whole' or row['turn']+1 == row['goals'])
    assert row['kind'] == 'whole' or row['goals'] > 1
    for item, previous in zip(row['history'], past, strict=True):
        assert item['after'] == previous['after'] and blend.encoded(item['after']) == item['afterDigest']
        assert all(item[k] == previous[k] for k in item)
    assert trace['context']['condition'] == 'input4'
    assert trace['context']['turns'] == ['user', 'assistant'] * len(past)
    assert not trace['excluded'] and not trace['candidates'] and 'relabel' not in trace
    assert trace['input'] == blend.encoded(row['syntax']) and trace['after'] == row['afterDigest']
    assert trace['before'] == blend.encoded(row['scene']) and trace['labels'] == blend.encoded(row['calls'])
    assert trace['prefix'] == len(row['calls']) - 1 and len(bytes.fromhex(trace['query'])) == 32
    assert (trace['step'], trace['operation']) == tuple(steps[-2, 1:3])
    # Includes every argument address, decision limit, padding and final STOP.
    assert np.array_equal(steps[:, 1:], row['targets']), row['id']
    operations = [menu['ops'][code] or 'STOP' for code in steps[:, 2]]
    assert operations == [call['type'] for call in row['calls']] + ['STOP']
    return operations


def inspect(scene, path, menu, lock, slug=None):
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
        assert row['parent'] not in lock['excludeParents']
        if slug:
            assert slug == shard(row['parent'], row['kind'])
        pointer = row['packet'] * 100 + row['packetIndex']
        assert row['situation'] == f'clauses99-{pointer:05d}'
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
    assert not past and len(families) == meta['parents'] and writers == meta['writer']
    assert histories == meta['withHistory'] and histories + situations == ops['STOP'] == meta['rows']
    return dict(operations=ops, writers=writers, families=families, situations=situations, withHistory=histories)


def encode(scene, path, lock):
    from fit31.prepare import prepare
    assert not os.environ.get('RELABEL54')
    os.environ.update(WEBMEET_ACK='1', WEBMEET_ORDERED='1', WEBMEET_NOMINAL_SPANS='1',
                      WEBMEET_COMPOSE_KNOWLEDGE='1', WEBMEET_ENDPOINTS='0', WEBMEET_TARGETS='0',
                      WEBMEET_SEGMENTS='0', WEBMEET_CIRCUIT_REPLAY='0')
    path.mkdir()
    checked(path / 'overlap.json', document(lock))
    prepare('input4', scene, path, joint=True)


def probe_encoding(part):
    location, info, overlap = probe(part)
    menu = menu_from_control()
    for lane in lanes:
        scene = location / (lane + '.jsonl')
        lock = dict(probe=True, accepted=digest(scene), rows=info['rows'][lane], excludeParents=overlap['excludeParents'])
        with TemporaryDirectory(dir=location) as tmp:
            path = Path(tmp) / 'pack'
            encode(scene, path, lock)
            result = inspect(scene, path, menu, lock)
            print('Probe verified', part, lane, result['operations'], 'with history', result['withHistory'], flush=True)


def proof_for(slug, path, record, lock, menu):
    spec = record['shards'][slug]
    stats = inspect(runs / slug / 'scene.jsonl', path, menu, lock_for(slug, record, lock), slug)
    assert spec['operations'] == stats['operations'] and spec['families'] == len(stats['families'])
    meta = read(path / 'input4.json')
    assert spec['decisions'] == meta['decisions'] and spec['accepted'] == meta['accepted']
    entry = dict(rows=meta['rows'], trace=meta['trace'], accepted=meta['accepted'], packed=digest(path / 'input4.npz'),
                 overlap=meta['overlap'], metadata=digest(path / 'input4.json'), encoder=meta['encoder'],
                 writer='clauses99', zone=zone)
    return dict(stats, lane=spec['lane'], key='mass38/' + slug, entry=entry,
                collection=digest(selection), implementation=pinned_code())


def group(slug, record, lock, menu):
    dest = runs / 'mass38' / slug
    if dest.exists():
        assert proof_for(slug, dest, record, lock, menu) == read(dest / 'proof.json')
        return
    before = pinned_code()
    with TemporaryDirectory(dir=dest.parent, prefix=slug + '.') as directory:
        path = Path(directory) / 'pack'
        encode(runs / slug / 'scene.jsonl', path, lock_for(slug, record, lock))
        proof = proof_for(slug, path, record, lock, menu)
        assert proof['implementation'] == before
        checked(path / 'proof.json', document(proof))
        path.rename(dest)
    print('Verified', slug, proof['operations'], 'with history', proof['withHistory'], flush=True)


def summary(proofs, record, population):
    sources, files = {}, {}
    families = defaultdict(Counter)
    writers, operations = Counter(), Counter()
    counts = record['counts']
    for proof in proofs:
        lane, key = proof['lane'], proof['key']
        assert key not in sources
        sources[key] = proof['entry']
        files[key] = digest(runs / key / 'proof.json')
        writers.update(proof['writers'])
        operations.update(proof['operations'])
        for name, number in proof['families'].items():
            assert lane not in families[name]
            families[name][lane] = number
    assert not set(families).intersection(record['excludedParents'] + record['developmentParents'])
    selected = {p['lane'] for p in proofs}
    situations = sum(p['situations'] for p in proofs)
    with_history = sum(p['withHistory'] for p in proofs)
    assert sum(s['rows'] for s in sources.values()) == operations['STOP'] == writers.total()
    assert operations['STOP'] == situations + with_history
    assert operations['STOP'] == sum(counts['train']['whole' if lane == 'whole' else 'pieceRows'] for lane in selected)
    assert with_history == (counts['train']['withHistory'] if 'pieces' in selected else 0)
    # Keep attempted, verified and retained original programs distinct from
    # the number of trajectories and the number of training rows.
    attempts = sum(n for (lanes_present, _, _), n in population.items() if lanes_present & selected)
    verified = sum(n for (_, available, _), n in population.items() if available & selected)
    retained = sum(n for (_, available, kept), n in population.items() if kept and available & selected)
    assert situations == sum(n * len(available & selected)
                             for (_, available, kept), n in population.items() if kept)
    summary = dict(attempts=attempts, verified=verified, situations=situations, families=len(families),
                   retained=retained, turns=operations['STOP'], decisions=operations.total(), withHistory=with_history,
                   operations=dict(sorted(operations.items())), writers=dict(sorted(writers.items())))
    return dict(sources=sources, proofs=files, operations=summary['operations'], families=dict(sorted(families.items())),
                summary=summary, rows=operations['STOP'], decisions=operations.total())


def aggregate(record, lock, menu, check):
    # Independently regenerate the row bytes from the original executor
    # receipts and compare them, including every earlier request and reply.
    collect(check=True)
    proofs = []
    for slug in shards:
        path = runs / 'mass38' / slug
        proof = proof_for(slug, path, record, lock, menu)
        assert proof == read(path / 'proof.json')
        proofs.append(proof)
    population = Counter()
    with gzip.open(work / 'ledger.jsonl.gz') as stream:
        for row in map(json.loads, stream):
            offered = frozenset(lanes if row['goals'] > 1 else ['whole'])
            valid = frozenset(k for k in offered if row['verified'][k])
            population[offered, valid, row['fold'] == 'train' and not row['quarantine']] += 1
    groups = {k: summary([p for p in proofs if p['lane'] == k], record, population) for k in lanes}
    combined = summary(proofs, record, population)
    assert combined['summary']['attempts'] == record['counts']['attempts'] == 10000
    assert groups['pieces']['summary']['attempts'] == 7500
    assert combined['rows'] == record['rows'] == sum(g['rows'] for g in groups.values())
    out = dict(combined, source='clauses99', stage='clauses99', zone=zone, control=record['control'],
               menu=record['menu'], reader=record['reader'], header=record['header'], collection=digest(selection),
               counts=record['counts'], lanes=groups, packing=pinned_code(), shards=record['shards'],
               overlap=record['outputs']['clauses99/overlap.json'], coverage=record['outputs']['clauses99/ledger.jsonl.gz'],
               excludedParents=record['excludedParents'], developmentParents=record['developmentParents'],
               inheritedTrainingRows=record['inheritedTrainingRows'], pairs=record['verified'])
    token = checked(folder / 'packs.json', document(out), check)
    print('Verified', {name: g['rows'] for name, g in groups.items()}, token, flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='action', required=True)
    commands.add_parser('probe').add_argument('part', type=int)
    build = commands.add_parser('groups')
    build.add_argument('first', type=int, nargs='?', default=0)
    build.add_argument('stride', type=int, nargs='?', default=1)
    commands.add_parser('check').add_argument('--verify', action='store_true')
    args = parser.parse_args()
    if args.action == 'probe':
        return probe_encoding(args.part)
    record, lock, menu = verified_inputs()
    if args.action == 'check':
        aggregate(record, lock, menu, args.verify)
    else:
        assert 0 <= args.first < args.stride <= len(shards)
        for slug in shards[args.first::args.stride]:
            group(slug, record, lock, menu)


if __name__ == '__main__':
    main()
