"""Audit exactly the two scheduled sets of typed object-address decisions."""
from collections import Counter,defaultdict
from hashlib import sha256
import gzip
import json
import sys

from pool import work,scene,source,phase,digest,read,rows,stratum,schedules,emit,here


reasons={
    'typed':'Impossible by contract. At this prefix the typed domain or the distinct-endpoints requirement disallows the alternative.',
    'constant':'Impossible by contract. A node, edge or group address cannot be a public catalog constant.',
    'other':'Possible and not wanted here. This experiment fits argument addresses in the admitted construction stories. Other program decisions are audited in the whole-policy study.',
    'cross':'Possible and not required for this comparison. A full crossing of turn number, world contents and program facts is outside the matched reuse question. Treat the imbalance as a risk.',
    'wanted':'Possible and wanted. Supply both reuse and switch labels for the same operation pair, slot and menu whenever both targets exist.',
    'control':'Possible and intentionally absent. This counterfactual control replaces the reusable-object examples with real different-target examples.',
    'arrow':'Possible and wanted. Arrow examples are identical across arms. Source and destination each need reuse and switch labels after an arrow, including each position in the program.',
    'sample':'Possible and not required in each position here. Object supervision applies at the positions represented in these stories. Position-specific gaps remain visible.'
}


def skew(n,d):
    return n==0 or n==d or (d>=100 and (100*n<2*d or 100*n>98*d))


def cohort(c,context,menu,table):
    ops=menu['ops']
    prior=ops[c['previous']] if c['previous'] else 'none'
    size=len(c['peers'])+1
    groups=['all','turn='+str(context['turn']+1),'position='+str(c['action']+1),'menu='+str(size),
            'prior='+prior,'priorChoices='+str(c['eligible']),'emittedChoices='+str(len(c['new'])),
            'retainedObjects='+str(context['retained']),'objectsInAction='+str(c['objects']),
            'slot='+ops[c['op']]+'.'+menu['slots'][c['op']][c['slot']]]
    groups+=['world='+kind for kind in context['world']]
    groups+=['maxEqual.'+k+'='+str(v) for k,v in sorted(context['multiplicity'].items())]
    for i in table['objects']:
        groups.append('choices.'+table['classes'][i]+'='+str(c['kinds'].count(i)))
    return groups


def targets(c,menu,table):
    # Keep all typed addresses in training. For feasibility alone a second
    # endpoint identical to its first is forbidden by scene.mjs.
    candidates=sorted(c['peers']+[c['good']])
    kind=dict(zip(candidates,c['kinds'],strict=True))
    assert kind[c['good']]==c['kind']
    valid=set(candidates)
    if menu['ops'][c['op']]=='tool.draw-arrow':
        valid.difference_update(c['current'])
    assert c['good'] in valid
    tests={'reusePrevious':set(c['prior']),'reuseEarlierSlot':set(c['current']),
           'useEmitted':set(c['new']),'firstAddress':{min(candidates)},'lastAddress':{max(candidates)}}
    for j in range(max(map(len,menu['slots']))):
        tests['reusePrevious.'+str(j)]=set(c['prior'][j:j+1])
    for t in table['objects']:
        tests['select.'+table['classes'][t]]={i for i in candidates if kind[i]==t}
    for k,choices in tests.items():
        yield k,(int(c['good'] in choices),int(bool(valid&choices)),int(bool(valid-choices)))


