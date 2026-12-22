"""Independent structural checks on a lane before it reaches the ordinary training encoder."""
from collections import Counter, defaultdict
from itertools import chain
import json
from pathlib import Path

from prepare import ARCHIVE, CONTROL, EDITS, HERE, PAIRS, ROOT, RUNS, digest, fingerprint, records

CURRENT = '47e93ea3f22aeb79c0ef22ac25924ebd0d31d8c9bb1d3f951ba3bc13206ee7dc'
INVENTORY = 'a7d1ad9e0501a962ff2bbfca78abc197f49da51e8841168f15eb3a68570af48d'
PATTERNS = '0d5384ca02ac62b0690726801abe710f167595143cade0632bef8b6da9a103e6'
FROZEN = ARCHIVE / 'pairs96'
STAGE = 'position98'
LOG = ARCHIVE / STAGE
ZONE = 'position'
KEYS = ('say', 'syntax', 'sourceOrder', 'reply', 'replySyntax')
KEEP = ('parent', 'writer', 'split', 'situation', 'initialQuestion', 'openingAxis', 'opening', 'kind',
        'pair', 'isFinal', 'pairComplete', 'pairStatus', 'cell', 'packet', 'packetIndex')


def checked(path, expected):
    assert digest(path) == expected, path
    return path


def load(path, expected=None):
    if expected:
        checked(path, expected)
    return json.loads(path.read_bytes())


def control():
    frozen = load(FROZEN / 'schedule.json', CURRENT)
    assert frozen['control'] == CONTROL and frozen['contrast']['selection'] == PAIRS
    assert frozen['stage'] == 'pairs96' and frozen['parent'] == 'order74'
    assert digest(ARCHIVE / 'product38/menu.json') == frozen['menu']
    assert frozen['reader']['model'] == digest(ROOT.parent / 'nlu-demo/docs/build/nlu/rvss.zip')
    assert frozen['reader']['bundle'] == digest(ROOT.parent / 'soplang-nlu/portableLib/dist/soplang-nlu.mjs')
    return frozen


def lane_files(work, replay, index):
    prior = control()
    manifest = load(work / 'manifest.json')
    assert manifest['stage'] == STAGE and manifest['split'] == 'train'
    assert manifest['blend86'] == CONTROL and manifest['pairs96'] == PAIRS
    assert manifest['reader'] == prior['reader'] and manifest['controlRows'] == prior['rows']
    refs = load(work / 'sources.json', manifest['sourceRegister'])['files']
    assert refs[(HERE / 'prepare.py').relative_to(ROOT.parent).as_posix()]['sha256'] == digest(HERE / 'prepare.py')
    for key, n in manifest['sources'].items():
        e = prior['sources'][key]
        assert n == e['rows']
        for name, tag in [('input4.npz', 'packed'), ('input4.jsonl', 'trace'), ('input4.json', 'metadata')]:
            assert refs[(RUNS / key / name).relative_to(ROOT.parent).as_posix()]['sha256'] == e[tag]
    lane = manifest['lanes'][index]
    source = checked(work / lane['file'], lane['sha256'])
    header = replay / f'lane-{index}.json'
    report = load(header)
    assert report['index'] == index and report['prepared'] == digest(work / 'manifest.json')
    assert report['input'] == lane['sha256'] and report['reader'] == prior['reader']
    assert report['weightsLoaded'] is False and report['selection'] == 'archived labels only'
    for name, h in report['code'].items():
        checked(HERE / name, h)
    data = checked(replay / f'lane-{index}.jsonl.gz', report['archive'])
    return dict(prepared=report['prepared'], receipt=digest(header), raw=report['archive'],
                lane=index, input=lane['sha256'], reader=report['reader'], code=report['code'],
                control=CURRENT, sourceRegister=manifest['sourceRegister']), source, data, lane, report['tally']


