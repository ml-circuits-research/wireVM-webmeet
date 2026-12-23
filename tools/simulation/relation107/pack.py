"""Encode and independently verify the same paths100 training episodes."""
import argparse
from base64 import b64decode
from collections import Counter, defaultdict
import gzip
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import sys

import numpy as np

here = Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0, str(here.parent))
from clauses99.pack import encode as encode_joint, pinned_code, verify_row
from paths100.collect import (blend, checked, digest, document, fold, lanes, logs, read, root,
                              runs, sha, shard, verify_files)
from quantity100.patch import boundaries, refs, seed
from relation107.overlay import codec, contract, menu_digest
from relation107.patch import role, source_role

stage = 'relation107'
work, out = runs/stage, logs/stage
packs = out/'packs.json'
control = logs/'paths100/schedule.json'
control_hash = 'e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536'
original = logs/'paths100/packs.json'
original_hash = '66e2559c153f4f8e6f7ae322185e23856cc76e8ec2ede88074b776245f5e45cf'
suffixes = [f'{lane}-{i}' for i in range(5) for lane in lanes]


def pins():
    paths = [here/k for k in ('symbols.mjs', 'menu.mjs', 'relation.mjs', 'runtime.mjs', 'pack.py')]
    paths += [here.parent/k for k in ('paths100/recorded.mjs', 'paths100/collect.py', 'clauses99/collect.py',
                                      'pairs96/collect.py', 'openings86/blend.py', 'quantity100/patch.py')]
    return {**pinned_code(), **{p.relative_to(root).as_posix(): digest(p) for p in paths}}


def baseline():
    assert digest(control) == control_hash and digest(original) == original_hash
    graph = read(original)
    schedule = read(control)
    assert schedule['contrast']['selection'] == original_hash
    assert schedule['zones']['paths100'] == graph['summary']
    assert all(schedule['sources'][key] == item for key, item in graph['sources'].items())
    assert digest(logs/'paths100/collection.json') == graph['collection']
    assert digest(runs/'paths100/ledger.jsonl.gz') == graph['coverage']
    assert digest(runs/'paths100/overlap.json') == graph['overlap']
    return graph


def lock_for(location, suffix, graph):
    item = read(location/'proof.json')
    lane, index = suffix.split('-')
    assert item['key'] == 'paths100-'+suffix and item['lane'] == lane and item['index'] == int(index)
    assert item['probe'] == (location.parent.name != 'replay')
    assert item['stage'] == stage and item['forced'] and not item['policyInference']
    assert item['dataset'] == contract and item['menu'] == menu_digest
    assert item['reader'] == graph['reader']
    assert item['native'] == digest(out/(lane+'-b.json'))
    verify_files(root, item['tools'])
    verify_files(location, item['outputs'])
    assert item['provenance']['ledger'] == graph['coverage']
    assert item['provenance']['collection'] == graph['collection']
    source = item['key']
    original_entry = graph['sources']['mass38/'+source]
    lock_path = runs/'mass38'/source/'overlap.json'
    assert digest(lock_path) == original_entry['overlap']
    lock = read(lock_path)
    assert lock['committedHistory'] == digest(here.parent/'paths100/recorded.mjs')
    assert lock['accepted'] == original_entry['accepted'] == item['source'] == digest(runs/source/'scene.jsonl')
    assert set(lock['excludeParents']) == set(graph['excludedParents']) | set(graph['developmentParents'])
    if not item['probe']:
        assert item['counts']['rows'] == original_entry['rows']
    return dict(lock, rows=item['counts']['rows'], accepted=item['outputs']['scene.jsonl'],
                replay=digest(location/'proof.json'), priorScene=lock['accepted'], menu=menu_digest,
                probe=item['probe'])


def encode(location, path, lock):
    os.environ.update(WEBMEET_RELATION_INPUT='1', WEBMEET_QUANTITY_INPUT='0', WEBMEET_COMMITTED_HISTORY='1')
    encode_joint(location/'scene.jsonl', path, lock)