def direction_table(observations,arm,menu,by_position=False):
    groups=defaultdict(Counter)
    missing=[]
    for c in observations:
        if not c['eligible']:
            continue
        key=(c['previous'],c['op'],c['slot'],len(c['peers'])+1,c['eligible'])
        if by_position:key+=(c['action']+1,)
        groups[key][c['good'] in c['prior']]+=1
    outcomes=[]
    for key,counts in sorted(groups.items()):
        previous,op,slot,size,eligible,*position=key
        role=menu['ops'][op]
        arrow=role=='tool.draw-arrow'
        same,different=counts[True],counts[False]
        record=dict(previous=menu['ops'][previous],operation=role,slot=menu['slots'][op][slot],
                    menu=size,eligible=eligible,same=same,different=different)
        if position:record['position']=position[0]
        if skew(same,same+different):
            if arrow:verdict='arrow'
            elif eligible==size:verdict='typed'
            elif arm=='repeat' and same==0:verdict='control'
            else:verdict='wanted'
            record['verdict']=verdict
            if verdict in ('wanted','arrow') and min(same,different)==0:
                missing.append(record)
        outcomes.append(record)
    return outcomes,missing


def paired_arrows(observations,menu):
    groups=defaultdict(dict)
    for c in observations:
        if not c['eligible'] or menu['ops'][c['op']]!='tool.draw-arrow':
            continue
        assert menu['ops'][c['previous']]=='tool.draw-arrow' and len(c['prior'])==2
        key=(c['t'],c['action'],len(c['peers'])+1)
        slot=menu['slots'][c['op']][c['slot']]
        groups[key][slot]=c['prior'].index(c['good']) if c['good'] in c['prior'] else 2
    by_size=defaultdict(Counter)
    for (_,action,size),choice in groups.items():
        assert set(choice)=={'from','to'}
        by_size[action,size][choice['from'],choice['to']]+=1
    roles=['priorFrom','priorTo','other']
    return [dict(position=i+1,menu=size,choices=[dict(source=a,destination=b,count=counts[j,k],
                 verdict='typed' if j==k and (j!=2 or size==3) else 'cross')
                 for j,a in enumerate(roles) for k,b in enumerate(roles)])
            for (i,size),counts in sorted(by_size.items())]


def operation_table(observations,menu,table,width):
    n=len(observations)
    counter=Counter((c['op'],c['slot'],c['action']) for c in observations)
    public=table['catalog']
    assert len(public)==menu['constants']
    assert not any(v['type'] in {table['classes'][i] for i in table['objects']} for v in public)
    assert all(c['good']>=len(public) for c in observations)
    result=[]
    for op,role in enumerate(menu['ops']):
        slots=[]
        for s,name in enumerate(menu['slots'][op]):
            types=[table['classes'][i] for i in table['objects'] if menu['domain'][op][s][i]]
            positions=[counter[op,s,i] for i in range(width)]
            total=sum(positions)
            assert types or not total
            slots.append(dict(name=name,objectKinds=types,total=total,positions=positions,
                              positionVerdict='sample' if types else 'typed',
                              constantCounts=[0]*len(public),constantVerdict='constant'))
        total=sum(d['total'] for d in slots)
        result.append(dict(operation=role or 'STOP',total=total,slots=slots,
                           verdict=('other' if any(s['objectKinds'] for s in slots) else 'typed') if skew(total,n) else None))
    assert sum(d['total'] for d in result)==n
    return result


def cross(observations,contexts,menu,table,arm):
    totals=Counter()
    hits=defaultdict(Counter)
    allow=defaultdict(Counter)
    reject=defaultdict(Counter)
    ops=menu['ops']
    names=set()
    for c in observations:
        context=contexts[c['t']]
        assert context['id']==c['id']
        tests=dict(targets(c,menu,table))
        names.update(tests)
        names.add('operation.'+(ops[c['op']] or 'STOP'))
        for group in cohort(c,context,menu,table):
            totals[group]+=1
            hits[group]['operation.'+ops[c['op']]]+=1
            for fact,(chosen,yes,no) in tests.items():
                hits[group][fact]+=chosen
                allow[group][fact]+=yes
                reject[group][fact]+=no
    names.update('operation.'+(k or 'STOP') for k in ops)
    rows=[]
    for group,n in sorted(totals.items()):
        detail={}
        for k in sorted(names):
            yes,can,other=hits[group][k],allow[group][k],reject[group][k]
            count=dict(yes=yes,no=n-yes)
            if not k.startswith('operation.'):
                count.update(canChoose=can,canAvoid=other)
                assert yes<=can and n-yes<=other
            if skew(yes,n):
                if k.startswith('operation.'):verdict='other'
                elif not can or not other:verdict='typed'
                elif arm=='repeat' and k.startswith('reusePrevious'):verdict='control'
                else:verdict='cross'
                count['verdict']=verdict
            detail[k]=count
        rows.append(dict(situation=group,n=n,facts=detail))
    return rows