def check_board(old, new, delta):
    ids = delta['ids']
    relabel = lambda key: ids.get(key, key)
    assert {k: v for k, v in old.items() if k not in ['layout', 'objects']} == {
        k: v for k, v in new.items() if k not in ['layout', 'objects']}
    assert new['layout'] == dict(old['layout'], order=[relabel(t) for t in old['layout']['order']])
    assert [x['id'] for x in new['objects']] == [x['id'] for x in old['objects']]
    by_id = {x['id']: x for x in new['objects']}
    for q in old['objects']:
        name = q['id']
        x = delta['x'].get(name, q['x'])
        assert by_id[relabel(name)] == dict(q, id=relabel(name), x=x, start=relabel(q['start']),
                                             end=relabel(q['end']), members=list(map(relabel, q['members'])))
    assert sorted(o['x'] for o in old['objects']) == sorted(o['x'] for o in new['objects'])


def map_calls(calls, ids):
    return [dict(c, args={key: ids.get(v, v) if key in {'target', 'from', 'to'} else v
                         for key, v in c['args'].items()}) for c in calls]


def mode_for(n):
    return 'none' if n == 0 else 'one' if n == 1 else 'several'


def compare(before, after, change, step, replayed, source=None):
    ids = change['ids']
    assert before['ops'] == after['ops'] == [t['type'] for t in step['calls']]
    assert before['edits'] == after['edits'] == sum(t in EDITS for t in before['ops'])
    assert before['content'] == after['content'] == {k: fingerprint(step[k]) for k in KEYS}
    assert all(step[k] == replayed[k] for k in KEYS)
    assert before['prior'] == after['prior'] and before['profileAfter'] == after['profileAfter']
    assert before['exchange'] == after['exchange'] == replayed['exchange']
    assert before['outcome'] == step['afterDigest'] and after['outcome'] == replayed['afterDigest']
    assert before['expectedStart'] == step['expectedStart'] and after['expectedStart'] == replayed['expectedStart']
    assert before['context'] == after['context'] and before['context']['condition'] == 'input4'
    assert before['focusBefore'] == step['focus']
    assert ids.get(step['focus'], step['focus']) == replayed['focus'] == after['focusBefore']
    assert ids.get(before['focusAfter'], before['focusAfter']) == after['focusAfter']
    assert replayed['calls'] == map_calls(step['calls'], ids)
    check_board(step['scene'], replayed['scene'], change)
    assert fingerprint(replayed['scene']) == after['before']
    for a, b in zip(before['lookups'], after['lookups'], strict=True):
        assert a['status'] == 'found' and len(a['objects']) == 1
        assert b == dict(a, objects=[ids[o] for o in a['objects']])
        if change['move']:
            assert not a['guessed'] and not a['skipped'] and a['basis']
            assert all(set(x.split()) <= {'kind', 'label', 'focus', 'colour', 'shape', 'size'} for x in a['basis'])
    for a, b in zip(before['receipts'], after['receipts'], strict=True):
        assert b == (dict(a, matches=[ids[o] for o in a['matches']]) if 'matches' in a else a)
    for a, b in zip(before['links'], after['links'], strict=True):
        for k in ['call', 'role', 'focused', 'prior', 'last', 'layout']:
            assert a[k] == b[k]
        assert a['id'] == step['calls'][a['call']]['args'][a['role']]
        assert ids[a['id']] == b['id'] and a['stored'] != b['stored']
        assert (a['ordinal'] != b['ordinal']) == change['move']
    for a, b in zip(before['labels'], after['labels'], strict=True):
        assert a[:2] == b[:2]
    if source:
        assert source['mask'] == [1.] * len(before['labels']) and source['weight'] == 1.
        assert before['labels'] == source['gold'] and before['source'] == after['source'] == source['source']
        assert before['before'] == source['trace']['before'] and before['context'] == source['trace']['context']
        assert before['ops'] == source['actions'] and before['edits'] == source['edits']
        assert step['exchange'] == before['exchange']
    else:
        check_board(step['after'], replayed['after'], change)
        assert before['source'] is None and before['ops'] == ['tool.profile-ask']


