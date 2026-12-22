"""Audit repeated searches in the converted packs without changing any training target."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path

root = Path(__file__).resolve().parents[3]
folder = root / 'tests/lineage/simulation/relabel54'
schedule = json.loads((folder / 'schedule.json').read_bytes())
sources = {}
total = Counter()
for key, info in schedule['sources'].items():
    if not key.startswith(('bound54/', 'relabel54/')):
        continue
    trace = (root / 'runs' / key / 'input4.jsonl').read_bytes()
    assert sha256(trace).hexdigest() == info['trace']
    stats = Counter()
    examples = []
    for line, r in enumerate(map(json.loads, trace.splitlines()), start=1):
        audit = r['relabel']
        stats['rows'] += 1
        if not audit['refs']:
            continue
        stats['withReferences'] += 1
        stats['added'] += audit['added']
        stats['multipleReferences'] += int(audit['refs'] > 1)
        plan = audit['plan']
        searches = {}
        before = next(i for i, step in enumerate(plan) if step['type'] != 'tool.draw-find')
        for b in audit['bindings']:
            step = plan[b['lookup']]
            assert step == {'type':'tool.draw-find', 'args':{'query':b['query']}}
            searches[b['lookup']] = (b['id'], b['query'])
        stats['references'] += len(audit['bindings'])
        stats['distinctLookupSteps'] += len(searches)
        stats['queryWithSpace'] += sum('_20' in query for _, query in searches.values())
        prefix = [searches[i] for i in sorted(searches) if i < before]
        repeated = len(prefix) - len(set(prefix))
        if repeated:
            stats['repeatedRows'] += 1
            stats['repeatedBeforeFirstAction'] += repeated
            examples.append(line)
    assert stats['rows'] == info['rows']
    sources[key] = dict(trace=info['trace'], counts=stats, repeatedLineNumbers=examples)
    total.update(stats)
assert total['added'] == schedule['counts']['added']
print(total)
out = folder / 'repeated.json'
text = json.dumps(dict(total=total, sources=sources), indent=2) + '\n'
if out.exists():
    assert out.read_text() == text
else:
    with out.open('x') as f:
        f.write(text)
