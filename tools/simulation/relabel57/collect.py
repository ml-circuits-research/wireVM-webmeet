"""Build the cumulative change list using training records and replay receipts only."""
from collections import Counter
import json
import gzip
import hashlib
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[3]
folder = Path(sys.argv[1])
base = root / 'tests/lineage/simulation'
runs = root / 'runs'
batch = root.parent / 'sop-llm-dataset/datasets/common/simulation/batches'
schedule = json.loads((base/'relabel54/schedule.json').read_bytes())
review = json.loads((base/'relabel57/review.json').read_bytes())
read = lambda path: list(map(json.loads, path.open()))
compact = lambda x: json.dumps(x,separators=(',',':'),ensure_ascii=False)
sha = lambda x: hashlib.sha256(compact(x).encode()).hexdigest()

def duplicate(key, row, first, second, i, j):
    def identity(r):
        scene=r['scene']
        return (' '.join(r['say'].casefold().split()), [
            [o.get(k) for k in ('id','kind','label','colour','shape','size','x','y','start','end','members')]
            for o in scene['objects']], scene.get('bars'), r.get('focus'), r.get('pending'), r['calls'])
    assert identity(first)==identity(second)
    assert row['id']==second['id'] and sha(second['calls'])==row['labels']
    return dict(source=key,keep=first['id'],omit=second['id'],first=i,second=j,identity=sha(identity(second)))

duplicates=[]
for key1,i,key2,j in [('factsPlans38',50,'factsPlans38',55),
                      ('lookup41-controls-0-1',383,'lookup41-controls45-opus-0',469),
                      ('lookup41-controls-0-2',641,'lookup41-controls45-opus-2',780)]:
    a=read(runs/key1/'scene.jsonl')[i]
    b=read(runs/key2/'scene.jsonl')[j]
    key='mass38/'+key2
    duplicates.append(duplicate(key,read(runs/key/'input4.jsonl')[j],a,b,i,j))
entry='live50/entry'
records={d['id']:d for d in map(json.loads,gzip.open(batch/'response48/entry/records.jsonl.gz')) if d['accepted']}
seen={}
for i,r in enumerate(read(runs/entry/'input4.jsonl')):
    d=records[r['doc']]
    t=d['turns'][0]
    assert d['split']=='train' and len(d['turns'])==1
    assert not d['initial']['scene']['objects'] and not r['context']['history']
    assert r['labels']==sha(t['calls']) and r['message']==hashlib.sha256(t['say'].encode()).hexdigest()
    k=(' '.join(t['say'].casefold().split()),r['before'],r['labels'])
    if k in seen:
        idx,other=seen[k]
        duplicates.append(dict(source=entry,keep=other,omit=r['id'],first=idx,second=i,identity=sha(k)))
    else:
        seen[k]=(i,r['id'])
assert len(duplicates)==90
(folder/'duplicates.json').write_text(json.dumps(duplicates,indent=2)+'\n')
print('Duplicate sources',Counter(r['source'] for r in duplicates))
fixes={}
for name in ['correct0',*['recover'+str(i) for i in range(6)]]:
    for row in read(folder/(name+'.jsonl')):
        k=(row['key'],row['i'])
        assert k not in fixes
        fixes[k]=row
assert len(fixes)==6772
for row in read(folder/'quoted.jsonl'):
    k=(row['key'],row['i'])
    assert fixes[k].get('reason') or fixes[k]==row
    fixes[k]=row
changed=[]
for path in ['repairs','omitted']:
    for r in read(folder/(path+'.jsonl')):
        fix=fixes[r['key'],r['i']]
        assert fix['originalLabels']==sha(r['calls']) and fix['message']==sha(r['say'])
        if 'reason' in fix or r['key']=='exchanges-v1':continue
        r.update(plan=fix['plan'],bindings=fix['bindings'],origin=path)
        changed.append(r)
# Story turns replay all actual earlier utterances on a live board.
story={r['id']:r for r in read(runs/'stories35/scene.jsonl')}
for r in changed:
    if r['key']=='stories35/scene':
        d=story[r['id']]
        r['prior']=d['history']
        r['initial']=(d['history'] or [d])[0]['scene']
        r['initialFocus']=(d['history'] or [d])[0].get('focus','')
for key in ('stories35/scene','conversationPlans38/knowledge','conversationPlans38/flows','conversationPlans38/returns'):
    source=schedule['ledger'][key]['selected']
    path=runs/source/'input4.jsonl'
    assert hashlib.sha256(path.read_bytes()).hexdigest()==schedule['sources'][source]['trace']
    if key!='stories35/scene':
        docs={d['id']:d for d in map(json.loads,gzip.open(batch/key/'records.jsonl.gz')) if d['accepted']}
    for i,t in enumerate(read(path)):
        if t['context']['turns'] or t['context']['world']!=2:continue
        if key=='stories35/scene':
            d=story[t['id']]
            assert not d['history']
            r={k:d[k] for k in ['say','calls','syntax']}
        else:
            d=docs[t['doc']]
            r={k:d['turns'][0][k] for k in ['say','calls','syntax']}
            r.update(axis=d.get('axisFirst'),bankOrder=d.get('bankOrder'))
        assert d['split']=='train' and sha(r['calls'])==t['labels']
        r.update(key=key,i=i,id=t['id'],plan=r['calls'],bindings=[],origin='opening')
        changed.append(r)
print('Changes',len(changed),Counter(x['origin'] for x in changed))
assert len({(r['key'],r['id']) for r in changed})==len(changed)
with (folder/'changes.jsonl').open('x') as dest:
    for r in changed:dest.write(compact(r)+'\n')
