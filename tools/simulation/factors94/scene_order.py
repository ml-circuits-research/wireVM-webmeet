"""Supplement the strict check with an exact, lossless key-order witness."""
import argparse
from collections import Counter, defaultdict
import csv
import gzip
import json
from pathlib import Path

from audit import save, table
from packs import ROOT, RUNS, Sources
from scene_check import compact, compare, FIELDS, source_for

# wireVMTools/common/state.mjs drawing() and wireVMTools/diagram/ends.mjs.
# Every existing key and value is retained. No extra keys or defaults are added.
OBJECT = ('id', 'kind', 'label', 'colour', 'background', 'size', 'shape', 'style',
          'members', 'start', 'end', 'route', 'x', 'y', 'width', 'height', 'font',
          'tail', 'tip', 'startcap', 'endcap', 'routing')


def ordered(scene):
    objects = [{k: o[k] for k in OBJECT if k in o} for o in scene['objects']]
    out = dict(scene, objects=objects)
    return out if out == scene else None


def linked(t, parent, scene, after, calls, syntax, i):
    return (t.get('parent') == parent and t['turns'] == i and t['labels'] == compact(calls)
            and t['input'] == compact(syntax) and t['before'] == compact(scene) and t['after'] == after)


def collect(src, key, targets, frozen):
    # Match the exact traces already verified in the strict check.
    trace = src.check(RUNS/key/'input4.jsonl', src.s['sources'][key]['trace'])
    with trace.open('rb') as f:
        rows = {i:json.loads(line) for i, line in enumerate(f) if i in targets}
    assert rows.keys() == targets.keys()
    path = source_for(key)
    expected = frozen['files'][path.relative_to(ROOT.parent).as_posix()]['sha256']
    src.check(path, expected)
    direct, prior = defaultdict(list), defaultdict(list)
    for i, t in rows.items():
        direct[t['id']].append(i)
        prior[t.get('parent'), t['labels'], t['after']].append(i)
    verified = {}
    with path.open('rb') as f:
        for item in map(json.loads, f):
            history = item.get('history', [])
            for i in direct.get(item['id'], ()):
                t = rows[i]
                start = item['scene']
                if not linked(t, item.get('parent'), start, item.get('afterDigest'),
                              item['calls'], item['syntax'], len(history)):
                    continue
                projected = ordered(start)
                if projected and compact(projected) == t['after']:
                    # There is no second snapshot here. Only a lossless
                    # serialization witness. A later history may supersede it.
                    verified.setdefault(i, ('orderOnlyDigest', ('unresolved',)*len(FIELDS)))
            for j, step in enumerate(history):
                if not step.get('after') or not step.get('afterDigest'):
                    continue
                parent = item.get('parent')
                idx = parent, compact(step['calls']), step['afterDigest']
                for i in prior.get(idx, ()):
                    t = rows[i]
                    if not linked(t, parent, step['scene'], step['afterDigest'], step['calls'], step['syntax'], j):
                        continue
                    nxt = history[j+1] if j+1 < len(history) else item
                    after = step['after']
                    if nxt.get('scene') != after:
                        continue
                    decoded = ordered(after)
                    if not decoded or compact(decoded) != t['after']:
                        continue
                    fields = compare(step['scene'], after, step.get('focus'), nxt.get('focus'))
                    if i in verified and verified[i][0] == 'history':
                        assert fields == verified[i][1]
                    verified[i] = ('history', fields)
    return verified


def main(checked, out):
    src = Sources('blend86')
    for filename in (Path(__file__), Path(__file__).with_name('scene_check.py'),
                     ROOT/'wireVMTools/common/state.mjs', ROOT/'wireVMTools/diagram/ends.mjs'):
        src.check(filename)
    frozen = src.load(checked/'sources.json')
    original = src.load(checked/'report.json')
    assert original['stage'] == 'blend86' and original['candidates'] == 52229
    path = checked/'checks.tsv.gz'
    src.check(path, frozen['files'][path.relative_to(ROOT.parent).as_posix()]['sha256'])
    groups = defaultdict(dict)
    with gzip.open(path, 'rt', encoding='utf8') as f:
        for row in csv.DictReader(f, delimiter='\t'):
            if row['route'] == 'noAfterScene':
                groups[row['source']][int(row['index'])] = row
    out.mkdir(parents=True, exist_ok=False)
    counts = {k: Counter(original['counts'][k]) for k in FIELDS}
    routes = Counter()
    archive = out/'additional.tsv.gz'
    with table(archive, ['source', 'index', 'evidence', *FIELDS]) as put:
        for key, targets in groups.items():
            observed = collect(src, key, targets, frozen)
            for i, old in targets.items():
                kind, fields = observed.get(i, ('unresolved', ('unresolved',)*len(FIELDS)))
                routes[kind] += 1
                put([key, i, kind, *fields])
                for field, updated in zip(FIELDS, fields, strict=True):
                    counts[field][old[field]] -= 1
                    counts[field][updated] += 1
    assert routes.total() == original['routes']['noAfterScene']
    assert all(c.total() == original['candidates'] for c in counts.values())
    src.check(archive)
    save(out/'sources.json', src.register())
    report = dict(stage='blend86', original=original['counts'], additionalEvidence=routes,
                  countsIncludingRecoveredSnapshots=counts,
                  note='Lossless order-only digest witnesses remain unresolved without a post snapshot.')
    save(out/'report.json', report)
    print(json.dumps(report, sort_keys=True))


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('Enable assertions.')
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--checked', type=Path, default=RUNS/'factors94/scene-check')
    cli.add_argument('--out', type=Path, required=True)
    a = cli.parse_args()
    main(a.checked.absolute(), a.out.absolute())
