"""Supplementary counts of emitted operation types, irrespective of arguments or order."""
from collections import Counter
import gzip
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parents[3] / 'tests/lineage/simulation'
out = root / 'relabel54/operations.json'
source = (root / 'lookup41/transfer.jsonl').read_bytes()
cases = list(map(json.loads, source.splitlines()))
operations = dict(colour='tool.draw-set', arrow='tool.draw-arrow',
                  inspect='tool.draw-inspect', remark='tool.dialog-reply')


def count(items):
    result = Counter()
    for case, row in items:
        expected = Counter(operations[g['action']] for g in case['goals'])
        operations_seen = [c['type'] for c in row['calls']]
        got = Counter(operations_seen)
        result['n'] += 1
        result['goals'] += expected.total()
        result['matchingOperationInstances'] += (expected & got).total()
        result['allOperationsPresent'] += int(expected <= got)
        result['lessThanRequested'] += int((expected & got).total() < expected.total())
        result['clarificationCall'] += int('tool.draw-ask' in operations_seen)
        result['executorError'] += int(row['flags']['failed'])
        result['exact'] += int(row['flags']['pass'])
        result['allPresentWithoutPass'] += int(expected <= got and not row['flags']['pass'])
    return dict(result)


def panel(mode):
    base = root / 'lookup41' / f'{mode}-relabel54-transfer'
    meta = json.loads(base.with_suffix('.json').read_bytes())
    data = gzip.decompress(base.with_suffix('.jsonl.gz').read_bytes())
    assert hashlib.sha256(source).hexdigest() == meta['fixtures']
    assert hashlib.sha256(data).hexdigest() == meta['raw']
    pairs = []
    for case, row in zip(cases, map(json.loads, data.splitlines()), strict=True):
        assert case['id'] == row['id']
        assert len(case['goals']) == row['base']['flags']['goals']
        pairs.append((case, row['base']))
    totals = {n: count((c, r) for c, r in pairs if len(c['goals']) == n) for n in (1, 2, 3)}
    for n, stats in totals.items():
        assert stats['exact'] == meta['totals'][f'base/goals-{n}']['pass']
    group = lambda c: ' '.join(g['action'] for g in c['goals'])
    categories = sorted({group(c) for c in cases})
    kinds = {k: count((c, r) for c, r in pairs if group(c) == k) for k in categories}
    print(mode, totals)
    return dict(weights=meta['weights'], fixtures=meta['fixtures'], log=meta['raw'], totals=totals, kinds=kinds)


text = json.dumps({m: panel(m) for m in ('toolVSS', 'wireVSS')}, indent=2) + '\n'
if out.exists():
    assert out.read_text() == text
else:
    with out.open('x') as f:
        f.write(text)
