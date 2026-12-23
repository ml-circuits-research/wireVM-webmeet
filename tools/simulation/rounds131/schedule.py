"""Append verified rounds131 follow-ups to the complete sketch127 schedule."""
from collections import Counter
import gzip
import json
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0, str(here.parent))
from paths100.schedule import control, read, digest, logs, runs

name = 'rounds131'
source = logs/'sketch127/schedule.json'
parent = 'c851906817202c3164a23b1f92e63ffc95b5c4407b1707ee84d62dcd2b815c57'


def accepted(ledger, blocked, development):
    """Keep each verified training prefix, even if its next edit failed."""
    rows = {}
    for i, case in enumerate(ledger):
        family, role = case['parent'], case['role']
        assert case['packet']*100 + case['index'] == i
        assert case['id'] == f'{name}-{i:05d}'
        assert case['quarantine'] == (family in blocked)
        assert case['fold'] == ('development' if family in development else 'train')
        assert role == ('quarantine' if family in blocked else case['fold'])
        first, second = (case['verified'][k] for k in ('first', 'second'))
        assert not second or first
        assert [s['verified'] for s in case['steps']] == [first, second]
        if role != 'train':
            continue
        before = case['opening']['after']
        for turn, step in enumerate(case['steps'], 1):
            if not step['verified']:
                break
            uid = case['id'] + '-followup-' + str(turn)
            assert uid == step['id'] and uid not in rows
            assert step['before']['scene'] == before and len(step['before']['exchanges']) == turn
            assert step['after'] and step['after'] != before
            rows[uid] = (family, case['writer'], turn, before, step['after'])
            before = step['after']
    return rows


def check_trace(trace, expected):
    """Match by ID so no substitution can hide behind the correct row count."""
    uid = trace['id']
    assert uid in expected, uid
    assert expected[uid] == tuple(trace[k] for k in ('parent', 'writer', 'turns', 'before', 'after'))
    ctx = trace['context']
    assert ctx['condition'] == 'input4' and ctx['history'] > 0
    assert ctx['turns'] == ['user', 'assistant'] * trace['turns']
    del expected[uid]


def check_exposure(c, lock, base, development):
    for k in ('internalOverlap', 'priorInputs', 'priorThemeExposure'):
        assert lock[k] == c[k]
    assert not c['heldViolation']
    assert c['internalOverlap'] == dict(distinct=0, train=0, development=0, hits=[])
    prior = c['priorInputs']
    assert prior['scanned'] == base['rows'] and not prior['heldInputs']
    assert set(prior['shards']) == set(base['sources'])
    assert prior['matchedOpenings'] == prior['expectedOpenings'] == c['counts']['train']['attempts']
    # Reused topics are disclosed independently of the exact input comparison.
    themes = c['priorThemeExposure']
    assert set(themes['byFamily']) <= development
    assert themes['families'] == len(themes['byFamily'])
    assert themes['rows'] == len(lock['oldThemeRows'])
    assert themes['byFamily'] == Counter(r[2] for r in lock['oldThemeRows'])
    assert themes['bySource'] == Counter(r[0] for r in lock['oldThemeRows'])
    assert c['inheritedTrainingRows'] == sum(lock['priorExposure'].values())
    assert c['lexicalOverlap'] == {k:v for k,v in lock['lexicalOverlap'].items() if k != 'hits'}


def check_counts(data, c):
    info, train, total = data['summary'], c['counts']['train'], c['counts']['all']
    ops = Counter(data['operations'])
    assert info['attempts'] == c['attempts'] == total['attempts'] == 6000
    assert (info['verified'], info['verifiedBoth']) == (total['first'], total['second'])
    assert info['retained'] == info['situations'] == train['first']
    assert info['retainedBoth'] == train['second']
    assert train['firstOnly'] == train['first'] - train['second']
    assert train['first'] + train['second'] == train['followups'] == data['rows']
    assert ops['STOP'] == info['withHistory'] == info['turns'] == train['followups']
    assert info['operations'] == data['operations']
    assert ops.total() == data['decisions'] == info['decisions']
    assert ops == Counter(c['operations']['train/accepted']) + Counter(STOP=data['rows'])
    assert all(k == 'STOP' or k.startswith('tool.draw-') for k in ops)
    # Every complete pair has one placement. A valid prefix may have none.
    assert train['second'] <= ops['tool.draw-place'] <= train['first']
    return ops


