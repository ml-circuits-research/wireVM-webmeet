"""Join frozen input4 schedules by position. No new examples or model runs."""
from argparse import ArgumentParser
from collections import Counter
from copy import deepcopy
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from contrasts74.schedule import digest, dump, logs, read, root, runs, verify

controls = {'repair112': 'rectangle108', 'graphs112': 'pathsrectangle112'}
pinned = {
    'pairs96': '47e93ea3f22aeb79c0ef22ac25924ebd0d31d8c9bb1d3f951ba3bc13206ee7dc',
    'long102': 'c01e60857b275ad1d9c9729a6f3b74c777083adbf09aecc51b70e37665334353',
    'rectangle108': '748b759903af628b3ded973060bce7e74295cb3e90c1faea87687b136d3e112a',
    'paths100': 'e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536',
}
script = Path(__file__).resolve()


def original(name):
    path = logs/name/'schedule.json'
    assert digest(path) == pinned[name], path
    data = read(path)
    assert data['stage'] == name and data['parent'] == 'order74'
    assert data['prior'] == digest(logs/'order74/schedule.json')
    assert data['menu'] == digest(logs/'product38/menu.json')
    assert data['parents']['wireVSS'] == digest(runs/'mass38/wireVSS-mass38-order74-731.zip')
    return data


def addition(name, base):
    spec = original(name)
    pack = logs/name/'packs.json'
    assert spec['contrast']['selection'] == digest(pack)
    data = read(pack)
    assert spec['control'] == data['control'] == pinned['pairs96']
    assert data['collection'] == digest(logs/name/'collection.json')
    assert data['reader'] == spec['reader'] == base['reader']
    assert data['menu'] == base['menu']
    assert set(base['excludedParents']) <= set(data['excludedParents'])
    assert not set(data['families']) & (set(data['developmentParents']) | set(data['excludedParents']))
    assert not base['sources'].keys() & data['sources'].keys()
    assert list(spec['sources'].items()) == list(base['sources'].items()) + list(data['sources'].items())
    assert spec['rows'] == base['rows'] + data['rows']
    assert Counter(spec['operations']) == Counter(base['operations']) + Counter(data['operations'])
    assert spec['weightedDecisions'] == base['weightedDecisions']
    for key, entry in data['sources'].items():
        folder = runs/key
        assert digest(folder/'proof.json') == data['proofs'][key]
        assert digest(folder/'input4.json') == entry['metadata']
        assert digest(folder/'overlap.json') == entry['overlap']
    return spec, data


def reference(base, graphs):
    rect, pack = addition('rectangle108', base)
    if not graphs:
        return rect
    out, paths = addition('paths100', base)
    for k in ('families', 'developmentParents', 'excludedParents'):
        assert set(paths[k]) == set(pack[k]), k
    assert not out['sources'].keys() & pack['sources'].keys()
    # No clauses99 lane. This is an untrained reference for batch order only.
    out.update(stage=controls['graphs112'], control=pinned['paths100'], referenceOnly=True)
    out['sources'].update(pack['sources'])
    out['operations'] = Counter(out['operations']) + Counter(pack['operations'])
    out['contrast'] = dict(rect['contrast'], previous=out['contrast'], controlRows=out['rows'])
    out['zones'][pack['zone']] = pack['summary']
    out['finals'][pack['source']] = pack['rows']
    out['replayReports'][pack['source']] = pack['collection']
    out['rows'] += pack['rows']
    out['added'] += pack['rows']
    out['decisionsAdded'] += pack['decisions']
    out['missing'] = [k for k in out['missing'] if not out['operations'][k]]
    assert sum(item['turns'] for item in out['zones'].values()) == out['added']
    assert sum(item['decisions'] for item in out['zones'].values()) == out['decisionsAdded']
    assert out['rows'] == read(logs/'compose71/schedule.json')['rows'] + out['added']
    return out


