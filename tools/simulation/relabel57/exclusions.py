"""Freeze the reviewer's original zero-based row coordinates without deleting any record."""
import gzip
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parents[3]
dest = root / 'tests/lineage/simulation/relabel57'
base = dest.parent / 'relabel54'
# The original zero-based coordinates were extracted once from the review commit.
coordinates = json.loads((dest / 'indexes.json').read_bytes())['indexes']
schedule = json.loads((base / 'schedule.json').read_bytes())
excluded = {}
for reason, expected in (('unrelated', 183), ('attribute', 25)):
    count = 0
    for key, numbers in coordinates[reason].items():
        meta = schedule['ledger'][key]
        source = meta['selected']
        kind, tag = source.split('/')
        folder = 'bound' if kind == 'bound54' else 'nominal'
        raw = gzip.decompress((base / folder / (tag + '.jsonl.gz')).read_bytes())
        assert hashlib.sha256(raw).hexdigest() == meta['audit']
        records = list(map(json.loads, raw.splitlines()))
        retained = [r for r in records if not r.get('reason')]
        indexes = {row['i']: i for i, row in enumerate(retained)}
        assert len(indexes) == meta['retained']
        trace = (root / 'runs' / source / 'input4.jsonl').read_bytes()
        assert hashlib.sha256(trace).hexdigest() == schedule['sources'][source]['trace']
        rows = list(map(json.loads, trace.splitlines()))
        for pos in numbers:
            row = rows[indexes[pos]]
            rec = records[pos]
            assert rec['i'] == pos and rec['bindings']
            assert rec['labels'] == row['labels'] and row['id']
            entry = excluded.setdefault(key, {})
            assert pos not in entry
            entry[pos] = dict(id=row['id'], index54=indexes[pos], reason=reason,
                              originalLabels=rec['originalLabels'])
            count += 1
    assert count == expected, (count, expected)
data = json.dumps(excluded, indent=2) + '\n'
file = dest / 'review.json'
if file.exists():
    assert file.read_text() == data
else:
    with file.open('x') as out:
        out.write(data)
print(sum(map(len, excluded.values())), 'rows across', len(excluded), 'sources')