def compose():
    assert digest(source) == parent
    out = read(source)
    path, work = logs/name, runs/name
    pack = path/'packs.json'
    data, c = read(pack), read(path/'collection.json')
    assert data['stage'] == data['source'] == data['zone'] == c['stage'] == name
    assert data['control'] == c['control'] == parent
    assert c['parent'] == out['stage'] == 'sketch127'
    assert c['menuControl'] == out['control'] == digest(logs/'paths100/schedule.json')
    assert c['source'] == data['packing']['tools/simulation/rounds131/pack.py'] == digest(here/'pack.py')
    assert data['collection'] == digest(path/'collection.json')
    assert data['coverage'] == c['ledger'] == digest(work/'ledger.jsonl.gz')
    assert data['overlap'] == c['overlap'] == digest(work/'overlap.json')
    assert c['probe'] is None and c['forced'] and not c['policyInference']
    assert c['reader'] == data['reader'] == out['reader']
    assert c['menu'] == data['menu'] == out['menu'] == digest(logs/'product38/menu.json')
    assert out['parent'] == 'order74' and out['prior'] == digest(logs/'order74/schedule.json')
    assert out['parents']['wireVSS'] == digest(runs/'mass38/wireVSS-mass38-order74-731.zip')
    assert out['contrast']['selection'] == digest(source.with_name('packs.json'))
    old = read(source.with_name('packs.json'))
    for key in ('counts', 'shards', 'excludedParents', 'developmentParents', 'priorThemeExposure',
                'priorInputs', 'lexicalOverlap', 'inheritedTrainingRows'):
        assert data[key] == c[key]
    dev, blocked = set(data['developmentParents']), set(data['excludedParents'])
    assert dev == set(old['developmentParents']) and len(dev) == 69
    assert set(old['excludedParents']) | set(out['excludedParents']) <= blocked
    assert not dev.intersection(old['families'])
    assert not (blocked | dev).intersection(data['families'])
    lock = read(work/'overlap.json')
    assert blocked == set(lock['prior']) | set(lock['excludeParents'])
    check_exposure(c, lock, out, dev)
    ops = check_counts(data, c)
    with gzip.open(work/'ledger.jsonl.gz', 'rb') as file:
        ledger = list(map(json.loads, file))
    assert len(ledger) == c['attempts']
    wanted = accepted(ledger, blocked, dev)
    info, n = data['summary'], data['rows']
    assert len(wanted) == n and sum(t[2] == 1 for t in wanted.values()) == info['retained']
    assert name not in out['zones'] and not out['sources'].keys() & data['sources'].keys()
    assert set(data['sources']) == set(data['proofs']) == {f'mass38/{name}-{i}' for i in range(5)}
    families, writers, packed = {}, Counter(), Counter()
    for key, meta in data['sources'].items():
        folder, shard = runs/key, data['shards'][Path(key).name]
        assert digest(folder/'proof.json') == data['proofs'][key]
        assert digest(folder/'input4.json') == meta['metadata']
        proof = read(folder/'proof.json')
        assert meta['zone'] == meta['writer'] == name
        assert meta['encoder'] == data['packing']['tools/simulation/fit31/encode.mjs']
        assert proof['implementation'] == data['packing']
        assert proof['collection'] == data['collection'] and proof['entry'] == meta
        assert proof['key'] == key and proof['lane'] == shard['lane'] == 'followup'
        assert proof['withHistory'] == meta['rows'] == shard['rows'] == proof['operations']['STOP']
        assert proof['operations'] == shard['operations'] and proof['situations'] == shard['situations']
        assert not families.keys() & proof['families'].keys()
        families.update({k:{'followup':v} for k,v in proof['families'].items()})
        writers.update(proof['writers'])
        packed.update(proof['operations'])
        with (folder/'input4.jsonl').open('rb') as file:
            for trace in map(json.loads, file):
                check_trace(trace, wanted)
    assert not wanted, list(wanted)[:3]
    assert families == data['families'] and len(families) == info['families']
    assert writers == info['writers'] and writers.total() == n
    assert packed == ops and sum(s['rows'] for s in data['sources'].values()) == n
    out['stage'], out['control'] = name, parent
    out['contrast'] = dict(selection=digest(pack), controlRows=out['rows'], added=n,
        decisions=ops.total(), coverage=data['coverage'], implementation=digest(Path(__file__)),
        lanes=['followup'], previous=out['contrast'], publicQuarantine=data['excludedParents'],
        oldTopicExposure=data['inheritedTrainingRows'], internal=data['developmentParents'],
        priorThemeExposure=data['priorThemeExposure'], lexicalOverlap=data['lexicalOverlap'],
        priorInputs=data['priorInputs'], internalOverlap=c['internalOverlap'],
        retained=info['retained'], retainedBoth=info['retainedBoth'], firstOnly=c['counts']['train']['firstOnly'],
        unit='One verified edit turn with its opening and all committed exchanges.',
        scope='Preserve every sketch127 row. Keep the first verified edit even if the second failed.')
    out['sources'].update(data['sources'])
    out['zones'][name] = info
    out['finals'][name] = n
    out['replayReports'][name] = data['collection']
    out['operations'] = Counter(out['operations']) + ops
    out['rows'] += n
    out['added'] += n
    out['decisionsAdded'] += ops.total()
    assert read(logs/'compose71/schedule.json')['rows'] + out['added'] == out['rows']
    assert sum(v['turns'] for v in out['zones'].values()) == out['added']
    assert sum(v['decisions'] for v in out['zones'].values()) == out['decisionsAdded']
    assert not set(ops).intersection(out['missing'])
    return out


if __name__ == '__main__':
    control.verify(compose())