def verify_aliases(a, begin, pos, first, header, reading, anchors):
    """Compare real packed edges, the independently computed SOP and teacher."""
    size, n, values = reading
    menu = header['menu']
    c, classes = menu['constants'], menu['classes']
    w = a['wire'][begin:begin+first]
    split = first-len(anchors)
    origin = split-n-size
    assert origin >= 0 and n > 0
    assert (a['types'][w[split-n:split]] == classes.index('profile.live-source')).all()
    kind = classes.index('vm.new-end')
    assert (a['types'][w[split:]] == kind).all() and not (a['types'][w[:split]] == kind).any()
    actual = []
    for offset, atom, parent, eligible in values:
        v = w[origin+offset]
        assert a['types'][v] == classes.index('vm.value')
        assert a['atoms'][pos[v]+3, 1] == atom
        assert refs(a, v).tolist() == [[c+origin+parent, source_role]]
        if eligible:
            actual.append(c+origin+offset)
    assert actual == anchors
    choices = w[split:]
    assert (np.diff(a['offset'])[choices] == 1).all()
    assert np.array_equal(a['edges'][a['offset'][choices]], np.column_stack((anchors, np.full(len(anchors), role))))
    return choices


def verify_targets(i, block, a, start, pos, record, header, bound):
    menu, catalog = header['menu'], header['catalog']
    c, classes = menu['constants'], menu['classes']
    for j, (idx, limit, op, *args) in enumerate(block):
        assert idx == i and 0 <= limit < a['lens'][i]
        slots = menu['slots'][op]
        assert all(arg == -1 for arg in args[len(slots):])
        for slot, key in enumerate(slots):
            address = args[slot]
            assert 0 <= address < c + limit
            if address < c:
                assert not menu['currentSlots'][op][slot]
                kind = classes.index(catalog[address]['type'])
            else:
                symbol = a['wire'][start+address-c]
                kind = a['types'][symbol]
            assert menu['domain'][op][slot][kind]
            if menu['ops'][op] != 'tool.draw-arrow':
                assert classes[kind] != 'vm.new-end'
                continue
            assert address >= c
            bound[classes[kind]] += 1
            entry = record['receipts'][j]
            if 'resolution' not in entry:
                assert classes[kind] == 'draw.node'
                continue
            chosen = entry['resolution']['endpoints'][key]
            assert chosen['type'] == classes[kind]
            if chosen['form'] == 'handle':
                assert chosen['id'] == chosen['pointer'] and classes[kind] == 'draw.node'
                continue
            if chosen['form'] == 'new':
                assert classes[kind] == 'vm.new-end' and chosen['proof']['spans']
                assert chosen['pointer'] == 'new.'+chosen['proof']['literal']
                pointer, = refs(a, symbol)
                assert pointer[1] == role
                symbol = a['wire'][start+pointer[0]-c]
            else:
                assert chosen['form'] == 'lookup' and chosen['pointer'] == chosen['proof']['literal']
            assert a['types'][symbol] == classes.index('vm.value')
            assert a['atoms'][pos[symbol]+3, 1] == seed('v'+chosen['proof']['label'])