def check_group(task, record):
    assert all(task[k] == record[k] for k in ('project', 'group', 'family', 'split'))
    assert record['split'] == 'train'
    assert [x['plan']['id'] for x in task['cases']] == record['cases']
    items = list(chain.from_iterable(c['rows'] for c in task['cases']))
    for item, ref in zip(items, record['source'], strict=True):
        src = item['source']
        assert ref == {**{k: v for k, v in src.items() if k not in {'order', 'gold', 'trace'}},
                       'orderHash': fingerprint(src['order']), 'goldHash': fingerprint(src['gold']),
                       'traceHash': fingerprint(src['trace'])}
    if not record['accepted']:
        assert record['failure'] and 'rows' not in record
        for ref in record['source']:
            yield ref, None, None, None
        return
    assert record['reproduced'] and 'failure' not in record
    change = record['change']
    plan = task['cases'][0]['plan']
    seed = plan['scene']
    ids = change['ids']
    assert change['original'] == fingerprint(seed)
    assert len(ids) == len(seed['objects']) and set(ids) == set(ids.values())
    assert all(ids[o['id']] != o['id'] for o in seed['objects'] if o['kind'] == 'node')
    assert change['constructionRevisions'] > 0
    if change['move']:
        assert record['placement'] == 'verified-nonspatial'
        assert all(g['mode'] in {'name', 'selection', 'colour', 'shape', 'size', 'pronoun'}
                   for g in plan.get('goal', {}).get('references', []))
    assert len(record['source']) == len(record['rows'])
    row_index = 0
    for case, original, variant in zip(task['cases'], record['originals'], record['variants'], strict=True):
        offset = len(case['rows'][0]['row']['history'])
        assert len(original) == len(variant) == len(case['rows']) + offset
        assert change['rebuilt'] == variant[0]['before']
        if offset:
            assert offset == 1
            compare(original[0], variant[0], change, case['rows'][0]['row']['history'][0],
                    record['rows'][row_index]['history'][0])
        for turn, item in enumerate(case['rows']):
            previous, new = original[offset + turn], variant[offset + turn]
            source, row = item['source'], item['row']
            copy = record['rows'][row_index]
            assert copy['id'] == 'position98-' + row['id']
            assert all(copy.get(k) == row.get(k) for k in KEEP)
            assert len(copy['history']) == len(row['history']) == offset + turn
            for j, (past, new_past) in enumerate(zip(row['history'], copy['history'], strict=True)):
                assert all(past[k] == new_past[k] for k in KEYS)
                assert map_calls(past['calls'], ids) == new_past['calls']
                assert new_past['afterDigest'] == variant[j]['outcome'] == fingerprint(new_past['after'])
                check_board(past['after'], new_past['after'], change)
            compare(previous, new, change, row, copy, source)
            if offset + turn:
                assert new['before'] == variant[offset + turn - 1]['outcome']
            assert copy['position98'] == dict(source=row['id'], pack=source['pack'], index=source['index'],
                                              mask=source['mask'], weight=source['weight'] / 2, group=task['group'])
            yield record['source'][row_index], previous, new, copy
            row_index += 1
    assert row_index == len(record['rows'])


def observations(stats, proof):
    for link in proof['links']:
        stats['role'][link['role']] += 1
        stats['reference']['previous-result' if link['last'] else
                           'older-result' if link['prior'] else 'no-earlier-lookup'] += 1
        stats['focus']['focused' if link['focused'] else 'other'] += 1
        stats['rankFromLeft'][str(link['ordinal']['left'])] += 1
        stats['rankFromRight'][str(link['ordinal']['right'])] += 1
        stats['storageIndex'][str(link['stored'])] += 1
    for t in proof['lookups']:
        for basis in t['basis']:
            stats['evidence'][basis] += 1
    stats['question']['pending' if proof['prior'] else 'none'] += 1
    stats['history'][','.join(proof['context']['turns']) or 'none'] += 1
    stats['edits'][mode_for(proof['edits'])] += 1


def proposals(work, replay, index, control_data):
    provenance, source, archive, lane, total = lane_files(work, replay, index)
    def iterate():
        groups = rows = reproduced = added = 0
        for plan, record in zip(records(source), records(archive), strict=True):
            assert plan['family'] not in control_data['excludedParents']
            groups += 1
            for ref, old, new, row in check_group(plan, record):
                rows += 1
                added += int(row is not None)
                reproduced += int(record['reproduced'])
                yield record, ref, old, new, row
        assert groups == total['groups'] == lane['groups']
        assert rows == total['rows'] == lane['rows']
        assert added == total['admitted'] and reproduced == total['reproduced']
    return provenance, iterate()
