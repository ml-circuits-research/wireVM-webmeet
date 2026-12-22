"""Count initial diagrams, including the null seed that trainingSession expands to an empty editor."""
import gzip
import json
import sys
from collections import Counter
from hashlib import sha256
from pathlib import Path

dest=Path(__file__).resolve().parents[3]/'tests/lineage/simulation/coverage74'
read=lambda p:json.loads(p.read_bytes())
sha=lambda b:sha256(b).hexdigest()
catalog=read(dest/'sources.json')
raw=gzip.decompress((dest/'exposure.jsonl.gz').read_bytes())
assert sha(raw)==catalog['raw']
seen={(r['key'],r['i']):r for f in catalog['catalog'] if 'changed-' in f['name']
      for r in map(json.loads,gzip.open(Path(sys.argv[1])/f['name'])) if r['scene'] is None}
data=list(map(json.loads,raw.splitlines()))
opening=[r for r in data if r['emptyOpening']]
for r in data:
    k=(r['source'],r['row'])
    if k not in seen:continue
    seed=seen.pop(k)
    assert r['id']==seed['id'] and not seed['history'] and not seed['prior']
    assert not r['emptyOpening']
    opening.append(r)
assert not seen
changes=[r for r in opening if r['changes']]
composition=Counter(tuple(c['action'] for c in r['changes']) for r in changes)
report=dict(explicitEmptySeed=sum(bool(r['emptyOpening']) for r in data),
            nullSeed=len(opening)-sum(bool(r['emptyOpening']) for r in data),
            firstWithDrawing=len(opening),firstWithEdit=len(changes),
            changes={','.join(k):v for k,v in composition.most_common()},
            multiword=sum(any((c.get('name') or {}).get('words',0)>1 for c in r['changes']) for r in changes),
            positive=[(r['source'],r['row']) for r in changes])
path=dest/'openings.json'
if not path.exists():
    with path.open('x') as f:json.dump(report,f,indent=2);f.write('\n')
assert read(path)==json.loads(json.dumps(report))
print({k:v for k,v in report.items() if k!='positive'})
