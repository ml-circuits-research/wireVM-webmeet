"""Add disjoint edit sequences to the aligned joint policy. Keep every confirmed row."""
from collections import Counter
import gzip
from hashlib import sha256
import json
from pathlib import Path
import re
import numpy as np

root = Path(__file__).resolve().parents[3]
data = root.parent/'sop-llm-dataset'
runs = root/'runs'
here = root/'tests/lineage/simulation/compose71'
here.mkdir(exist_ok=True)
parent = here.parent/'align66'
read = lambda p: json.loads(p.read_bytes())
digest = lambda p: sha256(p.read_bytes()).hexdigest()
def persist(path, body):
    if not path.exists():
        with path.open('xb') as out:
            out.write(body)
    assert path.read_bytes() == body

spec = read(parent/'schedule.json')
assert spec['menu'] == digest(here.parent/'product38/menu.json')
parents = {}
for mode in ('wireVSS', 'toolVSS'):
    path = root/'models'/mode/'weights/candidates/mass38'/f'{mode}-mass38-align66-731.zip'
    archive = read(path.with_suffix('.json'))
    assert digest(path) == archive['sha256'] == read(parent/'audit.json')['archives'][mode]['archive']
    assert archive['params']['relabel'] == digest(parent/'schedule.json')
    assert archive['params']['nominalSpans']
    parents[mode] = digest(path)

source = data/'datasets/common/simulation/batches/composition60'
plans = list(map(json.loads, gzip.open(source/'plans.jsonl.gz')))
train = {p['id']:p for p in plans if p['split']=='train'}
assert len({p['id'] for p in plans}) == len(plans) == 2*len(train)
held = {json.loads(line)['text'].casefold().strip() for panel in ['cases','transfer']
        for line in (here.parent/'lookup41'/(panel+'.jsonl')).read_text().splitlines()}
extensions = read(data/'worlds/diagram/editor/lookup-extension.json')
vocabulary = {s for table in extensions.values() if isinstance(table,dict) for s in table}
aliases = Counter()
sources = dict(spec['sources'])
ops = Counter(spec['operations'])
owners, verbalizations, lengths = Counter(), {}, {}
density, existing = Counter(), Counter()
for writer in ('opus','sol','sonnet','haiku','terra','luna'):
    name = 'composition60-'+writer
    key = 'mass38/'+name
    pack = runs/key
    info = read(pack/'input4.json')
    scene = runs/name/'scene.jsonl'
    assert info['accepted'] == digest(scene) and not read(pack/'overlap.json')['excludeParents']
    assert info['trace'] == digest(pack/'input4.jsonl')
    rows = list(map(json.loads,scene.open()))
    trace = list(map(json.loads,(pack/'input4.jsonl').open()))
    assert len(rows) == len(trace) == info['rows']
    assert [r['id'] for r in rows] == [r['id'] for r in trace]
    ids = [r['parent'] for r in rows]
    assert len(set(ids)) == len(ids) and set(ids)<=train.keys()
    for r in rows:
        p = train[r['parent']]
        assert r['split']=='train' and r['scene']==p['scene']
        text = r['say'].strip().casefold()
        assert text not in held
        aliases.update(set(re.findall(r'[\w-]+',text)).intersection(vocabulary))
        density[len(p['intents'])] += 1
        if all(v['type']!='tool.draw-node' for v in p['calls']):
            existing[len(p['intents'])] += 1
    with np.load(pack/'input4.npz') as z:
        assert len(z['lens'])==len(rows) and not z['dev'].any() and 'mask' not in z
        gold = z['gold']
        lengths[key] = np.bincount(gold[:,0])
        assert (lengths[key]==[1+len(r['calls']) for r in rows]).all()
        assert len(gold)==info['decisions']
        ops.update(info['menu']['ops'][i] or 'STOP' for i in gold[:,2])
    owners.update(ids)
    verbalizations[key] = ids
    sources[key] = dict(rows=len(rows),trace=info['trace'],packed=digest(pack/'input4.npz'),
                        accepted=info['accepted'],writer=writer)

# Each parent has equal total weight. Share it between available variants,
# and then between all decisions of a variant including STOP.
amount = sum(int(a.sum()) for a in lengths.values())
for key,ids in verbalizations.items():
    values = np.asarray([amount/len(owners)/owners[k] for k in ids])/lengths[key]
    path = here/(Path(key).name+'.f32')
    persist(path,values.astype('<f4').tobytes())
    sources[key].update(weightFile=str(path.relative_to(here.parent)),weights=digest(path))
assert not aliases, aliases
assert set(owners)==train.keys()
assert sorted(s for s in info['menu']['ops'][1:] if not ops[s]) == sorted(spec['missing'])
added = sum(owners.values())
weight = read(here.parent/'lookup41/balanced45/schedule.json')['decisions'] + amount
out = dict(stage='compose71',parent='align66',parents=parents,prior=digest(parent/'schedule.json'),
           rows=spec['rows']+added,added=added,decisionsAdded=amount,weightedDecisions=weight,
           newByLength=dict(sorted(density.items())),noCreation=dict(sorted(existing.items())),
           variantsPerScene=dict(sorted(Counter(owners.values()).items())),
           sources=sources,menu=spec['menu'],missing=spec['missing'],operations=ops)
dest = here/'schedule.json'
persist(dest,(json.dumps(out,indent=2)+'\n').encode())
print(len(sources),out['rows'],added,amount,dict(density),dict(existing),len(owners),digest(dest))
