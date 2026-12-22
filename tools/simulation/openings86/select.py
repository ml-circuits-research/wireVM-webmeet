"""Select original first turns using only training receipts and a text exclusion digest."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import csv, gzip, json

root=Path(__file__).resolve().parents[3]
lineage=root/'tests/lineage/simulation'
data=root.parent/'sop-llm-dataset/datasets'
train=data/'common/simulation/batches'
source=data/'knowledge/assistant/editor-capabilities-v1/knowledge'
target=root/'runs/openings86'
target.mkdir(exist_ok=True,parents=True)
read=lambda p:json.loads(p.read_bytes())
digest=lambda p:sha256(p.read_bytes()).hexdigest()
key=lambda s:sha256(' '.join(s.casefold().split()).encode()).hexdigest()

def values(r):
    if isinstance(r,str):yield key(r)
    elif isinstance(r,list):
        for item in r:yield from values(item)
    elif isinstance(r,dict):
        for item in r.values():yield from values(item)

def freeze(path,rows):
    body=b''.join((json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n').encode() for r in rows)
    if not path.exists():path.write_bytes(body)
    assert body==path.read_bytes()
    return digest(path)

# Do not emit the development texts. Only check the prospective training text.
reserved=set()
cases=root.parent/'nlu-demo/benchmarks/webmeet/cases'
sources={}
for p in sorted(cases.rglob('*')):
    if p.suffix not in ('.json','.jsonl'):continue
    sources[str(p.relative_to(cases))]=digest(p)
    for r in ([read(p)] if p.suffix=='.json' else map(json.loads,p.open())):
        reserved.update(values(r))

a=read(lineage/'first86/training.json')
schedule=read(lineage/'order74/schedule.json')
archives={}
for cohort,lock in [('response48/entry',read(lineage/'response48/interactive.json')['entry']),
                    ('conversationPlans38/knowledge',read(lineage/'conversationPlans38/knowledge.json'))]:
    p=train/cohort/'records.jsonl.gz'
    assert digest(p)==lock.get('source' if cohort.startswith('response48') else 'accepted')
    for r in map(json.loads,gzip.open(p)):
        assert r['split']=='train' and not r['policyUsed']
        if r['accepted'] and r['parent'] not in lock.get('quarantine',[]):
            assert len(r['turns'])==1
            archives[r['id']+'#0']=r
reused=[]
by_category=Counter()
for name in sorted({k for c in a['archived'].values() for k in c['sources']}):
    path=root/'runs'/name/'input4.jsonl'
    assert digest(path)==schedule['sources'][name]['trace']
    for index,row in enumerate(map(json.loads,path.open())):
        uid=row['id']
        if uid not in archives:continue
        r=archives[uid]
        t=r['turns'][0]
        category='knowledge' if r['parent'].startswith('knowledge.') else r['parent'].split('.')[-1]
        reused.append(dict(id=uid,parent=r['parent'],say=t['say'],calls=t['calls'],reply=t['reply'],category=category,
                           openingAxis=r.get('axisFirst'),writer=r['origin']['source']['campaign'],
                           replaces={'source':name,'index':index},textKey=key(t['say']),oldSyntax=t['syntax']))
        by_category[category]+=1
assert by_category=={'greet':448,'interview':521,'knowledge':118}
assert len({r['id'] for r in reused})==len(reused)
seen={r['textKey'] for r in reused}
rows=[]
for m in csv.DictReader((source/'manifest.csv').open()):
    if m['split']!='train':continue
    path=source/m['path']
    assert sha256(gzip.decompress(path.read_bytes())).hexdigest()==m["sha256"]
    for index,r in enumerate(csv.DictReader(gzip.open(path,'rt'))):
        assert r['split']=='train'
        if r['op'] not in ('value','relation','inverse'):continue
        assert r['turn']=='0'
        k=key(r['text'])
        session='knowledge86-'+str(r['session'])
        rows.append(dict(id=session+'#0',parent=session,say=r['text'],program=r['calls'],answer=r['expected'],
                         category='catalog',writer='editor-capabilities-v1',textKey=k,
                         fromFile=m['path'],originRow=index,source=m['sha256']))
assert len(rows)==1490 and len({r['id'] for r in rows})==len(rows)
for r in reused+rows:
    if r['textKey'] in reserved:r['reserved']='development'
    elif 'program' in r and r['textKey'] in seen:r['reserved']='repeat'
    seen.add(r['textKey'])
summary={'order74':by_category,'supplement':len(rows),'filtered':Counter(r['reserved'] for r in reused+rows if 'reserved' in r),
         'controlFiles':sources,'inputs':freeze(target/'inputs.jsonl',reused+rows)}
freeze(lineage/'openings86/selection.json',[summary])
print({k:v for k,v in summary.items() if k!='controlFiles'})