def audit():
    meta=read(scene/'input4.json')
    menu=meta['menu']
    cfg=read(work/'pool.json')
    table=read(work/'classes.json')
    assert meta['accepted']==cfg['roleData']==digest(source)
    for k,name in [('slots','slots.jsonl'),('classes','classes.json'),('schedules','schedules.json'),('situations','situations.jsonl')]:
        assert digest(work/name)==cfg[k]
    slots=rows(work/'slots.jsonl')
    contexts=rows(work/'situations.jsonl')
    arms=schedules(slots)
    assert arms==read(work/'schedules.json')
    if phase=='scene':
        prior=rows(work/'original/slots.jsonl')
        assert len(prior)<=len(slots) and prior==slots[:len(prior)],'Original slots or their order changed'
    width=max(r['positionCount'] for r in contexts)
    detail={}
    errors=[]
    report=dict(phase=phase,accepted=cfg['roleData'],pool=digest(work/'pool.json'),
                code=digest(here/'exposure.py'),verdicts=reasons,arms={},missing=errors)
    for arm,order in arms.items():
        selected=[slots[i] for i in order]
        strata,missing=direction_table(selected,arm,menu)
        errors.extend(dict(arm=arm,**m) for m in missing)
        pos,holes=direction_table(selected,arm,menu,True)
        errors.extend(dict(arm=arm,**m) for m in holes)
        usage=Counter(order)
        report['arms'][arm]=dict(slots=len(order),distinct=len(usage),omitted=len(arms['full'])-len(usage),
                                alternatives=sum(len(c['peers']) for c in selected),
                                repeatedGroups=sum(v>1 for v in usage.values()),strata=strata,byPosition=pos,pairedArrows=paired_arrows(selected,menu))
        detail[arm]=dict(operations=operation_table(selected,menu,table,width),
                         pairs=cross(selected,contexts,menu,table,arm))
    assert report['arms']['full']['pairedArrows']==report['arms']['repeat']['pairedArrows']
    assert report['arms']['full']['alternatives']==report['arms']['repeat']['alternatives']==cfg['comparisons']
    raw=json.dumps(detail,separators=(',',':')).encode()
    path=work/'coverage-tables.json.gz'
    with path.open('xb') as f:f.write(gzip.compress(raw,mtime=0))
    report['tablesSHA256']=sha256(raw).hexdigest()
    report['pass']=not errors and cfg['counts']['matched']>0
    emit(work/'coverage.json',report)
    print(phase,report['pass'],len(errors),'missing',len(slots),'admitted',cfg['counts']['matched'],'matched')


def check():
    assert phase=='scene'
    parent=scene.parent/'coverage.json'
    local=work/'coverage.json'
    config=read(work/'pool.json')
    assert config['roleData']==digest(source) and config['phase']==phase
    for path in (parent,local):
        decision=read(path)
        assert decision['pass'] is True and decision['accepted']==config['roleData'],path
    assert decision['code']==digest(here/'exposure.py')
    assert decision['pool']==digest(work/'pool.json') and not decision['missing']
    assert sha256(gzip.decompress((work/'coverage-tables.json.gz').read_bytes())).hexdigest()==decision['tablesSHA256']
    return dict(coverage=digest(local),policyCoverage=digest(parent))


if __name__=='__main__':
    if '--check' in sys.argv:print(check())
    else:audit()