def inspect(location, path, suffix, graph):
    report = read(location/'proof.json')
    lock = lock_for(location, suffix, graph)
    assert read(path/'overlap.json') == lock
    scene = location/'scene.jsonl'
    source = runs/report['key']/'scene.jsonl'
    raw = gzip.decompress((location/'ledger.jsonl.gz').read_bytes())
    assert sha(raw) == report['raw']
    ledger = list(map(json.loads, raw.splitlines()))
    rows = list(blend.lines(scene))
    with codec() as (header, send):
        readings = []
        for i in range(0, len(rows), 100):
            readings.extend(send([[r['syntax'], r['sourceOrder']] for r in rows[i:i+100]]))
    menu = {k:v for k, v in header['menu'].items() if k != 'classes'}
    meta, gold, stops = blend.packed(path, menu)
    assert meta['rows'] == lock['rows'] and meta['accepted'] == lock['accepted']
    assert meta['encoder'] == digest(here.parent/'fit31/encode.mjs')
    with np.load(path/'input4.npz', allow_pickle=False) as z:
        a = dict(z)
    begin, steps = boundaries(a)
    assert np.array_equal(steps, stops)
    pos = a['sizes'].cumsum()-a['sizes']
    ops, writers, families, stats, bound = (Counter() for _ in range(5))
    symbols, retained, past = set(), [], []
    unchanged = ('id', 'situation', 'packet', 'packetIndex', 'writer', 'parent', 'split', 'kind', 'program',
                 'say', 'syntax', 'sourceOrder', 'scene', 'focus', 'turn', 'goals', 'isFinal', 'receipt', 'afterDigest')
    old = iter(blend.lines(source))
    for i, (row, trace, proof, reading) in enumerate(zip(rows, blend.lines(path/'input4.jsonl'),
                                                        ledger, readings, strict=True)):
        original_row = next(old)
        assert all(row[k] == original_row[k] for k in unchanged)
        assert row['id'] == proof['id'] and row['receipt'] == proof['receipt']
        assert row['program'] == proof['program']
        assert blend.encoded(row) == proof['current'] and blend.encoded(original_row) == proof['prior']
        assert original_row['calls'] == proof['oldCalls'] and blend.encoded(original_row['targets']) == proof['oldTargets']
        assert proof['before'] == blend.encoded(row['scene']) and proof['after'] == row['afterDigest']
        assert row['parent'] not in lock['excludeParents'] and fold(row['parent']) == 'train'
        assert shard(row['parent'], row['kind']) == report['key']
        if proof['retained']:
            assert row['calls'] == original_row['calls']
            retained.append(row['id'])
        if past:
            past[-1]['after'] = row['scene']
        block = gold[steps[i]:steps[i+1]]
        ops.update(verify_row(row, trace, block, menu, past))
        assert a['memory'][i] == trace['context']['world']
        symbols.update(verify_aliases(a, begin[i], pos, block[0, 1], header, reading, proof['anchors']))
        verify_targets(i, block, a, begin[i], pos, proof, header, bound)
        families[row['parent']] += 1
        writers[row['writer']] += 1
        stats.update(proof['stats'])
        past = [] if row['isFinal'] else [*past, row]
    if not report['probe']:
        assert next(old, None) is None
        assert len(families) == graph['shards'][report['key']]['families']
    assert not past and writers == meta['writer'] and len(families) == meta['parents']
    assert retained == report['retainedIds'] and stats == report['counts']
    assert ops.total() == stats['decisions'] == meta['decisions']
    assert stats['withHistory'] == meta['withHistory'] and stats['rows'] == ops['STOP']
    assert bound.total() == ops['tool.draw-arrow']*2
    assert bound['vm.new-end'] == stats['newEnds'] and bound['vm.value'] == stats['lookups']
    features = np.asarray(header['symbol']['features'], dtype=np.uint32)
    vector = np.frombuffer(b64decode(header['symbol']['vector'], validate=True), dtype=np.int8)
    for symbol in symbols:
        group = slice(pos[symbol], pos[symbol]+a['sizes'][symbol])
        assert np.array_equal(a['atoms'][group], features[:, :2])
        assert np.array_equal(a['terms'][group], features[:, 2])
        assert np.array_equal(a['vectors'][symbol], vector)
    entry = dict(rows=meta['rows'], trace=meta['trace'], accepted=meta['accepted'], packed=digest(path/'input4.npz'),
                 overlap=meta['overlap'], metadata=digest(path/'input4.json'), encoder=meta['encoder'],
                 writer=stage, zone=stage)
    return dict(key='mass38/'+stage+'-'+suffix, entry=entry, lane=report['lane'], families=families,
                operations=ops, writers=writers, stats=stats, retained=retained, bound=bound,
                implementation=pins(), replay=lock['replay'], source=report['key'], native=report['native'])


def group(suffix, graph, folder='replay', tag=None):
    location = work/folder/suffix
    source = lock_for(location, suffix, graph)
    assert source['probe'] == bool(tag)
    dest = work/('pack-'+tag)/suffix if tag else runs/'mass38'/(stage+'-'+suffix)
    if dest.exists():
        assert read(dest/'proof.json') == inspect(location, dest, suffix, graph)
        return
    before = pins()
    dest.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=dest.parent, prefix=stage+'-'+suffix+'.') as tmp:
        path = Path(tmp)/'pack'
        encode(location, path, source)
        proof = inspect(location, path, suffix, graph)
        assert proof['implementation'] == before
        checked(path/'proof.json', document(proof))
        path.rename(dest)
    print('Verified', suffix, proof['operations'], proof['bound'], flush=True)


