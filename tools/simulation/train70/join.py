"""Collect the assigned training states and plans. No substitution of a different sampled row."""
from collections import defaultdict
from pathlib import Path
import sys
import hashlib
import gzip
import json

root=Path(__file__).resolve().parents[3]
audit=root/'tests/lineage/simulation/train70'
data=root.parent/'sop-llm-dataset/datasets/common/simulation/batches'
folder=Path(sys.argv[1])
stage=sys.argv[2] if len(sys.argv)>2 else 'trunk59'
sample=json.loads((audit/f'sample-{stage}.json').read_bytes())
by=defaultdict(list)
for r in sample['rows']:by[r['source']].append(r)
compact=lambda v:json.dumps(v,separators=(',',':'),ensure_ascii=False)
sha=lambda b:hashlib.sha256(b).hexdigest()
digest=lambda v:sha(compact(v).encode())
rows=[]
for key,selection in by.items():
    raw=(root/'runs'/key/'input4.jsonl').read_bytes()
    assert sha(raw)==selection[0]['trace']
    traces={i:r for i,r in enumerate(map(json.loads,raw.splitlines()))}
    target={r['id'] for r in selection}
    name=Path(key).name.removeprefix('bound54-').removeprefix('relabel54-').removeprefix('mass38-')
    if name=='stories35-scene':name='stories35'
    samples={}
    if name=='exchanges-v1':
        for r in map(json.loads,(folder/'exchanges.jsonl').open()):
            samples['exchange-'+str(r['row'])]=dict(r,kind='exchange')
    elif name.startswith('changed-'):
        wanted={(t['key'],t['id']) for t in traces.values() if t['id'] in target}
        for r in map(json.loads,(folder.parent/'latest/full.jsonl').open()):
            if (r['key'],r['id']) in wanted:
                samples[r['id']]=dict(r,kind='live')
    elif name.startswith('conversationPlans38-'):
        with gzip.open(data/'conversationPlans38'/name.split('-')[1]/'records.jsonl.gz') as src:
            for doc in map(json.loads,src):
                if not doc.get('accepted'):continue
                for i,t in enumerate(doc['turns']):
                    uid=doc['id']+'#'+str(i)
                    if uid in target:
                        samples[uid]=dict(kind='conversation',syntax=t['syntax'],calls=t['calls'],
                            prior=[dict(syntax=p['syntax'],calls=p['calls'],reply=p['reply']) for p in doc['turns'][:i]],
                            initial=doc['initial']['scene'],axis=doc.get('axisFirst'),say=t['say'])
    else:
        for r in map(json.loads,(root/'runs'/name/'scene.jsonl').open()):
            if r['id'] in target:
                assert r['split']=='train'
                samples[r['id']]=dict(kind='scene',axis=r.get('openingAxis'),**{k:r[k] for k in ('id','syntax','calls','history','scene','say')},focus=r.get('focus',''))
    assert target==set(samples),(key,target-set(samples))
    for row in selection:
        t=traces[row['row']]
        r=samples[row['id']]
        assert row['labels']==t['labels']
        r['plan']=t.get('plan') or (t.get('relabel') or {}).get('plan') or r['calls']
        assert digest(r['plan'])==t['labels'],(key,row['id'],digest(r['plan']),t['labels'])
        assert r['syntax'] and [c['type'] for c in r['plan']]+['STOP']==row['actions']
        assert t.get('input',t.get('syntax')) in (digest(r['syntax']),sha(r['syntax'].encode())),(key,row['id'])
        r['liveOpening']=t.get('liveOpening',False)
        r['corrected']=t.get('corrected',False)
        r['recordedContext']=t.get('context') or {k:t[k] for k in ('world','history','turns')}
        rows.append(dict(sample=row,source=r))
    print(name,len(selection))
assert [r['sample'] for r in rows]==sample['rows']
body=''.join(compact(r)+'\n' for r in rows).encode()
out=folder/(stage+'-scenes.jsonl')
if out.exists():assert out.read_bytes()==body
else:
    with out.open('xb') as f:f.write(body)
print('Verified',len(rows),sha(body))
