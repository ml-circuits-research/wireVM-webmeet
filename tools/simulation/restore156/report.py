"""Reconcile all immutable training indices and all supervised replay receipts."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
from inventory import folder,save,lineage,sha,token,encode,read,json,digest,gzip,here
from input import manifest,selected,directory,selection
from run import methods,summary
from exchanges import questions,manifest as prior

draw={'drawing','mixedDrawing'}
def inspect(r,e,active):
    assert all(r[k]==e[k]for k in ('gold','status','i','category','ops'))
    assert r['source']==e['line']
    if r['status']!='complete':
        assert r['stage']=='unchanged' and r['issue']==r['status']
    else:
        assert r['stage']!='unchanged' and r['labels']==e['labels']
    if r['stage']!='verified':
        assert 'issue'in r and 'remapped'not in r
        return
    assert 'issue'not in r and 'refusal'not in r
    assert not e['masks'] and r['prefix']==r['original']
    old=r['baseline'];new=r['current'];handles=r['projection']
    assert old['final']==r['full']
    assert new['steps']==old['steps']==len(e['ops'])
    assert new['positions']<=active['positions']
    assert handles['old']==handles['mapped']==new['addresses']==e['n']
    assert new['current']==handles['current'] and new['moved']<=new['addresses']
    assert r['mode'] in handles['modes']
    for k in ('scene','focus','pending','answer','effects','state'):
        assert old[k]==new[k]
    assert r['renderChanged']==(old['presentation']!=new['presentation'])
    remap=r['remapped']
    assert new['target']==token(remap)
    assert len(remap)==new['steps'] and remap[-1][0]==new['positions']-1
    assert [active['ops'][s[1]] or 'STOP' for s in remap]==e['ops']
    n=0
    for i,s in enumerate(remap):
        if i:assert s[0]>remap[i-1][0]
        count=len(active['slots'][s[1]])
        assert all(0<=x<s[0]+active['constants']for x in s[2:2+count])
        assert all(x==-1 for x in s[2+count:])
        n+=count
    assert n==r['mapping']['literal']+r['mapping']['other']
    assert r['mapping']['changed']<=n

def detail(rows):
    c=Counter();stages=Counter();issues=Counter();ops=Counter()
    for r in rows:
        c['rows']+=1
        stages[r['stage']]+=1
        c['inputMatched']+=r.get('prefix') is not None and r['prefix']==r['original']
        c['callsMatched']+=r.get('baseline') is not None and r['baseline']['final']==r['full']
        c['refused']+=int('refusal'in r)
        c['ancestorChanged']+=r.get('ancestor',{}).get('changed',False)
        if 'projection'in r:
            p=r['projection']
            c['projectionRows']+=1
            c['oldOffered']+=p['old']
            c['currentOffered']+=p['current']
            c['mappedOld']+=p['mapped']
            c['allOldMapped']+=p['mapped']==p['old']
        if r['stage']!='verified':
            c['unchanged']+=1
            issues[r['stage']+'/'+r['issue']]+=1
            continue
        c['verified']+=1
        c['newPhysicalPrefix']+=r['current']['prefix']!=r['original']
        c['newPresentation']+=r['renderChanged']
        c['movedOldAddresses']+=r['current']['moved']
        c['originalAddresses']+=r['current']['addresses']
        c['newAddresses']+=r['current']['current']
        c['movedArguments']+=r['mapping']['changed']
        c['argumentRoles']+=r['mapping']['literal']+r['mapping']['other']
        c['multi']+=len(r['ops'])>2
        c['changedLength']+=r['current']['positions']!=r['baseline']['positions']
        c['maxLength']=max(c['maxLength'],r['current']['positions'])
        c['noPresentationChange']+=not r['renderChanged']
        c['calls']+=len(r['ops'])-1
        ops.update(r['ops'])
    assert c['verified']+c['unchanged']==c['rows']
    return dict(counts=c,stages=stages,issued=issues,operations=ops)

def report(tag):
    corpus=manifest()
    control=lineage/'paths100/schedule.json'
    assert digest(control)==corpus['control']
    schedule=read(control)
    base=folder(tag)
    total=read(base/'lane-0.json')['lanes']
    headers={};seen=set()
    lists=defaultdict(list)
    rows=[]
    code=methods()
    runtime=None
    for lane in range(total):
        source=base/f'lane-{lane}.json'
        info=read(source)
        headers[source.name]=digest(source)
        assert info['selection']==selection and info['code']==code
        assert not info['probe'] and (info['lane'],info['lanes'])==(lane,total)
        if runtime is None:runtime=info['runtime']
        assert runtime==info['runtime']
        for key,p in info['packs'].items():
            assert key not in seen
            seen.add(key)
            record=corpus['packs'][key]
            original=selected(key,record)
            path=base/key/'replay.jsonl.gz'
            assert p['data']==digest(path) and p['inventory']==record['inventory']
            with gzip.open(path,'rb')as f:result=list(map(json.loads,f))
            assert p==dict(data=p['data'],inventory=p['inventory'],**summary(result))
            for r,e in zip(result,original,strict=True):
                inspect(r,e,runtime)
                lists['category/'+e['category']].append(r)
                lists['mapping/'+e['stepTag']+'/'+e['status']].append(r)
                lists['phase/'+e['history']].append(r)
                if e['status']=='complete':lists['eligible'].append(r)
                if e['category']in draw:
                    lists['withDrawing'].append(r)
                    lists['drawing/'+e['history']].append(r)
                    if e['status']=='complete':lists['eligibleWithDrawing'].append(r)
                if e['masks']:lists['masked'].append(r)
                if e['links']>1:lists['multiple'].append(r)
                if r.get('ancestor',{}).get('changed'):lists['ancestorChanged'].append(r)
            rows.extend(result)
    assert seen==set(corpus['packs'])
    assert len(rows)==corpus['summary']['all']['rows']==54701
    assert len(lists['eligible'])==corpus['summary']['complete']['rows']==41286
    assert len(lists['eligibleWithDrawing'])==corpus['summary']['withDrawing']['rows']==24069
    data=dict(schema='restore156.replay.v1',stage=tag,code=code,report=digest(here/'report.py'),
      selection=selection,registry=prior,questionOrder=questions,control=corpus['control'],
      rows=schedule['rows'],outside=schedule['rows']-len(rows),lanes=headers,packs=len(seen),
      runtime=runtime['receipt'],all=detail(rows),subsets={key:detail(v)for key,v in sorted(lists.items())})
    for k in ['eligible','eligibleWithDrawing','withDrawing']:
        group=data['subsets'][k]
        print(k,group['counts'],group['issued'].most_common(10))
    print(save(base/'report.json',encode(data)+b'\n'))

if __name__=='__main__':
    cli=ArgumentParser()
    cli.add_argument('tag')
    report(cli.parse_args().tag)
