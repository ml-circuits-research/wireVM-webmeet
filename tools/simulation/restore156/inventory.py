"""Audit the original 147 join before testing any new representation."""
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np

here=Path(__file__).resolve().parent
sys.path[:0]=[str(here.parent/'spans132'),str(here.parent)]
from sources import (root,runs,lineage,subpath,encode,digest,read,save,token,catalogue,hashes,identifier,
                     archive_hash,menu_hash,pack,pins as schedules)
from quantity100.patch import boundaries
from edges143.prepare import pins as stages

initial='3e8fc3ffe374dd50f501151851a9c20b43d853e7e866ee4aabc78ff843dc26b1'
continued='63bbc8ccf02abd84fb0a4563006d9a9fc2cc24dd4125139715567fd5e441072b'
sha=lambda b:sha256(b).hexdigest()
home=runs/'restore156'

def folder(tag):
    assert tag.isalnum()
    return home/tag

def compress(records):
    return gzip.compress(b''.join(encode(r)+b'\n' for r in records),compresslevel=5,mtime=0)

def locked():
    recipes=[]
    for tag,committed,signature in [('a','first',initial),('b','lines',continued)]:
        f=runs/'restore147'/tag/'manifest.json'
        assert digest(f)==signature==digest(lineage/'restore147'/(committed+'.json'))
        recipe=read(f)
        for name,h in recipe['methods'].items():
            assert digest(subpath(root.parent,name))==h,name
        recipes.append(recipe)
    a,b=recipes
    assert a['archive']==archive_hash and b['first']==initial and a['control']==stages['paths100']
    assert set(b['packs'])<=set(a['packs'])<=set(catalogue()[0]['paths100']['sources'])
    return a,b

def statuses(k,a,b):
    table={}
    for tag,ledger in [('a',a),('b',b)]:
        if k not in ledger['packs']:continue
        entry=ledger['packs'][k]
        path=runs/'restore147'/tag/k/'recovery.jsonl.gz'
        assert digest(path)==entry['recovery']
        if tag=='b':
            assert entry['previous']==a['packs'][k]['coordinates']
            assert entry['packed']==a['packs'][k]['packed']
        stats=Counter()
        with gzip.open(path) as f:
            for v in map(json.loads,f):
                i=v['i']
                assert (i not in table if tag=='a' else table[i]==('a','invalid'))
                table[i]=(tag,v['result'])
                stats[v['result']]+=1
        assert stats==Counter({k:v for k,v in entry['counts'].items() if k!='addresses'})
    assert len(table)==a['packs'][k]['missing']
    assert all(s in ('complete','changedLiteral','notAligned') for _,s in table.values())
    return table

def category(ops):
    actual=ops[:-1]
    assert ops[-1]=='STOP'
    kinds={'drawing' if x.startswith('tool.draw-') else
           'profile' if x.startswith('tool.profile-') else
           'knowledge' if x.startswith('tool.knowledge-') else 'other' for x in actual}
    if not kinds:return 'stop'
    if len(kinds)==1:return next(iter(kinds))
    return 'mixedDrawing' if 'drawing' in kinds else 'mixedOther'

def source_case(raw,jump):
    doc=json.loads(raw)
    choices=doc if isinstance(doc,list) else doc.get('commands',[doc])
    case=choices[jump[0]]
    assert case['split']=='train' and case.get('accepted',True)
    row=case['turns'][jump[1]] if isinstance(case.get('turns'),list) else case
    assert row.get('split','train')=='train'
    return case,row

def source_rows(path,ids):
    with (gzip.open if path.suffix=='.gz' else open)(path,'rb')as f:
        for j,line in enumerate(f):
            if j in ids:yield j,line

def plan_location(trace):
    for code,obj in [('tracePlan',trace),('relabelPlan',trace.get('relabel') or {})]:
        if isinstance(obj.get('plan'),list):return code,obj['plan']
    return None,None

def mapped_rows(key,a,b,receipt):
    _,entries,typed,words,_=catalogue()
    field=('gold','lens','mask')
    menu,data,proof=pack(key,entries[key],field)
    assert proof['packed']==a['packs'][key]['packed']
    t=typed[key]; w=words[key]
    left=runs/'blank126/b/typed'/t['file']
    right=runs/'blank126/b/words'/w['file']
    assert digest(left)==t['data'] and digest(right)==w['data']
    gold=data['gold']
    mask=data.get('mask',np.ones(len(gold),dtype=bool))>0
    _,steps=boundaries(data)
    labels=[op or 'STOP' for op in menu['ops']]
    lookup=statuses(key,a,b)
    tag='b' if key in b['packs'] else 'a'
    current=(b if tag=='b' else a)['packs'][key]
    coordinates=runs/'restore147'/tag/current['file']
    assert digest(coordinates)==current['coordinates']
    trace=runs/key/'input4.jsonl'
    receipt.update(proof,typed=t['data'],words=w['data'],positions=current['coordinates'],stage=tag)
    found=0
    with trace.open('rb') as tf,gzip.open(left)as lf,gzip.open(right)as rf,gzip.open(coordinates)as cf:
        for i,(tr,ty,wo,co) in enumerate(zip(tf,lf,rf,cf,strict=True)):
            if i not in lookup:continue
            stage,status=lookup[i]
            event,labels_t,words_t,c=map(json.loads,(tr,ty,wo,co))
            assert words_t['ordered']=='unknown'
            assert words_t['i']==labels_t['i']==i
            assert words_t['syntax']==labels_t['syntax']==identifier(event)
            assert bool(c['length'])==(status=='complete')
            n,m=map(int,steps[i:i+2])
            y=gold[n:m]
            ops=[labels[op] for op in y[:,2]]
            assert ops==labels_t['ops']
            assert int(y[-1,1])+1==int(data['lens'][i])
            hidden=np.flatnonzero(~mask[n:m]).tolist()
            assert hidden==labels_t['masked']
            pointer=words_t['source']
            assert len(pointer) in (2,4) and pointer[0] in a['sources']
            plan_name,calls=plan_location(event)
            product=dict(key=key,i=i,source=pointer,syntax=words_t['syntax'],text=words_t.get('text'),
                stepTag=stage,status=status,trace=sha(tr),positions=sha(co),gold=sha(y.tobytes('C')),
                ops=ops,category=category(ops),history=labels_t['history'],weight=labels_t['weight'],
                masks=hidden,plan=plan_name,labels=event.get('labels'),n=len(c['spans']),
                before=event.get('before'),after=event.get('after'),
                links=words_t.get('matches',0),board=labels_t['initial'])
            if calls is not None:
                product['planDigest']=token(calls)
                product['planOps']=[x['type']for x in calls]==ops[:-1]
            found+=1
            yield product
    assert found==len(lookup) and i+1==proof['rows']

