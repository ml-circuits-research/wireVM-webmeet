"""Pack a training writer's verified transactions. Run with pworker and a RAM scratch path."""
import gzip
import hashlib
import json
import os
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent/'mass38'))
import importlib.util
spec = importlib.util.spec_from_file_location('basepack', here.parent/'mass38/pack.py')
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
ROOT, run, digest = base.ROOT, base.run, base.digest

source = ROOT.parent/'sop-llm-dataset/datasets/common/simulation/batches/composition60'
names = ('opus','sol','sonnet','haiku','terra','luna')
writer = sys.argv[1]
assert writer in names
scratch = Path(sys.argv[2]).resolve()
key = 'composition60-'+writer

def linked(path, folder):
    folder.mkdir(exist_ok=True, parents=True)
    if not path.exists():
        path.symlink_to(folder)
    assert path.resolve() == folder

def load(path, expected):
    data = gzip.decompress(path.read_bytes())
    assert hashlib.sha256(data).hexdigest() == expected
    return list(map(json.loads, data.splitlines()))

plans = load(source/'plans.jsonl.gz',json.loads((source/'coverage.json').read_bytes())['sha256'])
train = {p['id']:p for p in plans if p['split']=='train'}
assert len(train)*2 == len(plans) and not set(train).intersection({p['id'] for p in plans if p['split']!='train'})
log = json.loads((source/(writer+'.json')).read_bytes())
rows = load(source/(writer+'.jsonl.gz'),log['raw'])
assert len(rows)==len(train) and {r['parent'] for r in rows}==set(train)
linked(ROOT/'runs'/key,scratch/key/'scene')
linked(ROOT/'runs/mass38'/key,scratch/key/'tensor')
data = ROOT/'runs'/key/'scene.jsonl'
lines = []
for r in rows:
    if not r.get('accepted'):
        continue
    p = train[r['parent']]
    assert r['id']==p['id']+'-'+writer and r['calls'] and r['replySyntax']
    r.update(split='train',history=[],scene=p['scene'],focus=p['focus'])
    lines.append(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n')
body = ''.join(lines).encode()
if not data.exists():
    with data.open('xb') as f:
        f.write(body)
assert data.read_bytes()==body
os.environ.update(WEBMEET_ACK='1', WEBMEET_NOMINAL_SPANS='1')
dest = ROOT/'runs/mass38'/key
if not (dest/'input4.json').exists():
    run(key)
summary=json.loads((dest/'input4.json').read_bytes())
assert summary['accepted']==digest(data) and summary['trace']==digest(dest/'input4.jsonl')
assert summary['rows']==len(lines), 'Recompute the joint overlap filter by parent across writers before fitting'
print(key,summary['rows'],summary['decisions'])
