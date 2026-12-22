"""Count multi-target requests and full name use inside the packed lookup41 sources."""
from pathlib import Path
from collections import Counter,defaultdict
from urllib.parse import unquote
import json,hashlib
root=Path(__file__).resolve().parents[3]
audit=root/'tests/lineage/simulation/trunk59'
spec=json.loads((audit/'schedule.json').read_bytes())
totals=defaultdict(Counter)
parents=defaultdict(set)
writers=defaultdict(Counter)
sha=lambda b:hashlib.sha256(b).hexdigest()
for k,entry in spec['sources'].items():
    if 'lookup41-' not in k:continue
    name=Path(k).name.removeprefix('mass38-')
    pack=(root/'runs'/k/'input4.jsonl').read_bytes()
    assert entry['trace']==sha(pack)
    wanted={r['id']:r['labels'] for r in map(json.loads,pack.splitlines())}
    assert len(wanted)==entry['rows']
    for r in map(json.loads,(root/'runs'/name/'scene.jsonl').open()):
        if r['id'] not in wanted:continue
        calls=r['calls']
        assert wanted.pop(r['id'])==sha(json.dumps(calls,separators=(',',':'),ensure_ascii=False).encode())
        work=[c for c in calls if c['type']!='tool.draw-find']
        lookups=[c for c in calls if c['type']=='tool.draw-find']
        assert len(lookups)==len(r['hits'])
        n=len(work)
        if n<2:continue
        objects={o['id']:o['label'].casefold() for o in r['scene']['objects']}
        refs=[{v for v in c['args'].values() if v in objects} for c in work]
        disjoint=all(refs) and sum(map(len,refs))==len(set.union(*refs))
        labels=bool(lookups) and all(len(hit['objects'])==1 and hit['status']=='found' and
            objects.get(hit['objects'][0])==unquote(c['args']['query'][8:].replace('_','%')).casefold()
            for c,hit in zip(lookups,r['hits'],strict=True))
        stats=totals[n]
        stats['rows']+=1
        stats['disjointTargets']+=disjoint
        stats['fullNameEveryLookup']+=labels
        stats['both']+=disjoint and labels
        stats['noHistory']+=not r['history']
        parents[n,'all'].add(r['parent'])
        writers[n,r['writer']]['rows']+=1
        if labels and disjoint:
            writers[n,r['writer']]['both']+=1
            parents[n,'both'].add(r['parent'])
    assert not wanted
for n,x in totals.items():
    x['parents']=len(parents[n,'all'])
    x['bothParents']=len(parents[n,'both'])
    print(n,x)
out=dict(scope='All lookup41 schedule rows with at least two non-find operations. Disjoint means every operation refers to existing objects and no object is shared. Every query must match the full resolved label for the name condition.',counts=totals,
         writers={str(n)+'/'+w:x for (n,w),x in writers.items()})
with (audit/'independence.json').open('x') as f:json.dump(out,f,indent=2);f.write('\n')
