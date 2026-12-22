"""Keep a single plan in one split. Reuse the exact execution and interaction history for both arms."""
import json,sys,hashlib
from pathlib import Path
from collections import Counter,defaultdict
here=Path(__file__).resolve().parent
root=here.parents[2]
data=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31/subscription'
cases=root.parent/'nlu-demo/benchmarks/webmeet/cases/context'
dest=root/'runs/variants37'
ledger=root/'tests/lineage/simulation/variants37'
sha=lambda b:hashlib.sha256(b).hexdigest()
digest=lambda p:sha(p.read_bytes())
read=lambda p:json.loads(p.read_bytes())
rows=lambda p:list(map(json.loads,p.read_bytes().splitlines()))
def save(p,b):
    if p.exists() or '--check' in sys.argv:assert p.read_bytes()==b,p
    else:
        p.parent.mkdir(parents=True,exist_ok=True)
        with p.open('xb') as f:f.write(b)
def emit(p,r):save(p,(json.dumps(r,indent=2)+'\n').encode())
def canonical(v):return json.dumps(v,ensure_ascii=False,sort_keys=True,separators=(',',':'))
def group(r):return sha(canonical({k:r[k] for k in ('scene','focus','calls','after','history')}).encode())
def materialize():
    sys.path.insert(0,str(cases.parents[1]/'scripts/context/fit31'))
    import overlap
    held={overlap.key(u) for p in overlap.checks for u in overlap.utterances(p)}
    other=[cases/k/'exclude.json' for k in ('invariance35','stories35')]
    for p in other:held.update(read(p))
    report=dict(split='train',seed=731,inputs={},evaluation={str(p.relative_to(cases)):digest(p) for p in [*other,*overlap.checks]},
                plans=[],excluded=[],duplicate=[],total=0,admitted=0,complete=0)
    table=[]
    repeated=[]
    seen=set()
    for name,total in [('graphwriter36',110),('editswriter36',165)]:
        plans=data/name/'plans.jsonl'
        accepted=data/name/'accepted.jsonl'
        report['inputs'][name]=dict(planDigest=digest(plans),acceptedDigest=digest(accepted))
        groups={r['id']:[] for r in rows(plans)}
        assert len(groups)==total
        report['total']+=len(groups)
        for r in rows(accepted):
            assert r['split']=='train' and r['history']==[] and r['reply'] and r['syntax'] and r['replySyntax']
            groups[r['parent']].append(r)
            report['admitted']+=1
        for plan,items in groups.items():
            if items:
                assert len({group(r) for r in items})==1,plan
            keys=[overlap.key(t['say']) for t in items]
            excluded=any(k in held for k in keys)
            unique=len(set(keys))==len(keys) and not set(keys).intersection(seen)
            if not unique:report['duplicate'].append(plan)
            if excluded:report['excluded'].append(plan)
            seen.update(keys)
            use=len(items)>=5 and unique and not excluded
            index=int(sha(('731/'+plan).encode()),16)%5 if use else None
            entry=dict(id=plan,source=name,accepted=[r['id'] for r in items],use=use,representative=index)
            if items:entry.update(signature=group(items[0]),steps=len(items[0]['calls']))
            report['plans'].append(entry)
            if use:
                report['complete']+=1
                repeated.extend([len(table)+index]*5)
                table.extend(items[:5])
    assert len(table)==5*report['complete'] and len(table)==len(set(r['id'] for r in table))
    assert all(group(table[q])==group(table[i]) for i,q in enumerate(repeated))
    report.update(rows=len(table),decisions=sum(len(t['calls'])+1 for t in table),
                  actions=Counter(c['type'] for r in table for c in r['calls']),
                  plansByType=Counter(q['source'] for q in report['plans'] if q['use']))
    save(dest/'scene.jsonl',''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in table).encode())
    emit(dest/'scene/overlap.json',dict(accepted=digest(dest/'scene.jsonl'),rows=len(table),excludeParents=[],matches=[],
                                      preFiltered=report['excluded'],development=report['evaluation']))
    report['accepted']=digest(dest/'scene.jsonl')
    report['one']=repeated
    emit(ledger/'families.json',report)
    print({k:v for k,v in report.items() if k not in ('one','plans','inputs','evaluation')})
    return report

def encode():
    import importlib.util
    spec=importlib.util.spec_from_file_location('encoder37',here.parent/'fit31/prepare.py')
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.prepare('input4',dest/'scene.jsonl',dest/'scene')
def gate():
    sys.path.insert(0,str(here.parent/'coverage'))
    from audit import audit
    info=read(ledger/'families.json')
    meta=read(dest/'scene/input4.json')
    assert meta['rows']==info['rows'] and meta['accepted']==info['accepted'] and meta['decisions']==info['decisions']
    assert all(info['plansByType'][k]>0 for k in ('graphwriter36','editswriter36'))
    assert all(len(p['accepted'])<5 or p['id'] in info['excluded']+info['duplicate'] or p['use'] for p in info['plans'])
    result={}
    source=rows(dest/'scene.jsonl')
    for key,ids in [('one',info['one']),('five',list(range(info['rows'])))]:
        assert all(group(source[i])==group(source[j]) for i,j in enumerate(ids))
        assert set(Counter(source[j]['parent'] for j in ids).values())=={5}
        r=audit(key,base=dest,ledger=ledger,selection=ids)
        assert r['turns']==len(ids) and r['decisions']==info['decisions']
        result[key]=r
    assert result['one']['required']==result['five']['required'] and all(result['one']['required'].values())
    assert result['one']['reuse']==result['five']['reuse']
    for key in result['one']['operations']:
        assert result['one']['operations'][key]['chosen']==result['five']['operations'][key]['chosen']
    emit(ledger/'paired.json',dict(families=digest(ledger/'families.json'),menu=meta['menu']['dataset'],trace=meta['trace'],
        accepted=meta['accepted'],rows=meta['rows'],decisions=meta['decisions'],parents=meta['parents'],
        sameTypedPlans=True,scope='Paired language study only. Other operations and reuse gaps are unresolved.',
        censuses={arm:digest(ledger/(arm+'.json')) for arm in result}))
    emit(ledger/'input4.json',meta)
if __name__=='__main__':
    materialize()
    if '--encode' in sys.argv:encode()
    if '--encode' in sys.argv or '--check' in sys.argv:gate()
