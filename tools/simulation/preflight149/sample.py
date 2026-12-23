"""Pick signed training identities before starting either browser reader or projector."""
from collections import Counter
import gzip
import json
from pathlib import Path
import sys

here=Path(__file__).resolve().parent
sys.path[:0]=[str(here.parent/'spans132'),str(here.parent)]
from sources import (catalogue,archive_hash,runs,read,save,digest,encode,
                     token,identifier)
from edges143.prepare import index as coordinates, sources, pins, schedule
from edges143.labels import index as bindings_index, bindings, PROOF

study='preflight149'
base=runs/study
restoration={'a':'3e8fc3ffe374dd50f501151851a9c20b43d853e7e866ee4aabc78ff843dc26b1',
             'b':'63bbc8ccf02abd84fb0a4563006d9a9fc2cc24dd4125139715567fd5e441072b'}
core=['sketch127','paths100-whole','paths100-pieces','connections86','renames86','contrasts96']
controls={'a':['relabel54-mass38-name39-balanced','bound54-mass38-pairs39-00',
               'bound54-mass38-drawPlans38','bound54-stories35-scene'],
          'b':['bound54-exchanges-v1']}

def area(name):
    assert name.isalnum()
    return base/name

def code(files):
    return {p:digest(here/p) for p in files}

def cases(index):
    for family in core:
        keys=[key for key in index if key.startswith('mass38/'+family+'-')]
        assert len(keys)==5
        for key in keys:
            yield family,key,None
    for tag,keys in controls.items():
        for suffix in keys:
            yield 'restore-'+tag,'trunk59/s1/'+suffix,tag

def recovery(tag,key,pack):
    path=runs/'restore147'/tag
    assert digest(path/'manifest.json')==restoration[tag]
    doc=read(path/'manifest.json')
    meta=doc['packs'][key]
    if tag=='a':
        assert doc['control']==pins['paths100']
        assert meta['previous']==pack['coordinates']
    else:
        assert doc['first']==restoration['a']
        assert meta['previous']==read(path.parent/'a/manifest.json')['packs'][key]['coordinates']
    assert meta['packed']==pack['packed'] and meta['rows']==pack['rows']
    assert digest(path/meta['file'])==meta['coordinates']
    f=path/key/'recovery.jsonl.gz'
    assert digest(f)==meta['recovery']
    with gzip.open(f) as src:
        statuses={r['i']:r['result'] for r in map(json.loads,src)}
    return path/meta['file'],statuses

def source_file(key,entry,category):
    f=runs/'blank126/b'/category/entry['file']
    assert digest(f)==entry['data'],key
    return f

