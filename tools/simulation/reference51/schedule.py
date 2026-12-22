"""Freeze the actual matched training schedules and audit the whole menu before fitting."""
import sys,json,collections,gzip,hashlib
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'product38'))
import exposures as e
out=e.root/'tests/lineage/simulation/reference51'
previous=e.load(out.parent/'lookup41/balanced45/schedule.json')['sources']
interactive=e.load(out.parent/'response48/interactive.json')
arms=['mixed51','named51']
common=['stories35/scene','conversationPlans38/knowledge','conversationPlans38/observeFast','interrupted39']
common+=['mass38/lookup41-'+kind+'45-opus-'+str(i) for kind in ('plans','controls') for i in range(3)]
common+=['live50/'+name for name in interactive]
root=e.root/'runs'
for i in range(4):
    files=[root/'mass38'/(arm+'-'+str(i))/'input4.jsonl' for arm in arms]
    pairs=[list(map(json.loads,p.read_bytes().splitlines())) for p in files]
    with gzip.open(out/f'match-{i}-4.jsonl.gz') as f:ledger=list(map(json.loads,f))
    for a,b,m in zip(*pairs,ledger,strict=True):
        for key in ('id','parent','writer','turns','input','before','after','context'):
            assert a[key]==b[key]
        assert a['id']==m['id'] and a['labels']!=b['labels']
        assert a['prefix']+len(m['lookups'])==b['prefix']
for stage in arms:
    sources={}
    ops=collections.Counter()
    for name in common+['mass38/'+stage+'-'+str(i) for i in range(4)]:
        prefix=root/name/'input4'
        spec=e.load(prefix.with_suffix('.json'))
        if name in previous:assert spec['trace']==previous[name]['trace']
        elif name.startswith('live50/'):assert spec['trace']==interactive[Path(name).name]['trace']
        counts=collections.Counter()
        for plan in e.packed(name,name+'/input4',sources):
            for step,visible in plan:
                if visible:counts[step[0]['op']]+=1
        ops.update(counts)
    missing=[op for op in e.byName if op and op!='STOP' and not ops[op]]
    report=dict(stage=stage,parent='lookup',sources=sources,operations=ops,missing=missing,
      rows=sum(r['rows'] for r in sources.values()),menu=e.sha((out.parent/'product38/menu.json').read_bytes()))
    e.save(out/(stage+'.json'),(json.dumps(report,indent=2)+'\n').encode())
    print(stage,report['rows'],missing)