def aggregate(graph):
    result = {}
    for suffix in suffixes:
        path = runs/'mass38'/(stage+'-'+suffix)
        proof = inspect(work/'replay'/suffix, path, suffix, graph)
        assert read(path/'proof.json') == proof
        result[suffix] = proof
    summary = {}
    for name in [*lanes, 'both']:
        selected = [p for p in result.values() if name == 'both' or p['lane'] == name]
        fields = {k: Counter() for k in ('stats', 'bound', 'operations', 'writers')}
        families = defaultdict(Counter)
        retained = []
        sources, proofs, replays = {}, {}, {}
        for p in selected:
            for k in fields:
                fields[k].update(p[k])
            retained.extend(p['retained'])
            for parent, count in p['families'].items():
                families[parent][p['lane']] += count
            key = p['key']
            sources[key] = p['entry']
            proofs[key] = digest(runs/key/'proof.json')
            replays[key] = p['replay']
        original_group = graph if name == 'both' else graph['lanes'][name]
        assert original_group['families'] == families
        stats, ops = fields['stats'], fields['operations']
        assert stats['rows'] == original_group['rows']
        assert stats['original'] == original_group['decisions']
        assert stats['original']-stats['decisions'] == stats['newEnds']+stats['lookups']
        prior = Counter(original_group['operations'])
        prior.subtract({'tool.draw-node':stats['newEnds'], 'tool.draw-find':stats['lookups']})
        assert prior == ops and fields['writers'] == original_group['summary']['writers']
        if name != 'both':
            census = read(out/(name+'-b.json'))
            assert sorted(retained) == sorted(r['id'] for r in census['rejected'])
            assert stats['bindings'] == len(census['bindings'])
            for k, label in [('aliases','aliases'), ('newEnds','savedNodes'), ('lookups','savedFinds'),
                             ('changedProgram','passedCompact')]:
                assert stats[k] == census['summaries']['all'][label]
        report = dict(original_group['summary'], decisions=ops.total(), operations=ops)
        summary[name] = dict(**fields, sources=sources, proofs=proofs, replays=replays, families=families,
                             retained=sorted(retained), summary=report, rows=stats['rows'], decisions=ops.total())
    combined = summary.pop('both')
    overlay = work/'pairs96/overlay.json'
    assert read(overlay)['complete'] and digest(work/'pairs96/menu.json') == menu_digest
    record = dict(**combined, stage=stage, source=stage, zone=stage, control=control_hash, original=original_hash,
                  menu=graph['menu'], reader=graph['reader'], contract=contract, packing=pins(), lanes=summary,
                  relation=dict(menu=menu_digest, overlay=digest(overlay)), forced=True, policyInference=False)
    for k in ('excludedParents', 'developmentParents', 'coverage', 'collection', 'inheritedTrainingRows', 'overlap'):
        record[k] = graph[k]
    token = checked(packs, document(record))
    print(stage, token, combined['stats'], combined['bound'], flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_subparsers(dest='command', required=True)
    pilot = modes.add_parser('probe')
    pilot.add_argument('folder')
    pilot.add_argument('--tag', required=True)
    groups = modes.add_parser('groups')
    groups.add_argument('first', type=int, nargs='?', default=0)
    groups.add_argument('stride', type=int, nargs='?', default=1)
    modes.add_parser('check')
    args = parser.parse_args()
    graph = baseline()
    if args.command == 'probe':
        assert args.folder.startswith('probe-') and args.folder[6:].replace('-', '').isalnum() and args.tag.isalnum()
        for lane in lanes:
            group(lane+'-0', graph, args.folder, args.tag)
    elif args.command == 'groups':
        assert 0 <= args.first < args.stride <= len(suffixes)
        for suffix in suffixes[args.first::args.stride]:
            group(suffix, graph)
    else:
        aggregate(graph)
