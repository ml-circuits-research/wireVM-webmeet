"""Read-only schedule and archive checks. No imports from training or inference."""
from collections import Counter
from hashlib import file_digest
from pathlib import Path
import gzip
import json
import struct

root = Path(__file__).resolve().parents[3]
logs = root/'tests/lineage/simulation'
stage = 'refragment121'
here = logs/stage
runs = root/'runs'


def digest(path):
    with path.open('rb') as stream:
        return file_digest(stream, 'sha256').hexdigest()


def load(path, expected=None):
    if expected is not None:
        assert digest(path) == expected, str(path)
    return json.loads(path.read_bytes())


def verify():
    schedule = load(here/'schedule.json')
    assert schedule['stage'] == stage and schedule['parent'] == 'order74'
    base = load(logs/'paths100/schedule.json', schedule['control'])
    assert schedule['prior'] == digest(logs/'order74/schedule.json')
    archive = runs/'mass38/wireVSS-mass38-order74-731'
    assert digest(archive.with_suffix('.zip')) == schedule['parents']['wireVSS']
    assert load(archive.with_suffix('.json'))['sha256'] == schedule['parents']['wireVSS']
    assert schedule['parents'] == base['parents']
    assert schedule['menu'] == digest(logs/'product38/menu.json') == base['menu']
    inventory = load(here/'inventory.json')
    assert inventory['schedule'] == digest(here/'schedule.json') and inventory['menu'] == base['menu']
    selected = load(here/'packs.json', schedule['contrast']['selection'])
    assert selected['control'] == schedule['control']
    old = load(logs/'paths100/packs.json', selected['original'])
    assert old['collection'] == digest(logs/'paths100/collection.json')
    assert selected['implementation'] == digest(Path(__file__).with_name('schedule.py'))
    assert selected['families'].keys() == old['families'].keys()
    assert not set(selected['families']).intersection(old['developmentParents']+old['excludedParents'])
    assert selected['reader'] == schedule['reader'] == base['reader']
    expected = {f'mass38/paths100-pieces-{i}':f'mass38/{stage}-pieces-{i}' for i in range(5)}
    assert selected['sources'] == expected
    assert list(schedule['sources']) == [expected.get(k,k) for k in base['sources']]
    for name, entry in base['sources'].items():
        if name not in old['sources']:
            assert schedule['sources'][name] == entry
    assert len(selected['files']) == 10
    with gzip.open(here/'situations.jsonl.gz', 'rb') as stream:
        rows = [json.loads(b) for b in stream]
    assert digest(here/'situations.jsonl.gz') == selected['situations']
    index = {row['id']: row for row in rows}
    assert len(index) == len(rows) == old['summary']['retained']
    mass, n, weighted = Counter(), Counter(), 0
    for key, source in schedule['sources'].items():
        path = runs/key
        assert digest(path/'input4.jsonl') == source['trace']
        assert inventory['sources'][key]['trace'] == source['trace']
        if 'weights' in source:
            weights = logs/source.get('weightFile','lookup41/balanced45/'+path.name+'.f32')
            assert digest(weights) == source['weights']
            assert weights.stat().st_size == source['rows']*4
            weighted += 1
        if key not in selected['files']:
            continue
        assert selected['files'][key] == source
        meta = load(path/'input4.json', source['metadata'])
        assert meta['trace'] == source['trace']
        assert digest(path/'input4.npz') == source['packed']
        assert digest(path/'overlap.json') == source['overlap']
        assert source['rows'] == meta['rows']
        factors = [v for v, in struct.iter_unpack('<f', weights.read_bytes())]
        with (path/'input4.jsonl').open('rb') as traces:
            for b, weight in zip(traces, factors, strict=True):
                row = json.loads(b)
                situation = row['id'].rsplit('-',2)[0]
                assert index[situation]['parent'] == row['parent']
                assert weight > 0
                decisions = row['prefix'] + 2
                assert row['context']['turns'] == ['user','assistant']*row['turns']
                assert row['context']['condition'] == 'input4'
                mass[situation] += weight*decisions
                n[situation] += decisions
    assert mass.keys() == n.keys() == index.keys()
    for item in rows:
        assert n[item['id']] == item['whole']+item['active']
        assert abs(mass[item['id']]-item['before']) <= 2**-23 * item['before']
        assert abs(mass[item['id']]-item['float32Mass']) < 1e-8
    assert sum(n.values()) == selected['summary']['decisions']
    assert sum(mass.values()) == selected['matchedMass']
    assert schedule['weightedDecisions'] == base['weightedDecisions'] + selected['originalMass']
    assert schedule['rows'] == base['rows'] - old['rows'] + selected['summary']['turns']
    assert schedule['operations'] == Counter(base['operations']) - Counter(old['operations']) + Counter(selected['summary']['operations'])
    print(json.dumps(dict(sources=len(schedule['sources']), weighted=weighted, rows=schedule['rows'],
        physicalGraded=sum(schedule['operations'].values()), mergedSources=n.total(),
        matchedMass=mass.total(), maxRounding=max(abs(mass[x]-index[x]['before']) for x in index),
        dispositions=Counter(r['kind'] for r in rows), patterns=inventory['seen'],
        archive={k:digest(here/k) for k in ['schedule.json','inventory.json','packs.json','situations.jsonl.gz']}),indent=2))


if __name__ == '__main__':
    verify()
