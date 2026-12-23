"""Replace only the training pieces lane. Retain whole rows and decision mass."""
from collections import Counter
from copy import deepcopy
import gzip
import importlib.util
import json
from pathlib import Path
import sys

import numpy as np

from pack import control, digest, here, key, logs, plan, read, root, source_rows, stage, verify

dest = logs / stage
runs = root / 'runs'
load = importlib.util.spec_from_file_location('schedule', here.parent / 'contrasts74/schedule.py')
common = importlib.util.module_from_spec(load)
load.loader.exec_module(common)
assert common.logs == logs

def scales(name, values, lengths):
    assert len(values) == len(lengths) and np.all(values > 0) and np.isfinite(values).all()
    file = dest / (Path(name).name + '.f32')
    common.save(file, values.astype('<f4').tobytes())
    total = sum(float(v) * int(n) for v, n in zip(values, lengths, strict=True))
    return dict(weightFile=file.relative_to(logs).as_posix(), weights=digest(file)), total


def build(frozen, folder):
    base = read(logs/'paths100/schedule.json', control)
    original = read(logs/'paths100/packs.json', base['contrast']['selection'])
    assert base['stage'] == 'paths100' and base['parent'] == 'order74'
    assert base['menu'] == digest(logs/'product38/menu.json')
    replacements, reg, reports = {}, {}, {}
    aggregate, operations, reasons, writers = Counter(), Counter(), Counter(), Counter()
    coalesced, combined_whole = Counter(), Counter()
    by_kind, families, rows = {}, {}, {}
    mass = 0.
    for i in range(5):
        prepared = plan(folder, i, frozen)
        lane = folder / f'lane-{i}'
        report = prepared['report']
        assert report['reader'] == base['reader']
        old = f'mass38/paths100-pieces-{i}'
        whole = f'mass38/paths100-whole-{i}'
        new = key(i)
        assert new not in base['sources']
        for k in [whole, old]:
            assert base['sources'][k] == original['sources'][k] and 'weights' not in base['sources'][k]
        path = runs / new
        reference = read(path/'proof.json')
        assert reference['source'] == digest(lane/'report.json') and reference['fold'] == i
        for short, sha in reference['outputs'].items():
            assert digest(path/short) == sha
        for short, sha in reference['scripts'].items():
            assert digest(here/short) == sha
        for name, sha in reference['helpers'].items():
            assert digest(frozen/name) == sha
        meta = read(path/'input4.json')
        assert meta['accepted'] == report['outputs']['evidence.jsonl.gz']
        assert meta['menu'] == read(runs/old/'input4.json')['menu']
        assert meta['input'] == 'input4'
        with np.load(path/'input4.npz', allow_pickle=False) as archive:
            matrices = {k: archive[k] for k in ['gold', 'lens', 'types', 'wire', 'memory', 'dev']}
            assert 'mask' not in archive and 'atoms' in archive
        active = prepared['metadata']
        actual = verify(matrices, meta['menu'], active, prepared['targets'])
        assert actual == reference['operations']
        assert meta['rows'] == len(active) == actual['STOP']
        assert meta['withHistory'] == sum(bool(t['turn']) for t in active)
        assert [json.loads(b) for b in (path/'input4.jsonl').read_bytes().splitlines()] == [t['trace'] for t in active]
        operations.update(actual)
        writers.update(meta['writer'])
        reasons.update(report['reasons'])
        whole_rows = source_rows(base, i, 'whole')
        prior_parts = source_rows(base, i, 'pieces')
        shared = {x['id'] for x in prepared['situations'] if x['kind'] == 'existingWhole'}
        for pool, counter in [(prior_parts, coalesced), (whole_rows, combined_whole)]:
            for row in pool:
                if row['situation'] in shared:
                    counter.update(c['type'] for c in row['calls'])
                    counter['STOP'] += 1
        for row in whole_rows:
            assert row['situation'] not in rows
            n = len(row['targets'])
            rows[row['situation']] = dict(id=row['situation'], parent=row['parent'], kind='wholeOnly',
                original=0, whole=n, active=0, weight=1, before=n, float32Mass=float(n))
        a, old_mass = scales(whole, prepared['wholeScales'], [len(q['targets']) for q in whole_rows])
        b, new_mass = scales(new, prepared['piecesScales'], list(map(len,prepared['targets'])))
        mass += old_mass + new_mass
        replacements[old] = new
        reg[whole] = dict(base['sources'][whole], **a)
        reg[new] = dict(rows=meta['rows'], trace=meta['trace'], accepted=meta['accepted'],
            packed=digest(path/'input4.npz'), overlap=meta['overlap'], metadata=digest(path/'input4.json'),
            encoder=meta['encoder'], writer='paths100', zone='paths100', **b)
        for item in prepared['situations']:
            prior = rows.get(item['id'])
            assert (prior is not None) == bool(item['whole'])
            if prior:
                assert prior['kind'] == 'wholeOnly' and prior['whole'] == item['whole']
            rows[item['id']] = item
        reports[str(i)] = dict(replay=digest(lane/'report.json'), proof=digest(path/'proof.json'),
            files=report['outputs'], status=report['status'], reasons=report['reasons'], counts=report['counts'],
            original=prepared['old'], active=prepared['new'], mass=old_mass+new_mass)
        aggregate.update(report['counts'])
        for item in prepared['situations']:
            desc = by_kind.setdefault(item['kind'],Counter())
            desc.update(situations=1, original=item['original'], active=item['active'],
                        whole=item['whole'], massBefore=item['before'], massAfter=item['float32Mass'])
    assert len(rows) == original['summary']['retained']
    for item in rows.values():
        family = families.setdefault(item['parent'], Counter())
        family.update(before=item['before'], after=item['float32Mass'], situations=1)
    assert set(families) == set(original['families'])
    assert sum(x['before'] for x in rows.values()) == original['decisions']
    assert abs(sum(x['float32Mass'] for x in rows.values()) - mass) < 1e-6
    assert abs(mass-original['decisions']) <= np.finfo(np.float32).eps*original['decisions']
    assert operations.total() == aggregate['activeDecisions']
    assert sum(original['lanes']['pieces']['operations'].values()) == aggregate['originalDecisions']
    control_ops = Counter(original['lanes']['pieces']['operations'])
    assert all(operations[k] + coalesced[k] == control_ops[k] and combined_whole[k] == coalesced[k]
               for k in control_ops if k not in ['STOP','tool.draw-find'])
    assert operations['STOP'] <= control_ops['STOP'] and operations['tool.draw-find'] <= control_ops['tool.draw-find']
    flat = original['lanes']['whole']
    updated = operations + Counter(flat['operations'])
    counts = dict(original['summary'], operations=updated, turns=updated['STOP'], decisions=updated.total(),
        writers=writers+Counter(flat['summary']['writers']), withHistory=aggregate['withHistory'],
        situations=original['summary']['situations']-by_kind.get('existingWhole',{}).get('situations',0))
    assert counts['turns'] == counts['withHistory'] + counts['situations']
    detail = gzip.compress((''.join(json.dumps(rows[k], separators=(',',':'))+'\n' for k in sorted(rows))).encode(),mtime=0)
    common.save(dest/'situations.jsonl.gz', detail)
    pack = dict(stage=stage, control=control, original=base['contrast']['selection'],
        implementation=digest(Path(__file__)), replayFolder=folder.relative_to(runs).as_posix(), lanes=reports,
        reader=base['reader'], menu=base['menu'], files=reg, sources=replacements,
        originalSummary=original['summary'], summary=counts, reasons=reasons, byKind=by_kind,
        oldSteps=aggregate['originalSteps'], newSteps=aggregate['activeSteps'], referenceOperations=control_ops,
        selectedOperations=operations, absorbedByWhole=coalesced, retainedWholeOperations=combined_whole,
        originalMass=original['decisions'], matchedMass=mass,
        situations=digest(dest/'situations.jsonl.gz'), families=families,
        scope='Verified multi-goal graph teaching only. All intact rows stay. Merged weights preserve per-situation decision mass.')
    common.dump(dest/'packs.json',pack)
    result = deepcopy(base)
    result['sources'] = {replacements.get(k,k):reg.get(replacements.get(k,k),v) for k,v in base['sources'].items()}
    assert set(result['sources']) == (set(base['sources'])-set(replacements)) | set(replacements.values())
    old_zone = original['summary']
    delta_rows = counts['turns']-old_zone['turns']
    delta_decisions = counts['decisions']-old_zone['decisions']
    result['stage'], result['control'] = stage, control
    result['weightedDecisions'] += original['decisions']
    result['rows'] += delta_rows
    result['added'] += delta_rows
    result['decisionsAdded'] += delta_decisions
    result['operations'] = Counter(base['operations']) - control_ops + operations
    result['zones']['paths100'] = counts
    result['finals']['paths100'] = counts['turns']
    result['replayReports'][stage] = digest(dest/'packs.json')
    result['contrast'] = dict(selection=digest(dest/'packs.json'), previous=base['contrast'], controlRows=base['rows'],
        added=delta_rows, decisions=delta_decisions, implementation=pack['implementation'], scope=pack['scope'])
    assert result['rows'] == result['operations']['STOP']
    assert sum(t['turns'] for t in result['zones'].values()) == result['added']
    assert sum(t['decisions'] for t in result['zones'].values()) == result['decisionsAdded']
    assert result['rows'] == read(logs/'compose71/schedule.json')['rows'] + result['added']
    print('Reference',old_zone,'active',counts,'reasons',reasons,'mass',mass)
    common.verify(result)


if __name__ == '__main__':
    assert len(sys.argv)==3, 'schedule.py FROZEN_ROOT RUN'
    build(Path(sys.argv[1]).resolve(),Path(sys.argv[2]).resolve())
