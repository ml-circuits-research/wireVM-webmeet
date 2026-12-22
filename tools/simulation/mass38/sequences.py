"""Audit whole typed programs versus adjacent calls on unchanged public development cases."""
import sys
import json
from pathlib import Path
from collections import Counter

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent / 'product38'))
import exposures as e

out = e.root / 'tests/lineage/simulation/mass38'
web = e.root.parent / 'nlu-demo/benchmarks/webmeet'
cases = web / 'cases/context'
results = web / 'results/context/stories35'
modes = ('toolVSS', 'wireVSS')


def read(path):
    return list(map(json.loads, path.read_bytes().splitlines()))


def signature(items):
    # Renumber object identities jointly across the turn, preserving slot order.
    objects = {}
    return tuple((call['key'], tuple((slot, objects.setdefault(value, len(objects)))
                                     for slot, value in refs)) for call, refs in items)


def windows(entries):
    return [e.signature(a, b) for (a, active), (b, enabled) in zip(entries, entries[1:])
            if active and enabled]


def audit(stage):
    source = e.load(out / (stage + '.json'))
    provenance = {}
    full, adjacent = Counter(), Counter()
    for key, pack in source['sources'].items():
        if isinstance(pack, str):
            continue
        count = 0
        for entries in e.packed(key, pack['source'], provenance):
            count += 1
            adjacent.update(windows(entries))
            if all(active for _, active in entries):
                full[signature([x for x, _ in entries])] += 1
        assert source['rows'][key] == count
    ids = [r['id'] for r in read(cases / 'clutter/requests.jsonl')]
    ids += [t['id'] for story in read(cases / 'stories35/goals.jsonl') for t in story['turns']]
    assert len(set(ids)) == 384
    grades, hashes = {}, {}
    for mode in modes:
        key = f'{mode}-mass38-{stage}-731'
        weights = e.load(e.root / 'models' / mode / 'weights/candidates/mass38' / (key + '.json'))['sha256']
        edits = results / 'controls' / key / 'diagram.jsonl'
        stories = results / 'runs' / key / 'grades.jsonl'
        rows = read(edits)
        assert all(r['weights'] == weights for r in rows)
        assert e.load(stories.with_name('summary.json'))['weights'] == weights
        grades[mode] = {r['id']:r['pass'] for r in rows + [t for t in read(stories) if t['history']=='own']}
        assert set(ids) == set(grades[mode])
        hashes[mode] = dict(weights=weights, edits=e.sha(edits.read_bytes()), grades=e.sha(stories.read_bytes()))
    table, totals = [], {}
    for case, (panel, entries) in zip(ids, e.panels(provenance), strict=True):
        key = signature([x for x, _ in entries])
        pair = [adjacent[x] for x in windows(entries)]
        total = totals.setdefault(panel, Counter())
        hits = {mode: bool(grades[mode][case]) for mode in modes}
        table.append(dict(id=case, panel=panel, signature=key, whole=full[key], adjacent=pair, passed=hits))
        for group in ('all', 'length' + str(len(key))):
            total[group] += 1
            total[group + '.seen'] += int(full[key] > 0)
            for mode in modes:
                total[group + '.' + mode + ('.seen' if full[key] else '.unseen')] += int(hits[mode])
        total['pairs'] += len(pair)
        total['pairsSeen'] += sum(n > 0 for n in pair)
    assert provenance == source['sources']
    assert len(adjacent) == source['coverage']['pair']['covered']
    report = dict(stage=stage, evidence=hashes, counts=totals, rows=table)
    e.save(out / (stage + '-sequences.json'), (json.dumps(report, separators=(',', ':'))+'\n').encode())
    for name, c in totals.items():
        print(stage, name, {k:v for k,v in c.items() if not any(m in k for m in modes)})


for name in ('query', 'pairs'):
    audit(name)
