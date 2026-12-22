"""Condition visible single-object outcomes on the policy's own lookup arguments."""
import gzip, hashlib, json
from pathlib import Path

repo = Path(__file__).resolve().parents[3]
out = repo/'tests/lineage/simulation/lookup41/balanced45'
web = repo.parent/'nlu-demo/benchmarks/webmeet/results/context/mass38'
path = web/'short-balanced45.jsonl.gz'
with gzip.open(path) as f:
    rows = list(map(json.loads, f))
result = {'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
names = {r['id']: r['allNames'] for r in json.loads((out/'available.json').read_bytes())['results'] if r['panel']=='short'}
for mode in ('toolVSS', 'wireVSS'):
    singles = [r for r in rows if r['mode']==mode and r['group'] in ('colour', 'rename', 'shape', 'scale')]
    assert len(singles)==200 and len({r['id'] for r in singles})==200
    table = result[mode] = {}
    for r in singles:
        s = r['steps'][0]
        assert s['exact']==(s['operationAndValue'] and s['nodes'])
        key = s['roles']['target']['lookup']
        group = table.setdefault(key, dict(n=0, available=0, rightTarget=0, operationValueWrongTarget=0, exact=0))
        group['n'] += 1
        group['available'] += names[r['id']]
        group['rightTarget'] += s['nodes']
        group['operationValueWrongTarget'] += s['operationAndValue'] and not s['nodes']
        group['exact'] += s['exact']
data = json.dumps(result, indent=2)+'\n'
p = out/'selection.json'
if p.exists():
    assert p.read_text()==data
else:
    with p.open('x') as f:
        f.write(data)
print(data)
