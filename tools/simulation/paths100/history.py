"""Measure exposure to shortened drawing replies. Read only training traces and their source archives."""
from collections import Counter
from functools import cache
from hashlib import sha256
import gzip
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
RUNS = ROOT / 'runs'
DATA = ROOT.parent / 'sop-llm-dataset/datasets/common/simulation/batches'


def read(p):
    return json.loads(p.read_bytes())


def sha(p):
    with p.open('rb') as f:
        h = sha256()
        for chunk in iter(lambda: f.read(1024*1024), b''):
            h.update(chunk)
        return h.hexdigest()


def lines(p):
    with (gzip.open if p.suffix == '.gz' else open)(p, 'rb') as f:
        yield from map(json.loads, f)


def docs(folder):
    path = folder / 'records.jsonl.gz'
    assert read(folder / 'summary.json')['archive'] == sha(path)
    return lines(path)


def interruptions():
    folder = DATA / 'interrupted39'
    path = folder / 'assignments.jsonl.gz'
    assert read(folder / 'manifest.json')['assignmentsSha256'] == sha(path)
    queue = list(lines(path))
    steps = {}
    for kind in {v[t]['file'] for v in queue for t in ('visitor', 'donor')}:
        for i, doc in enumerate(docs(DATA / 'conversationPlans38' / kind)):
            if doc['accepted']:
                assert doc['split'] == 'train'
                steps[kind, i, doc['id']] = doc['turns'][3 if kind == 'returns' else 0]['calls']
    for v in queue:
        yield v['id'], [{'calls': steps[r['file'], r['index'], r['id']]} for r in (v['visitor'], v['donor'])]


def measure(history, result):
    result['rows'] += 1
    result['withHistory'] += bool(history)
    exposed = 0
    for turn in history:
        ops = [c['type'] for c in turn['calls']]
        result['priorTurns'] += 1
        result['multiCall'] += len(ops) > 1
        edits = [op for op in ops if op.startswith('tool.draw-') and op != 'tool.draw-find']
        if edits:
            result['pastDrawingEdits'] += 1
        if len(edits) >= 2:
            exposed += 1
            result['priorMultiEdit'] += 1
            result['priorMultiEditMultiline'] += '\n' in turn.get('reply', '')
        if len(ops) > 1:
            result['program ' + ' '.join(ops)] += 1
    result['rowsAfterMultiEdit'] += bool(exposed)


@cache
def source(key, trace, count):
    folder = RUNS / key
    meta = read(folder / 'input4.json')
    log = folder / 'input4.jsonl'
    assert meta['trace'] == sha(log) == trace
    assert meta['rows'] == count
    out = Counter()
    if 'withHistory' not in meta:
        return Counter(rows=count, olderPack=count)
    if not meta['withHistory']:
        assert sum(1 for t in lines(log) if not t['turns']) == count
        return Counter(rows=count)
    if key.startswith(('mass38/', 'position98/')):
        path = (RUNS / folder.name.removeprefix('blend86-') if key.startswith('mass38/') else folder) / 'scene.jsonl'
        assert sha(path) == meta['accepted']
        exclude = set(read(folder / 'overlap.json')['excludeParents'])
        selected = (q for q in lines(path) if q['parent'] not in exclude)
        for q, t in zip(selected, lines(log), strict=True):
            assert q['id'] == t['id'] and q['parent'] == t['parent'] and q['split'] == 'train'
            assert len(q['history']) == t['turns']
            measure(q['history'], out)
    else:
        if key == 'interrupted39':
            histories = dict(interruptions())
        else:
            branch = {'conversationPlans38':'conversationPlans38', 'live50':'response48'}[folder.parent.name]
            name = 'observe' if folder.name == 'observeFast' else folder.name
            histories = {d['id']: d['turns'] for d in docs(DATA / branch / name) if d['accepted'] and d['split']=='train'}
        for t in lines(log):
            prior = histories[t['doc']][:t['turns']]
            assert len(prior) == t['turns'] and t['id'] == t['doc'] + '#' + str(t['turns'])
            measure(prior, out)
    assert out['withHistory'] == meta['withHistory'] and out['rows'] == count
    return out


if __name__ == '__main__':
    for name in ('blend86', 'pairs96', 'clauses99', 'position98'):
        path = ROOT / 'tests/lineage/simulation' / name / 'schedule.json'
        schedule, stats = read(path), Counter()
        for key, spec in schedule['sources'].items():
            stats.update(source(key, spec['trace'], spec['rows']))
        assert stats['rows'] == schedule['rows']
        print(json.dumps(dict(schedule=name, sha256=sha(path), counts=stats)), flush=True)
    path = RUNS / 'paths100/probe-0/pieces.jsonl'
    stats = Counter()
    for r in lines(path):
        assert r['split'] == 'train'
        measure(r['history'], stats)
    print(json.dumps(dict(sample='paths100/probe-0/pieces', sha256=sha(path), counts=stats)))