def enrich(record,raw):
    case,turn=source_case(raw,record['source'][2:] or [0,0])
    assert record['syntax'] in hashes(turn['syntax'])
    text=turn.get('say',turn.get('text'))
    if record['text']:assert sha(text.encode())==record['text']
    record['line']=sha(raw)
    record['sourceId']=turn.get('id',case.get('id'))
    record['form']=('scene' if 'scene' in turn else 'world' if 'initial_world'in turn else
                    'episode' if isinstance(turn.get('calls'),list) else
                    'steps' if 'steps'in turn else 'other')
    record['previous']=len(turn.get('history')or [])
    record['result']=('scene' if isinstance(turn.get('after'),dict) and 'objects'in turn['after'] else
       'session' if isinstance(turn.get('after'),dict) and 'scene'in turn['after'] else
       'recorded' if 'after'in turn else 'trace' if record.get('after') else 'unknown')
    if not record['plan']:
        calls=turn.get('calls')
        record['plan']=('sourceCalls' if isinstance(calls,list) else 'sopCalls' if isinstance(calls,str)
                        else 'label' if 'label'in turn else 'missing')
        if isinstance(calls,list):
            record['planDigest']=token(calls)
            record['planOps']=[x['type']for x in calls]==record['ops'][:-1]
    record['labelProof']=('unavailable' if not record['labels'] or not record.get('planDigest') else
                          'same' if record['labels']==record['planDigest'] else 'different')

def summarize(rows):
    def cohort(group):
        c=dict(rows=len(group),calls=sum(len(r['ops'])-1 for r in group),
          addresses=sum(r['n']for r in group),masked=sum(bool(r['masks'])for r in group),
          multiSource=sum(r['links']>1 for r in group),zeroWeight=sum(r['weight']==0 for r in group),
          planMismatch=sum(r.get('planOps') is False for r in group))
        for label in ('category','form','history','plan','result','labelProof','status'):
            c[label]=dict(Counter(r[label]for r in group))
        return c
    valid=[r for r in rows if r['status']=='complete']
    draw=[r for r in valid if r['category'] in ('drawing','mixedDrawing')]
    return dict(all=cohort(rows),complete=cohort(valid),withDrawing=cohort(draw),
        operations=dict(Counter(x for r in valid for x in r['ops'])),
        combinations=dict(Counter('/'.join([r['status'],r['category'],r['form'],r['history']]) for r in rows)))

def main(tag):
    a,b=locked()
    out=folder(tag)
    packs={}
    records=[]
    needed=defaultdict(lambda:defaultdict(list))
    files=catalogue()[4]
    for key in a['packs']:
        packs[key]=proof={}
        items=list(mapped_rows(key,a,b,proof))
        for r in items:
            f,i=r['source'][:2]
            needed[f][i].append(r)
        records.extend(items)
        print(key,len(items),flush=True)
    assert len(records)==a['missing'] and needed.keys()==a['sources'].keys()
    for name,rows in needed.items():
        path=subpath(root.parent,name)
        assert digest(path)==files[name]==a['sources'][name]
        used=0
        for j,line in source_rows(path,rows):
            for r in rows[j]:enrich(r,line)
            used+=1
        assert used==len(rows)
    for key,proof in packs.items():
        group=[r for r in records if r['key']==key]
        proof['inventory']=save(out/key/'inventory.jsonl.gz',compress(group))
        proof['counts']=summarize(group)
    summary=summarize(records)
    assert summary['all']['status']==dict(complete=41286,notAligned=11495,changedLiteral=1920)
    code=['inventory.py','../spans132/sources.py','../quantity100/patch.py','../quantity100/training.py']
    report=dict(version='restore156.inventory.v1',initial=initial,continued=continued,
        methods={k:digest(here/k)for k in code},menu=menu_hash,control=schedules['paths100'],coordinatesSource=stages['paths100'],
        blank126=archive_hash,sources=a['sources'],packs=packs,summary=summary)
    print(save(out/'inventory.json',encode(report)+b'\n'),len(records),summary['withDrawing'],flush=True)

if __name__=='__main__':main(sys.argv[1])