def verified_rows(lock):
    ledger = runs/lock['source']/'ledger.jsonl.gz'
    assert digest(ledger) == lock['ledger']
    groups = {}
    with gzip.open(ledger, 'rt') as stream:
        for row in map(json.loads, stream):
            if row['status'] == 'verified':
                group = groups.setdefault(row['source'], {})
                assert row['index'] not in group
                group[row['index']] = row
    assert groups.keys() == lock['mapping'].keys()
    return groups


def verify_patch(old, new, previous, current, lock, rows):
    left, right = runs/old, runs/new
    assert digest(right/'proof.json') == lock['proofs'][new]
    proof = read(right/'proof.json')
    assert proof['original'] == old and proof['entry'] == current
    assert proof['sourceTrace'] == previous['trace'] == digest(left/'input4.jsonl')
    assert proof['sourceArchive'] == digest(left/'input4.npz')
    assert proof['selection'] == lock['collection'] and proof['control'] == pinned['pairs96']
    assert digest(right/'input4.json') == current['metadata']
    assert digest(right/'input4.jsonl') == current['trace']
    assert digest(right/'input4.npz') == current['packed']
    assert read(left/'input4.json')['menu'] == read(right/'input4.json')['menu']
    assert all(previous.get(k) == current.get(k) for k in ('rows', 'weights', 'weightFile'))
    assert len(rows) == current['replaced'] and 0 <= min(rows) <= max(rows) < current['rows']
    with (left/'input4.jsonl').open('rb') as a, (right/'input4.jsonl').open('rb') as b:
        for index, (x, y) in enumerate(zip(a, b, strict=True)):
            if index not in rows:
                assert x == y, (old, index)
            else:
                checked, result = rows[index], json.loads(y)
                assert all(checked[k] == result[k] for k in ('id', 'parent', 'writer'))
                assert checked['previous']['labels'] == result['labels'] == json.loads(x)['labels']
    with np.load(left/'input4.npz', allow_pickle=False) as a, np.load(right/'input4.npz', allow_pickle=False) as b:
        assert np.array_equal(a['gold'][:, [0, 2]], b['gold'][:, [0, 2]])
        assert ('mask' in a) == ('mask' in b)
        if 'mask' in a:
            assert np.array_equal(a['mask'], b['mask'])
        assert not a['dev'].any() and not b['dev'].any()


