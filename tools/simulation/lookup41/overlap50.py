"""Check exact token overlap regardless of target tool or argument."""
from pathlib import Path
import gzip, json, re, hashlib

root = Path(__file__).resolve().parents[3]
out = root / 'tests/lineage/simulation/lookup41/balanced45'
audit = json.loads((out / 'similar.json').read_bytes())
def tokens(text):
    return tuple(re.findall(r'\w+', text.casefold()))

with gzip.open(out / 'similar.jsonl.gz') as source:
    cases = [json.loads(line) for line in source]
wanted = {tokens(c['text']) for c in cases}
matches = {}
n = 0
for name, item in audit['ledger'].items():
    board = root / 'runs' / Path(name).name / 'scene.jsonl'
    with board.open('rb') as source:
        digest = hashlib.sha256()
        count = 0
        for line in source:
            digest.update(line)
            row = json.loads(line)
            key = tokens(row['say'])
            if key in wanted:
                matches.setdefault(key, []).append([name, row['id']])
            count += 1
        assert digest.hexdigest() == item['materialized'] and count == item['rows']
        n += count
assert n == audit['trainingRows']
report = dict(trainingRows=n, cases=len(cases), matches={
    c['id']: matches[tokens(c['text'])] for c in cases if tokens(c['text']) in matches
})
data = json.dumps(report, indent=2) + '\n'
print(data)
target = out / 'overlap.json'
if target.exists():
    assert target.read_text() == data
else:
    with target.open('x') as f:
        f.write(data)