def rows(key,meta,tag,bind,typed,words):
    trace=runs/key/'input4.jsonl'
    assert digest(trace)==meta['trace']==bind['trace']
    assert meta['packed']==bind['packed'] and bind['coordinates']==meta['coordinates']
    positions=sources/meta['file']
    assert digest(positions)==meta['coordinates']
    original=key.startswith('mass38/sketch127-')
    if tag:
        positions,statuses=recovery(tag,key,meta)
    if not original:
        with gzip.open(source_file(key,typed[key],'typed')) as src:
            board=[(any(r['initial']),any(o.startswith('tool.draw-') for o in r['ops']))
                   for r in map(json.loads,src)]
        with gzip.open(source_file(key,words[key],'words')) as src:
            names=[(r['source'],r['syntax'],r['ordered']) for r in map(json.loads,src)]
        assert len(board)==len(names)==meta['rows']
    file=bindings/key/'proof.jsonl.gz'
    assert digest(file)==bind['proof']
    with gzip.open(file) as src:
        arrows={entry['row']:entry['edges'] for entry in map(json.loads,src)}
    with trace.open('rb') as tr,gzip.open(positions) as coords:
        for i,(row,o) in enumerate(zip(map(json.loads,tr),map(json.loads,coords),strict=True)):
            uid=row.get('id')
            ctx=row.get('context',row)
            history=ctx['history']
            assert ctx['condition']=='input4'
            if original:
                loc=['wireVM-webmeet/runs/'+Path(key).name+'/scene.jsonl',i]
                populated=False
                assert not history
            else:
                loc,syntax,ordered=names[i]
                assert syntax==identifier(row)
                populated,drawing=board[i]
                if tag:
                    if i not in statuses:continue
                    assert ordered=='unknown'
                    if not drawing:continue
                else:assert ordered!='unknown'
            if history and not key.startswith('mass38/paths100-pieces-'):continue
            spans=dict(o['spans'])
            edge=arrows.get(i,[])
            pairs=[e['pair'] for e in edge if e.get('pair')]
            if tag:
                pairs=[e['alternatives'][0] for e in edge if len(e.get('alternatives',[]))==1
                       and all(a in spans for a in e['alternatives'][0])]
            order=set()
            for a,b in pairs:
                x,y=spans[a][0][0],spans[b][0][0]
                order.add('source' if x<y else 'receiver' if y<x else 'tie')
            rank='mixed' if len(order)>1 else next(iter(order),'unbound' if edge else 'noArrow')
            considered={x for p in pairs for x in p}
            repeated=any(len(spans[a])>1 for a in considered)
            implicated=[a for e in edge for a in (e.get('subjects') or []) if a is not None]
            overlap=False
            stop=-1
            for start,end in sorted(q for ranges in spans.values() for q in ranges):
                if start<stop:overlap=True
                stop=max(stop,end)
            flag=lambda n:any(x&n for x in o['flags'])
            features=dict(populated=populated,history=bool(history),order=rank,
              repeatedEndpoint=repeated if pairs else None,sharedNode=len(implicated)>len(set(implicated)),
              repeatedAny=any(len(v)>1 for v in spans.values()),overlap=overlap,
              multipleWords=any(b-a>1 for locs in spans.values() for a,b in locs),
              alternatives=any(len(e.get('alternatives',[]))>1 for e in edge),literal=flag(4),symbol=flag(1),
              boundary=flag(2),arrows=min(2,len(edge)),recovery=statuses[i] if tag else 'ordered')
            ident=identifier(row)
            h=token([study,key,i,uid,ident])
            yield dict(key=key,row=i,id=uid,syntax=ident,rank=h,location=loc,features=features,
                       pairs=pairs,restore=tag)
    assert i+1==meta['rows']

def strata(family,r):
    f=r['features']
    yield 'pack/'+r['key']
    yield '/'.join(map(str,[family,'cell',f['populated'],f['history'],f['order'],f['repeatedEndpoint']]))
    for k,v in f.items():
        if v is not None:yield '/'.join([family,k,str(v)])

def select(out):
    _,_,typed,words,_=catalogue()
    index=coordinates()
    labels=bindings_index()
    assert index.keys()==labels.keys()
    counts=Counter()
    sizes=Counter()
    best={}
    packs={}
    for family,key,tag in cases(index):
        packs[key]=index[key]['rows']
        for row in rows(key,index[key],tag,labels[key],typed,words):
            row['family']=family
            counts[family]+=1
            for name in strata(family,row):
                sizes[name]+=1
                if name not in best or row['rank']<best[name]['rank']:best[name]=row
    for key,n in packs.items():
        packs[key]={'source':n,'eligible':sizes['pack/'+key]}
    unique={r['rank']:r for r in best.values()}
    assert all(f in counts for f in core+['restore-a','restore-b'])
    selected=sorted(unique.values(),key=lambda x:(x['key'],x['row']))
    by_group=Counter(r['family'] for r in selected)
    codepin=code(['sample.py','PROTOCOL.md'])
    doc=dict(study=study,schedule=schedule,archive=archive_hash,bindings=PROOF,coordinates=pins,
        restore=restoration,code=codepin,packs=packs,eligible=dict(counts),selected=dict(by_group),
        size=len(selected),strata={k:[sizes[k],v['rank']] for k,v in sorted(best.items())},rows=selected)
    print(save(out/'sample.json',encode(doc)+b'\n'),len(selected),by_group,flush=True)

if __name__=='__main__':
    select(area(sys.argv[1]))
