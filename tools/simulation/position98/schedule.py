"""Extend the frozen pairs96 recipe with verified position views at equal source loss mass."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
from copy import deepcopy
import gzip
from hashlib import sha256
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path
import sys

import numpy as np

from prepare import ARCHIVE, HERE, ROOT, RUNS, digest, fingerprint, jsonline, records
from verify import CURRENT, FROZEN, INVENTORY, LOG, PATTERNS, STAGE, ZONE, checked, control, load
from pack import verify_pack
from verify import lane_files

spec = spec_from_file_location('schedule74', HERE.parent / 'contrasts74/schedule.py')
legacy = module_from_spec(spec)
spec.loader.exec_module(legacy)


def loss_weights(label, values, check):
    encoded = np.asarray(values, dtype='<f4')
    assert np.isfinite(encoded).all() and set(encoded.tolist()) <= {0.5, 1.}
    file = LOG / 'weights' / (label + '.f32')
    if check:
        assert file.exists()
    legacy.save(file, encoded.tobytes())
    return dict(weightFile=file.relative_to(ARCHIVE).as_posix(), weights=digest(file))


def save_record(path, obj, check):
    if check:
        assert path.is_file()
    legacy.dump(path, obj)
    return digest(path)


def merge_stats(target, piece):
    for category, counts in piece.items():
        target[category].update(counts)


def associations(entry, joint):
    """Paired coincidences on actual role IDs. No string or mention analysis."""
    before = entry['originalLinks']
    after = entry['variantLinks']
    for old, new in zip(before, after, strict=True):
        role = old['role']
        assert role == new['role']
        key = entry['source']['actions'][old['call']] + '/' + role
        assert old['layout'] == new['layout'] and old['focused'] == new['focused']
        assert old['prior'] == new['prior'] and old['last'] == new['last']
        joint['roleUses'][key] += 1
        if old['focused']:
            joint['alreadyFocused'][key] += 1
        if old['last']:
            joint['lastLookup'][key] += 1
        if old['stored'] != new['stored']:
            joint['changedIdSlot'][key] += 1
        if old['ordinal'] != new['ordinal']:
            joint['changedLeftAndRightRank'][key] += 1
    for index, op in enumerate(entry['source']['actions']):
        if op != 'tool.draw-arrow':
            continue
        measures = {}
        for name, links in [('original', before), ('variant', after)]:
            args = {link['role']: link for link in links if link['call'] == index}
            start, end = args['from'], args['to']
            assert start['id'] != end['id']
            order = dict(sourceStoredFirst=start['stored'] < end['stored'],
                         sourceAtLeft=start['ordinal']['left'] < end['ordinal']['left'],
                         sourceFirstInLayout=start['layout'] < end['layout'],
                         sourceIsFocused=start['focused'], destinationIsFocused=end['focused'],
                         sourceIsLastLookup=start['last'], destinationIsLastLookup=end['last'])
            measures[name] = order
            joint['arrows'][name] += 1
            for k, value in order.items():
                if value:
                    joint[k][name] += 1
        for k, original in measures['original'].items():
            if measures['variant'][k] != original:
                assert k in {'sourceStoredFirst', 'sourceAtLeft'}
                joint[k]['switched'] += 1


def base_evidence(control_data, groups):
    """Verify that each original scheduled row is represented exactly once."""
    summaries = Counter()
    expected = Counter()
    for key, rows in groups.items():
        original = control_data['sources'][key]
        assert original['rows'] == len(rows) and 'weights' not in original
        assert sorted(rows) == list(range(len(rows)))
        trace = checked(RUNS / key / 'input4.jsonl', original['trace'])
        data = checked(RUNS / key / 'input4.npz', original['packed'])
        metadata = load(RUNS / key / 'input4.json', original['metadata'])
        with np.load(data, allow_pickle=False) as z:
            assert len(z['dev']) == len(rows) and not z['dev'].any()
            gold = z['gold']
            mask = z['mask'] if 'mask' in z else np.ones(len(gold))
        start = 0
        for i, record in enumerate(records(trace)):
            entry = rows[i]
            source = entry['source']
            assert source['index'] == i and source['pack'] == key
            assert source['source'] == record['id'] and source['family'] == record['parent']
            assert source['traceHash'] == fingerprint(record) and source['writer'] == record['writer']
            assert source['split'] == 'train' and record['parent'] not in control_data['excludedParents']
            assert source['weight'] == 1. and entry['originalWeight'] + entry['extraWeight'] == 1.
            actions = [*source['actions'], 'STOP']
            end = start + len(actions)
            targets = gold[start:end]
            assert (targets[:, 0] == i).all() and fingerprint(targets[:, 1:].tolist()) == source['goldHash']
            assert [metadata['menu']['ops'][op] or 'STOP' for op in targets[:, 2]] == actions
            assert source['mask'] == mask[start:end].tolist() == [1.] * len(actions)
            expected.update(actions)
            for op in actions:
                summaries[op] += entry['originalWeight']
                if entry['accepted']:
                    summaries[op] += entry['extraWeight']
            if entry['accepted']:
                assert entry['originalWeight'] == entry['extraWeight'] == .5
                assert len(entry['gold']) == len(actions)
                for label, changed in zip(targets[:, 1:], entry['gold'], strict=True):
                    assert label[:2].tolist() == changed[:2]
            else:
                assert entry['originalWeight'] == 1. and entry['extraWeight'] == 0.
            start = end
        assert start == len(gold)
    assert summaries == expected
    return expected


def collection(work, replay, packs, check):
    frozen = control()
    manifest = load(work / 'manifest.json')
    excluded = set(frozen['excludedParents'])
    entries, proofs, registrations = {}, {}, {}
    pooled = defaultdict(dict)
    counts = Counter()
    summary, old, new = defaultdict(Counter), defaultdict(Counter), defaultdict(Counter)
    joint = defaultdict(Counter)
    ids, extra, campaigns = set(), set(), {}
    by_family = defaultdict(set)
    for i in range(len(manifest['lanes'])):
        path = packs.resolve() / f'lane-{i}'
        assert path.is_relative_to(RUNS / STAGE)
        proof = load(path / 'proof.json')
        assert proof['provenance'] == lane_files(work, replay, i)[0]
        for k, v in verify_pack(path, frozen, proof).items():
            assert proof[k] == v, (i, k)
        key = proof['key']
        assert key not in frozen['sources'] and key not in entries
        counts.update(proof['totals'])
        merge_stats(summary, proof['summary'])
        merge_stats(old, proof['original'])
        merge_stats(new, proof['alternate'])
        proofs[key] = digest(path / 'proof.json')
        scales = []
        for entry in records(path / 'ledger.jsonl.gz'):
            source = entry['source']
            pack, index, family = source['pack'], source['index'], source['family']
            # Lanes are compute shards. The three campaigns deliberately share
            # train families, and each campaign places a family in one lane.
            assert family not in excluded and source['split'] == 'train'
            assert campaigns.setdefault((entry['project'], family), i) == i
            if entry['accepted']:
                by_family[family].add(i)
            assert index not in pooled[pack] and source['source'] not in ids
            pooled[pack][index] = entry
            ids.add(source['source'])
            if entry['accepted']:
                assert entry['variantIndex'] == len(scales)
                assert entry['variant'] not in extra
                extra.add(entry['variant'])
                scales.append(entry['extraWeight'])
                associations(entry, joint)
        assert len(scales) == proof['entry']['rows']
        entries[key] = dict(proof['entry'], **loss_weights('view-' + str(i), scales, check))
    assert not ids.intersection(extra)
    assert len(ids) == counts['sourceRows'] == manifest['scope']
    assert len(extra) == counts['admitted'] and counts['admitted'] + counts['retainedOnly'] == len(ids)
    assert counts['sourceDecisions'] >= counts['decisions'] == summary['operations'].total()
    assert counts['admitted'] == summary['operations']['STOP'] == sum(e['rows'] for e in entries.values())
    assert joint['arrows']['original'] == joint['arrows']['variant'] == summary['operations']['tool.draw-arrow']
    assert old['role'] == new['role'] and old['reference'] == new['reference'] and old['focus'] == new['focus']
    assert old['evidence'] == new['evidence'] and old['question'] == new['question'] and old['history'] == new['history']
    assert {k: len(v) for k, v in pooled.items()} == manifest['sources']
    operations = base_evidence(frozen, pooled)
    assert operations.total() == counts['sourceDecisions']
    for k, bucket in sorted(pooled.items()):
        values = [bucket[i]['originalWeight'] for i in range(len(bucket))]
        registrations[k] = dict(rows=len(values), trace=frozen['sources'][k]['trace'],
                                paired=values.count(.5), unchanged=values.count(1.),
                                **loss_weights('base-' + Path(k).name, values, check))
    assert sum(v['paired'] for v in registrations.values()) == len(extra)
    assert set(summary['families']) == set(by_family)
    assert sum(len(v) for v in by_family.values()) == counts['families']
    counts['familyLanes'] = counts['families']
    counts['families'] = len(by_family)
    added = dict(attempts=counts['sourceRows'], verified=counts['admitted'],
                 situations=counts['finals'], families=counts['families'],
                 turns=counts['admitted'], decisions=counts['decisions'], withHistory=counts['withHistory'],
                 writers=summary['writers'], operations=summary['operations'])
    record = dict(stage=STAGE, control=CURRENT, menu=frozen['menu'], reader=frozen['reader'], zone=ZONE,
                  rows=len(extra), decisions=counts['decisions'], sources=entries, proofs=proofs,
                  originalScales=registrations, excludedParents=frozen['excludedParents'],
                  totals=counts, scopeOperations=operations, operations=summary['operations'], summary=added,
                  diagnostics=dict(counts=summary, original=old, variant=new, links=joint,
                                   familyLanes={k: sorted(v) for k, v in sorted(by_family.items())}),
                  work=digest(work / 'manifest.json'),
                  sourceRegister=manifest['sourceRegister'], ledgers='ledger.jsonl.gz beside each new input4.npz',
                  implementation={p.name: digest(p) for p in sorted(HERE.iterdir()) if p.suffix in {'.py', '.mjs'}})
    save_record(LOG / 'packs.json', record, check)
    return record


def compose(addition):
    prior = control()
    out = deepcopy(prior)
    assert prior['prior'] == digest(ARCHIVE / 'order74/schedule.json')
    assert prior['parents']['wireVSS'] == digest(RUNS / 'mass38/wireVSS-mass38-order74-731.zip')
    assert out['menu'] == addition['menu'] and out['reader'] == addition['reader']
    assert addition['stage'] == STAGE and addition['control'] == CURRENT
    assert ZONE not in out['zones'] and not out['sources'].keys() & addition['sources'].keys()
    for key, registration in addition['originalScales'].items():
        entry = out['sources'][key]
        assert 'weights' not in entry and registration['trace'] == entry['trace']
        entry.update({k: registration[k] for k in ('weights', 'weightFile')})
    out['stage'] = STAGE
    out['control'] = CURRENT
    out['sources'].update(addition['sources'])
    out['zones'][ZONE] = addition['summary']
    out['finals'][STAGE] = addition['totals']['finals']
    out['replayReports'][STAGE] = digest(LOG / 'packs.json')
    out['operations'] = Counter(out['operations']) + Counter(addition['operations'])
    # The inherited counter only includes batches with explicit float32 scales.
    # Every targeted original and its sibling together still count exactly once.
    out['weightedDecisions'] += addition['totals']['sourceDecisions']
    out['rows'] += addition['rows']
    out['added'] += addition['rows']
    out['decisionsAdded'] += addition['decisions']
    out['position'] = dict(selection=digest(LOG / 'packs.json'), controlRows=prior['rows'],
                           attempted=addition['totals']['sourceRows'], added=addition['rows'],
                           decisions=addition['decisions'], pairedDecisions=addition['decisions'],
                           unchanged=prior['rows'] - addition['rows'], extraEffectiveDecisions=0,
                           scope='Train drawings from connections86, renames86 and contrasts96 including controls.',
                           loss='Split original and variant coefficients equally. Retain the full original on omission.',
                           caution='Extra physical batches can change optimization even at equal loss coefficients.')
    assert load(ARCHIVE / 'compose71/schedule.json')['rows'] + out['added'] == out['rows']
    assert sum(v['turns'] for v in out['zones'].values()) == out['added']
    assert sum(v['decisions'] for v in out['zones'].values()) == out['decisionsAdded']
    assert [k for k in out['sources'] if k in prior['sources']] == list(prior['sources'])
    for k, old in prior['sources'].items():
        assert {field: out['sources'][k][field] for field in old} == old
    assert set(out['operations']) == set(prior['operations'])
    return out


def inventory(out, check):
    """Reuse historical coverage counts. Only new training shards are counted here."""
    sys.path.insert(0, str(HERE.parent / 'product38'))
    from exposures import packed, signature
    base = load(FROZEN / 'inventory.json', INVENTORY)
    assert base['menu'] == out['menu'] and base['schedule'] == CURRENT
    details = deepcopy(base['sources'])
    extra = Counter()
    for key, entry in out['sources'].items():
        if key in details:
            assert details[key]['rows'] == entry['rows'] and details[key]['trace'] == entry['trace']
            continue
        assert entry['zone'] == ZONE
        for row in packed(key, key + '/input4', details):
            for i, (part, active) in enumerate(row):
                assert active
                extra[signature(part)] += 1
                if i:
                    extra[signature(row[i-1][0], part)] += 1
        assert details[key]['rows'] == entry['rows'] and details[key]['trace'] == entry['trace']
    patterns = gzip.decompress(checked(FROZEN / 'patterns.tsv.gz', PATTERNS).read_bytes()).decode().splitlines()
    lines = [patterns[0]]
    activities = 0
    for line in patterns[1:]:
        first, second, link, n, hidden, control_count = line.split('\t')
        delta = extra.pop((first, second, link), 0)
        # Bijections preserve every typed adjacency and role identity.
        assert not delta or int(n) > 0
        augmented = int(n) + delta
        if second == '-':
            activities += augmented
        lines.append('\t'.join([first, second, link, str(augmented), hidden, control_count]))
    assert not extra and len(lines) == base['total'] + 1
    assert activities == sum(out['operations'].values()) - out['rows']
    if check:
        assert (LOG / 'patterns.tsv.gz').is_file()
    legacy.save(LOG / 'patterns.tsv.gz', gzip.compress(('\n'.join(lines) + '\n').encode(), mtime=0))
    inv = dict(base, sources=details, schedule=digest(LOG / 'schedule.json'))
    save_record(LOG / 'inventory.json', inv, check)
    return inv


def main():
    if not __debug__:
        raise RuntimeError('Use the interpreter with assertions enabled')
    parser = ArgumentParser(description=__doc__)
    for k in ('work', 'replay', 'packs'):
        parser.add_argument(k, type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    if args.check:
        assert (LOG / 'schedule.json').exists()
    addition = collection(args.work, args.replay, args.packs, args.check)
    out = compose(addition)
    legacy.verify(out)
    report = inventory(out, args.check)
    print(jsonline(dict(stage=STAGE, totals=addition['totals'], schedule=report['schedule'],
                        inventory=digest(LOG / 'inventory.json'), menu=report['menu'],
                        seen=report['seen'], empty=report['empty'], scope=out['position'])))


if __name__ == '__main__':
    main()
