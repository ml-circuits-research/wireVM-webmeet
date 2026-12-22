"""Audit supervised node edits from the actual labels. No user text routing."""
from pathlib import Path
from collections import Counter,defaultdict
import json,sys,re
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'product38'))
import exposures as e
out=e.root/'tests/lineage/simulation/reference51'
audit=out.parent/'lookup41/balanced45'
old=e.load(audit/'schedule.json')['sources']
scenes=e.load(audit/'similar.json')['ledger']
traces={}
def basis(r,direct):
    if not r:return 'undocumented'
    if not direct and len(r.get('hits',[]))==1:
        labels=set(' '.join(r['hits'][0]['basis']).split())
        if 'relative' in labels:return 'relative'
        if labels & {'rank','ordinal','side'}:return 'position'
        if 'label' in labels:return 'name'
        if 'colour' in labels:return 'colour'
        return 'other property'
    target=r['calls'][-1]['args'].get('target')
    node=next((o for o in r['scene']['objects'] if o['id']==target),None)
    if r.get('how') in ('name','property','focus','selection','position'):return r['how']
    if node and node['label'] and re.search(r'(?<!\w)'+re.escape(node['label'])+r'(?!\w)',r['say'],re.I):
        return 'label present, intent unverified'
    return 'undocumented'
def single(plan):
    if len(plan) not in (1,2) or not all(ok for _,ok in plan):return False
    if len(plan)==2 and plan[0][0][0]['op']!='tool.draw-find':return False
    op=plan[-1][0][0]
    return op['op'] in ['tool.draw-'+k for k in ('scale','set','rename','move','shift','place','at','dimensions','stretch','remove','delete')] and op['slots'].get('target')=='draw.node'
by_source={}
groups=defaultdict(Counter)
for name,item in old.items():
    path=None
    if name in scenes:path=e.root/'runs'/Path(name).name/'scene.jsonl'
    if name=='stories35/scene':path=e.root/'runs/stories35/scene.jsonl'
    if path:
        raw=path.read_bytes()
        assert e.sha(raw)==e.load(e.root/'runs'/name/'input4.json')['accepted']
        rows=map(json.loads,raw.splitlines())
    else:rows=iter([None]*item['rows'])
    group='earlier'
    if name.startswith('mass38/lookup41-'):
        group='new' if '45-' in name else 'lookup'
    counts=Counter()
    for plan,r in zip(e.packed(name,name+'/input4',traces),rows,strict=True):
        if not single(plan):continue
        if r:assert [a[0][0]['op'] for a in plan]==[c['type'] for c in r['calls']]
        key=('direct' if len(plan)==1 else 'find')+' / '+basis(r,len(plan)==1)
        counts[key]+=1
        groups[group][key]+=1
    assert traces[name]['trace']==item['trace']
    by_source[name]=counts
assert sum(r['rows'] for r in traces.values())==129286
result=dict(byGroup=groups,bySource=by_source,inputs=traces)
print(dict(groups))
e.save(out/'single.json',(json.dumps(result,indent=2)+'\n').encode())