def epochs(spec):
    """Reproduce only this control's row grouping, without importing the trainer."""
    lengths = []
    for key, entry in spec['sources'].items():
        with np.load(runs/key/'input4.npz', allow_pickle=False) as pack:
            sizes = pack['lens']
            assert len(sizes) == entry['rows']
            lengths.append(sizes)
    rng = np.random.default_rng(731)
    result = []
    for _ in range(3):
        plan = []
        for i, sizes in enumerate(lengths):
            ids = rng.permutation(len(sizes))
            ids = ids[np.argsort(sizes[ids]//48, kind='stable')]
            plan.extend((i, ids[k:k+24].tolist()) for k in range(0, len(ids), 24))
        rng.shuffle(plan)
        result.append(sha256(json.dumps(plan, sort_keys=True).encode()).hexdigest())
    return result


def patterns(name):
    with gzip.open(logs/name/'patterns.tsv.gz', 'rt') as stream:
        assert next(stream).split() == ['first', 'second', 'identity', 'train', 'masked', 'visibleControls']
        for line in stream:
            a, b, identity, n, m, visible = line.rstrip('\n').split('\t')
            yield (a, b, identity, visible), int(n), int(m)


def check_inventory(spec, graphs):
    name = spec['stage']
    table = read(logs/name/'inventory.json')
    assert table['schedule'] == digest(logs/name/'schedule.json') and table['menu'] == spec['menu']
    for key, entry in spec['sources'].items():
        measured = table['sources'][key]
        assert all(measured[k] == entry[k] for k in ('rows', 'trace'))
    # Whole programs never cross physical packs. Subtract the shared prefix
    # once for both single operations and the adjacent typed identities.
    prior = 'paths100' if graphs else 'pairs96'
    rows = zip(*(patterns(k) for k in (name, 'rectangle108', prior, 'pairs96', 'long102')), strict=True)
    n = 0
    for actual, rect, paths, base, corrected in rows:
        assert corrected == base and actual[0] == rect[0] == paths[0] == base[0]
        assert all(actual[j] == rect[j] + paths[j] - base[j] for j in (1, 2))
        n += 1
    assert n == table['total']
    print(name, 'checked all', n, 'typed patterns, seen', table['seen'], 'empty', table['empty'])


def main():
    cli = ArgumentParser(description=__doc__)
    cli.add_argument('stage', choices=controls)
    cli.add_argument('--check', action='store_true', help='Read-only verification after contrasts74/coverage.py')
    cli.add_argument('--paths-result', type=Path, help='Existing measured graph result for optional graphs112')
    args = cli.parse_args()
    name = args.stage
    graphs = name == 'graphs112'
    archive, control = logs/name, logs/controls[name]/'schedule.json'
    base, aligned = original('pairs96'), original('long102')
    lock = read(logs/'long102/packs.json')
    assert digest(logs/'long102/packs.json') == aligned['history']['selection']
    assert lock['control'] == aligned['control'] == pinned['pairs96']
    assert lock['selection'] == aligned['refreshed']
    assert all(aligned[k] == v for k, v in base.items() if k not in ('stage','sources','refreshed','control'))
    reference_spec = reference(base, graphs)
    if args.check:
        assert control.exists()
    proof = None
    if graphs:
        evidence = args.paths_result
        if args.check and not evidence:
            evidence = root.parent / read(archive/'packs.json')['graphResult']['path']
        if not evidence:
            cli.error('Provide the measured paths100 result with --paths-result for the optional schedule.')
        evidence = evidence.resolve()
        proof = dict(path=evidence.relative_to(root.parent).as_posix(), sha256=digest(evidence))
        if not args.check:
            dump(control, reference_spec)
    else:
        assert args.paths_result is None
    source = read(control)
    assert reference_spec == source and list(reference_spec['sources']) == list(source['sources'])
    out = deepcopy(reference_spec)
    out.pop('referenceOnly', None)
    mapping = lock['mapping']
    rows = verified_rows(lock)
    assert set(mapping.values()) == set(aligned['refreshed'])
    assert list(aligned['sources']) == [mapping.get(k, k) for k in base['sources']]
    for old, previous in base['sources'].items():
        key = mapping.get(old, old)
        current = aligned['sources'][key]
        if key == old:
            assert current == previous
        else:
            assert aligned['refreshed'][key]['original'] == old
            verify_patch(old, key, previous, current, lock, rows[old])
    out['sources'] = {mapping.get(k, k): aligned['sources'][mapping[k]] if k in mapping else v
                      for k, v in reference_spec['sources'].items()}
    out['refreshed'] = aligned['refreshed']
    assert list(out['sources'].items())[:len(base['sources'])] == list(aligned['sources'].items())
    assert len(out['sources']) == len(reference_spec['sources'])
    assert sum(e['replacements'] for e in out['refreshed'].values()) == aligned['history']['replaced']
    out.update(stage=name, control=digest(control))
    binding = dict(stage=name, control=out['control'], reference=controls[name], graphResult=proof,
                   method=digest(script), sources={k:v for k,v in pinned.items() if graphs or k!='paths100'},
                   alignment=aligned['history'], repaired=out['refreshed'], epochs=epochs(reference_spec),
                   seed=731, batch=24, lengthBucket=48, mode='wireVSS', inputCondition='input4')
    if not args.check:
        dump(archive/'packs.json', binding)
    assert read(archive/'packs.json') == binding
    out['history'] = dict(aligned['history'], selection=digest(archive/'packs.json'),
                          controlRows=out['rows'], epochs=binding['epochs'], reference=controls[name])
    if args.check:
        saved = read(archive/'schedule.json')
        assert saved == out and list(saved['sources']) == list(out['sources'])
        check_inventory(out, graphs)
    else:
        verify(out)
        print('Expected epoch hashes', binding['epochs'])


if __name__ == '__main__':
    main()
