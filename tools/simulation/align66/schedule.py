"""Check input parity against all trained lookup turns. Keep the original pack order."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parents[3]
runs = root/'runs'
here = root/'tests/lineage/simulation/align66'
parent = here.parent/'trunk59'
read = lambda p: json.loads(p.read_bytes())
digest = lambda p: sha256(p.read_bytes()).hexdigest()
spec = read(parent/'schedule.json')
rebuilt = {k:v for i in range(3) for k,v in read(here/f'lane-{i}.json').items()}
assert set(rebuilt) == {k for k in spec['sources'] if 'lookup41-' in k}
projection = read(parent/'projection.json')
assert sum(r['rows'] for r in rebuilt.values()) == projection['originalLookupRows']
assert sum(r['changedQueries'] for r in rebuilt.values()) == projection['extraOptions']
parents = {}
for mode in ['wireVSS', 'toolVSS']:
    path = root/'models'/mode/'weights/candidates/mass38'/f'{mode}-mass38-trunk59-731.zip'
    archive = read(path.with_suffix('.json'))
    assert digest(path) == archive['sha256'] == read(parent/'audit.json')['archives'][mode]['archive']
    parents[mode] = digest(path)
    assert archive['params']['relabel'] == digest(parent/'schedule.json')
    assert archive['params']['nominalSpans']
ops = Counter()
sources = {}
for old, receipt in spec['sources'].items():
    key = old
    item = dict(receipt)
    if 'weightFile' in item:
        item['weightFile'] = 'trunk59/'+item['weightFile']
    if old in rebuilt:
        proof = rebuilt[old]
        key = 'trunk59/repacked/'+old[old.index('lookup41-'):]
        assert receipt['trace'] == proof['parent'] == digest(runs/old/'input4.jsonl')
        assert proof['packed'] == digest(runs/key/'input4.npz')
        assert receipt['rows'] == proof['rows']
        item.update(trace=proof['trace'], original=old, packed=proof['packed'])
        with np.load(runs/old/'input4.npz') as a, np.load(runs/key/'input4.npz') as b:
            # Bare indices legitimately change when new value wires are added.
            for name in ('dev','memory'):
                np.testing.assert_array_equal(a[name], b[name])
            np.testing.assert_array_equal(a['gold'][:,[0,2]],b['gold'][:,[0,2]])
            assert (a['lens']<=b['lens']).all()
    assert key not in sources
    sources[key] = item
    directory = runs/key
    info = read(directory/'input4.json')
    assert info['trace'] == item['trace'] == digest(directory/'input4.jsonl')
    if 'weights' in item:
        path = here.parent/item['weightFile'] if 'weightFile' in item else here.parent/'lookup41/balanced45'/(Path(key).name+'.f32')
        assert digest(path) == item['weights'] and path.stat().st_size == 4*item['rows']
    with np.load(directory/'input4.npz') as z:
        assert len(z['lens']) == item['rows'] and not z['dev'].any()
        gold = z['gold']
        if 'mask' in z:
            gold = gold[z['mask'] > 0]
        ops.update(info['menu']['ops'][i] or 'STOP' for i in gold[:,2])
assert ops == spec['operations']
out = dict(stage='align66', parent='trunk59', parents=parents, prior=digest(parent/'schedule.json'),
           rows=spec['rows'], sources=sources, menu=spec['menu'], missing=spec['missing'],
           operations=ops, batches=archive['params']['joint']['schedule'])
dest = here/'schedule.json'
if dest.exists():
    assert read(dest) == out
else:
    dest.write_text(json.dumps(out, indent=2)+'\n')
print(len(sources),out['rows'],sum(ops.values()),digest(dest))
