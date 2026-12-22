"""Independent read-only cross-check of the blend86 unequal-digest candidates."""
import argparse
from collections import Counter, defaultdict
import csv
import gzip
from hashlib import sha256
import json
from pathlib import Path

from audit import save, table
from packs import PINS, ROOT, RUNS, Sources

DATA = ROOT.parent/'sop-llm-dataset/datasets/common/simulation/batches'
FIELDS = ('scene', 'idsAndKinds', 'directedEdges', 'geometry', 'bars', 'focus')
GEOMETRY = ('x', 'y', 'width', 'height', 'size', 'shape', 'font', 'route',
            'tail', 'tip', 'rotation', 'routing', 'startcap', 'endcap')


def compact(value):
    return sha256(json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()


def result(a, b):
    return 'equal' if a == b else 'different'


def compare(a, b, prior, focus):
    def project(scene):
        obj = scene['objects']
        assert len({o['id'] for o in obj}) == len(obj)
        return (scene, sorted((o['id'], o['kind']) for o in obj),
                {o['id']: [o['start'], o['end']] for o in obj if o['kind'] == 'edge'},
                {o['id']: {k:o[k] for k in GEOMETRY if k in o} for o in obj},
                scene.get('bars'))
    board = [result(x, y) for x, y in zip(project(a), project(b), strict=True)]
    return (*board, 'unresolved' if prior is None or focus is None else result(prior, focus))


def source_for(key):
    name = Path(key).name.removeprefix('blend86-').removeprefix('bound54-').removeprefix('relabel54-')
    if key.startswith('conversationPlans38/') or name.startswith('conversationPlans38-'):
        kind = name.removeprefix('conversationPlans38-')
        return DATA/'conversationPlans38'/('observe' if kind == 'observeFast' else kind)/'records.jsonl.gz'
    if key.startswith('live50/'):
        return DATA/'response48'/name/'records.jsonl.gz'
    return RUNS/name.removeprefix('mass38-')/'scene.jsonl'


def candidates(frozen, src):
    report = src.load(frozen/'report.json')
    assert report['stage'] == 'blend86' and report['schedule'] == PINS['blend86']
    index = src.check(frozen/'rows.tsv.gz', report['outputs']['rows.tsv.gz'])
    by_source = defaultdict(dict)
    with gzip.open(index, 'rt', encoding='utf8') as f:
        for row in csv.DictReader(f, delimiter='\t'):
            if row['class'] == 'unexpectedChange':
                by_source[row['source']][int(row['index'])] = row['id']
    assert sum(map(len, by_source.values())) == report['rowClasses']['unexpectedChange'] == 52229
    return by_source


def inspect(key, wanted, src):
    entry = src.s['sources'][key]
    trace = src.check(RUNS/key/'input4.jsonl', entry['trace'])
    with trace.open('rb') as f:
        ids = {}
        for i, line in enumerate(f):
            if i in wanted:
                t = json.loads(line)
                assert t['id'] == wanted[i] and t['before'] != t['after']
                ids[i] = t
    assert ids.keys() == wanted.keys()
    path = source_for(key)
    if not path.is_file():
        return {}, dict(reason='missingSceneArchive')
    src.check(path)
    info = {'path': path.relative_to(ROOT.parent).as_posix()}
    docs = path.suffix == '.gz'
    by_id = defaultdict(list)
    histories = defaultdict(list)
    for i, t in ids.items():
        by_id[t['id']].append(i)
        if not docs:
            histories[t.get('parent'), t['before'], t['after'], t['labels']].append(i)
    verified = {}
    unresolved = {}
    def record(i, route, a, b, previous, focus):
        if not isinstance(a, dict) or not isinstance(b, dict):
            unresolved[i] = 'noAfterScene'
            return
        t = ids[i]
        if compact(a) != t['before'] or compact(b) != t['after']:
            unresolved[i] = 'incompatibleDigest'
            return
        if route == 'session':
            previous, focus = a.get('focus'), b.get('focus')
            a, b = a['scene'], b['scene']
        fields = compare(a, b, previous, focus)
        if i in verified:
            assert verified[i][1][:-1] == fields[:-1]
            if verified[i][1][-1] != 'unresolved':
                assert fields[-1] in ('unresolved', verified[i][1][-1])
                return
        verified[i] = (route, fields)
    with (gzip.open(path, 'rb') if docs else path.open('rb')) as data:
        for item in map(json.loads, data):
            if docs:
                if not item.get('accepted') or item.get('split') != 'train':
                    continue
                last = item['initial']
                for j, turn in enumerate(item['turns']):
                    current = turn['after']
                    for i in by_id.get(item['id']+'#'+str(j), ()):
                        record(i, 'session', last, current, None, None)
                    last = current
            else:
                for i in by_id.get(item['id'], ()):
                    record(i, 'scene', item.get('scene'), item.get('after'),
                           item.get('focus'), item.get('afterFocus', item.get('nextFocus')))
                # Some editor rows retain only a post-digest. A later history
                # can witness both full scenes of the preceding action.
                history = item.get('history', [])
                for j, h in enumerate(history):
                    if not h.get('scene') or not h.get('after') or 'calls' not in h:
                        continue
                    link = (item.get('parent'), compact(h['scene']), compact(h['after']), compact(h['calls']))
                    for i in histories.get(link, ()):
                        nxt = history[j+1] if j+1 < len(history) else item
                        record(i, 'history', h['scene'], h['after'], h.get('focus'), nxt.get('focus'))
    return verified, dict(info, unresolved=unresolved)


def main(frozen, out):
    src = Sources('blend86')
    src.check(Path(__file__))
    targets = candidates(frozen, src)
    out.mkdir(parents=True, exist_ok=False)
    routes, counts, files = Counter(), defaultdict(Counter), {}
    path = out/'checks.tsv.gz'
    with table(path, ['source', 'index', 'route', *FIELDS]) as put:
        for key, wanted in targets.items():
            checked, meta = inspect(key, wanted, src)
            failures = meta.pop('unresolved', {})
            local = Counter()
            for i in wanted:
                reason = failures.get(i, meta.get('reason', 'noMatchingId'))
                route, fields = checked.get(i, (reason, ('unresolved',)*len(FIELDS)))
                routes[route] += 1
                local[route] += 1
                put([key, i, route, *fields])
                for field, val in zip(FIELDS, fields, strict=True):
                    counts[field][val] += 1
            files[key] = dict(meta, counts=local)
    assert routes.total() == 52229 and all(k.total() == routes.total() for k in counts.values())
    src.check(path)
    save(out/'sources.json', src.register())
    save(out/'report.json', dict(stage='blend86', candidates=routes.total(), routes=routes,
                                 counts=counts, evidence=files))
    print(json.dumps(dict(routes=routes, counts=counts), sort_keys=True))


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('Enable assertions.')
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--frozen', type=Path, default=RUNS/'factors94/blend86')
    cli.add_argument('--out', type=Path, required=True)
    a = cli.parse_args()
    main(a.frozen.absolute(), a.out.absolute())
