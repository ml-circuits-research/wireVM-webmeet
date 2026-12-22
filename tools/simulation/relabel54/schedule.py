"""Join one alternative per training source only after all coverage and reply checks."""
import sys,json,gzip
from collections import Counter
from pathlib import Path
import numpy as np
from scan import root,base,out,read,sha,scan
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'product38'))
import exposures as e
before=read(out/'before.json')
receipts=read(out/'receipts.json')
parent=read(out.parent/'lookup41/balanced45/schedule.json')
sources={}
ledger={}
totals=Counter()
ops=Counter()
for key,row in before.items():
    updated=key
    if key in receipts:
        block=receipts[key]
        counts=dict(retained=row['rows'],added=0,bound=block.get('arguments',0))
    elif row['references']:
        tag=key.replace('/','-')
        linked=key.startswith('mass38/pairs39-') or key in ('mass38/drawPlans38','stories35/scene','mass38/drawFill39','exchanges-v1')
        folder=out/('bound' if linked else 'nominal')
        updated=('bound54/' if linked else 'relabel54/')+tag
        counts=read(folder/(tag+'.json'))
        assert counts['original']==row['trace'] and counts['rows']==row['rows']
        assert counts['retained']+sum(counts['omitted'].values())==counts['rows']
        raw=gzip.decompress((folder/(tag+'.jsonl.gz')).read_bytes())
        assert sha(raw)==counts['audit']
        args=0
        for i,r in enumerate(map(json.loads,raw.splitlines())):
            assert r['i']==i
            if r.get('reason'):continue
            for b in r.get('bindings',[]):
                f=r['plan'][b['lookup']]
                assert f['type']=='tool.draw-find' and f['args']['query']==b['query']
                assert any(c['args'].get(b['role'])==b['id'] for c in r['plan'][b['lookup']+1:])
                args+=1
        counts['bound']=args
        assert counts['retained'] or counts['rows']==row['references']
        if counts['retained']:
            meta=read(base/updated/'input4.json')
            assert meta['accepted']==counts['audit']
            check=scan(base/updated/'input4',meta['trace'])
            assert sum(check['counts'].get(k,0) for k in ('draw.node','draw.edge','draw.group'))==args
    else:counts=dict(retained=row['rows'],added=0,bound=0)
    counts.update(selected=updated)
    ledger[key]=counts
    totals.update(dict(offered=row['rows'],retained=counts['retained'],added=counts['added'],bound=counts['bound'],
                       omitted=row['rows']-counts['retained'],createdInOriginal=row['counts'].get('createdInPlan',0)))
    if not counts['retained']:continue
    assert updated not in sources
    prefix=base/updated/'input4'
    info=read(prefix.with_suffix('.json'))
    if updated==key:assert row['trace']==info['trace']
    assert info['trace']==sha(prefix.with_suffix('.jsonl').read_bytes())
    with np.load(prefix.with_suffix('.npz')) as z:
        gold=z['gold']
        assert len(z['lens'])==counts['retained']
        mask=z['mask']>0 if 'mask' in z else np.ones(len(gold),bool)
        ops.update(info['menu']['ops'][i] or 'STOP' for i in gold[mask,2])
    item=dict(rows=counts['retained'],trace=info['trace'])
    weights=parent['sources'].get(key,{}).get('weights')
    if weights:
        assert updated==key and key in receipts
        item['weights']=weights
    sources[updated]=item
missing=[op for op in e.byName if op and op!='STOP' and not ops[op]]
print(totals,missing,flush=True)
assert len(before)==len(ledger)==65 and totals['offered']==134087
assert sorted(missing)==sorted(e.load(base/'mass38/toolVSS-mass38-lookup-731.json')['missing'])
assert sorted(missing)==sorted(e.load(base/'mass38/wireVSS-mass38-lookup-731.json')['missing'])
assert not any(s.startswith('tool.draw-') or s.startswith('tool.profile-') for s in missing)
report=dict(stage='relabel54',parent='lookup',sources=sources,operations=ops,missing=missing,
    rows=totals['retained'],counts=totals,ledger=ledger,menu=sha((out.parent/'product38/menu.json').read_bytes()))
e.save(out/'schedule.json',(json.dumps(report,indent=2)+'\n').encode())
