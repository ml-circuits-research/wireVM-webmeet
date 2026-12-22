"""Count training exposure by situation. No model prediction is used as a label."""
from collections import Counter
from hashlib import sha256
import gzip
import json
from pathlib import Path

base=Path(__file__).resolve().parents[3]/'tests/lineage/simulation/coverage74'
info=json.loads((base/'sources.json').read_bytes())
raw=gzip.decompress((base/'exposure.jsonl.gz').read_bytes())
assert sha256(raw).hexdigest()==info['raw']
rows=list(map(json.loads,raw.splitlines()))
assert len(rows)==info['rows']
def table(values):
    return dict(sorted(Counter(values).items()))
def count(group):
    data=[r for r in rows if r['split']==group]
    assert all('pending' in r for r in data)
    edit=[r for r in data if r['changes']]
    total=lambda k:sum(bool(r[k]) for r in data)
    names=[(r,c['name']) for r in edit for c in r['changes'] if 'name' in c]
    multiple=[(r,c) for r,c in names if c.get('words',0)>1]
    position={}
    for n in (1,2,3,4):
        subset=[r for r in edit if len(r['changes'])==n]
        position[n]=dict(rows=len(subset),byPlace=[table(r['changes'][i]['action'] for r in subset) for i in range(n)])
    return dict(drawRows=len(data),editRows=len(edit),questionOpen=total('pending'),
                openWithEdit=sum(bool(r['pending']) for r in edit),scoreWithDraw=total('score'),
                openWithScoreAndDrawing=sum(r['score'] and r['pending'] for r in data),
                openWithScoreAndEdit=sum(r['score'] and r['pending'] for r in edit),
                closingAnswer=total('close'),reference=total('pointsBack'),
                referenceAfter=table(r['lastKind'] for r in data if r['pointsBack']),
                editWithReferenceAfter=table(r['lastKind'] for r in edit if r['pointsBack']),
                firstNominalAll=table(r['firstMatch'] for r in data),
                firstNominal=table(r['firstMatch'] for r in edit),
                firstChangeOrder=table(r['changes'][0]['order'] for r in edit),
                anyValueFirst=sum(any(c['order']=='valueFirst' for c in r['changes']) for r in edit),
                orderByOperation={op:table(c['order'] for r in edit for c in r['changes'] if c['action']==op)
                                 for op in sorted({c['action'] for r in edit for c in r['changes']})},
                lengths=table(len(r['changes']) for r in data),operations=position,
                incompleteQueries=sum(not r['offeredQueries'] for r in data),named=len(names),
                nameLengths=table(c.get('words',0) for _,c in names),
                multiwordNames=len(multiple),offeredMultiwordNames=sum(c['offered'] for _,c in multiple),
                multiwordRows=len({(r['source'],r['row']) for r,c in multiple}),
                emptyFirst=total('emptyOpening'),emptyFirstWithEdit=sum(r['emptyOpening'] for r in edit),
                emptyFirstOps=table(c['action'] for r in edit if r['emptyOpening'] for c in r['changes']))
report=dict(source=info['raw'],base=count('base'),added=count('added'))
path=base/'counts.json'
if not path.exists():
    with path.open('x') as f:json.dump(report,f,indent=2);f.write('\n')
assert json.loads(path.read_bytes())==json.loads(json.dumps(report))
for k in ('base','added'):
 print(k,{a:b for a,b in report[k].items() if a not in ('orderByOperation','operations','emptyFirstOps')})
