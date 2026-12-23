"""Verify a one-pass Codex reading of open development remarks.

The manual labels are immutable input. A message is used only for a digest
and a presence check. No predictions, reader output or visitor history.
"""
from argparse import ArgumentParser
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
import gzip
import json

here=Path(__file__).resolve().parent
root=here.parents[2]
lineage=root/'tests/lineage/simulation'
pool=root.parent/'sop-llm-dataset/datasets/common/simulation/batches'
codeHash='0f66a2b2515dd255aacbcc396a03f06a15957a60316987c0222a2a698d6a49a8'
pins={
    'paths100':'66e2559c153f4f8e6f7ae322185e23856cc76e8ec2ede88074b776245f5e45cf',
    'rectangle108':'ccc62391fde5223277ec3db20f165a98b1a15c3708f2e12a5b778a7da8e33051',
    'pairs96':'7d76527d93cbf3a40f8074967609eeea6a4cc4d851e392068173010652aef6ea',
    'clauses99':'2b9ed7677915bb8fdd3644d4cd652c578744a59853af8d430ced7b6650e450dc',
    'count104':'a62a0f2501b7844369c89bcb96fccd6aece541216c3a1876f3cf9a080778a2cc',
    'sketch127':'d586ce490a5068bf77dce50fb659fec8860fef963e9c5b6e5020d0c8d0bce4c8'}
plans={
    'paths100':'212b88d1012509f3e8352ce867e77c696e9e28dfa823d36b5b9454222d8501da',
    'rectangle108':'7139460d2797632be9cecc6a38806f171736a1923006d170587990ccb2e56267',
    'contrasts96':'9c657338fbcfd5b2156d1183d2357c3568c4809100fc52d05fba6c41a60a612e'}
studies={
    'networks115':('paths100','networks115',100,499,'4e0b68a152b75a0e303ea58d936671787b804edd1be2978c7506510981dd589c'),
    'order108':('rectangle108','order108-full',120,112,'6e669071cfee6e22fcba7e673cf53a852c29e21d7ceebc1c158c71a7ab91a6ee')}
schedules={
    'paths100':'e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536',
    'repair112':'217927c4f22ba67781259da372d7c3aa8d3da9a558811240bd052d5d6e1afc08',
    'sketch127':'c851906817202c3164a23b1f92e63ffc95b5c4407b1707ee84d62dcd2b815c57'}
codes=dict(B='before',D='dropped',R='reported',O='opinion',H='hypothetical',
           N='negative',C='currentDrawing',F='domainObservation',E='domainPast',
           P='otherProjectOrAssociation',U='unclear',X='missing')


def compact(x):
    return json.dumps(x,ensure_ascii=False,separators=(',',':')).encode()


def digest(data):
    return sha256(data).hexdigest()


def load(path,pin):
    data=path.read_bytes()
    assert digest(data)==pin,path
    return json.loads(data)


def manual():
    data=(here/'codes.tsv').read_bytes()
    assert digest(data)==codeHash
    index={study:[] for study in studies}
    for row in data.decode().splitlines()[1:]:
        study,start,values=row.split('\t')
        assert int(start)==len(index[study])
        for value in values.split():
            label=value.removesuffix('?')
            assert len(label) in (1,2) and len(set(label))==len(label)
            item=dict(primary=codes[label[0]],secondary=codes[label[1]] if len(label)>1 else None,
                      uncertain=value.endswith('?'))
            index[study].append(item)
    for study,items in index.items():
        assert len(items)==studies[study][3]
    return index


def eligibility(packs):
    train=set(packs['sketch127']['families'])
    dev=set(packs['sketch127']['developmentParents'])
    blocked=set(packs['sketch127']['excludedParents'])
    for key,p in packs.items():
        if key=='pairs96':
            continue
        assert train==set(p['families']) and dev==set(p['developmentParents'])
        assert blocked==set(p['excludedParents'])
    assert not train & (blocked|dev) and (len(train),len(dev),len(blocked))==(230,69,26)
    assert train|dev==set(packs['pairs96']['families'])
    return train,dev,blocked


def credentials(stage):
    base=pool/stage
    ag=(base/'assignments.jsonl').read_bytes()
    a=list(map(json.loads,ag.splitlines()))
    raw=gzip.decompress((base/'plans.jsonl.gz').read_bytes())
    assert digest(raw)==plans[stage]
    script=root/'tools/simulation'/('pairs96' if stage=='contrasts96' else stage)/'assign.mjs'
    stamps=dict(plans=plans[stage],assignments=digest(ag),brief=digest(script.read_bytes()))
    if stage=='contrasts96':
        assert stamps['assignments']=='7853af719c8a996e47bad643ff144d0618cd61d69ca8183bc93254e674d8d796'
    else:
        reg=(base/'writers.json').read_bytes()
        obj=json.loads(reg)
        assert digest(compact(a))==obj['index'] and obj['plans']==plans[stage]
        assert obj['script']==stamps['brief']
        stamps['writers']=digest(reg)
    return stamps,a,raw


def plan_index(stage):
    receipt,assigned,raw=credentials(stage)
    index={}
    for i,(q,body) in enumerate(zip(assigned,raw.splitlines(),strict=True)):
        p=json.loads(body)
        assert all(p[k]==q[k] for k in ('id','key','family'))
        assert p['split']=='train'
        c=p.get('context',{})
        if p.get('kind',c.get('kind'))!='remark':
            continue
        if stage=='paths100':
            goal,=p['goals']
            idea=c['reason']
            subjects='two given labels'
            value='drawn' if goal['shown'] else 'separate'
        elif stage=='rectangle108':
            idea=c['remark']
            subjects=p['spec']['subject']
            value=p['operation']
        else:
            idea=p['guide']['remark']
            refs=p['goal']['references']
            subjects=refs[0]['mode'] if refs else 'new'
            value=p['goal']['action']
        assert p['id'] not in index
        index[p['id']]=dict(id=p['id'],family=p['family'],idea=idea,subject=subjects,topic=value,
            nodes=sum(w['kind']=='node' for w in p['scene']['objects']),
            drawing=digest(compact(p['scene'])),program=p['key'],campaign=q['campaign'],
            row=i,fold=p.get('fold'),cell=p.get('orderCell'))
    return receipt,index


def open_rows(study,index,labels,dev):
    stage,source,n,count,pin=studies[study]
    cache=root/'runs/rectangle108'/source/'cache'
    headers=sorted(cache.glob('part-*.grade.json'))
    assert len(headers)==n and digest(b''.join(sha256(p.read_bytes()).digest() for p in headers))==pin
    items=[]
    for i in range(n):
        stem=cache/f'part-{i}.grade.json'
        head=json.loads(stem.read_bytes())
        assert head['study']==study and head['kind']=='grade' and head['split']=='development'
        assert head['index']==i and head['plans']==plans[stage]
        compressed=stem.with_suffix('.jsonl.gz').read_bytes()
        assert digest(compressed)==head['compressed']
        raw=gzip.decompress(compressed)
        assert digest(raw)==head['raw'] and len(raw.splitlines())==head['n']
        for line,g in enumerate(map(json.loads,raw.splitlines())):
            if g['kind']!='remark':
                continue
            plan=index[g['id']]
            assert plan['family']==g['family'] and plan['family'] in dev
            assert plan['program']==g['program'] and plan['drawing']==g['before']
            assert plan['campaign']==head['campaign']
            position=g['offset'] if stage=='paths100' else g['position']
            assert plan['row']==100*i+position
            # No command labels, execution receipts, syntax or scores are used.
            body=g['text'] if stage=='paths100' else g['message'].get('whole')
            ordinal=len(items)
            reading=labels[ordinal]
            assert (reading['primary']=='missing')==(not body)
            items.append(dict(study=study,ordinal=ordinal,id=g['id'],packet=i,gradeLine=line,
                writer=head['writer'],family=g['family'],drawing=plan['drawing'],nodes=plan['nodes'],
                assignedIdea=plan['idea'],subject=plan['subject'],topic=plan['topic'],cell=plan['cell'],
                messageSha256=digest(body.encode()) if body else None,**reading))
    assert len(items)==len({r['id'] for r in items})==count
    assert {k for k,v in index.items() if v['family'] in dev}=={r['id'] for r in items}
    return items


def counts(items,field):
    return dict(sorted(Counter(row[field] for row in items).items()))


def matrix(items,key):
    return {k:counts([x for x in items if x[key]==k],'primary') for k in counts(items,key)}


def development(rows):
    reliable=[x for x in rows if not x['uncertain']]
    return dict(assigned=len(rows),present=sum(r['messageSha256'] is not None for r in rows),
                drawings=len({r['drawing'] for r in rows}),families=len(counts(rows,'family')),
                primary={v:sum(x['primary']==v for x in rows) for v in codes.values()},
                uncertain=counts([r for r in rows if r['uncertain']],'primary'),
                certainPrimary=counts(reliable,'primary'),secondary=counts([r for r in rows if r['secondary']],'secondary'),
                byIdea=matrix(rows,'assignedIdea'),byTopic=matrix(rows,'topic'),subjects=counts(rows,'subject'),
                writers=counts(rows,'writer'),nodes=counts(rows,'nodes'))


def training(stage,index,packs,allowed,dev):
    """Count only assigned fields. The physical pack trace provides IDs only."""
    proof=packs['pairs96' if stage=='contrasts96' else stage]
    accepted=defaultdict(list)
    for source,entry in proof['sources'].items():
        path=root/'runs'/source/'input4.jsonl'
        body=path.read_bytes()
        assert digest(body)==entry['trace'] and len(body.splitlines())==entry['rows']
        lane='contrast' if stage=='contrasts96' else 'pieces' if source.startswith('mass38/paths100-pieces-') else 'whole'
        for record in map(json.loads,body.splitlines()):
            plan_id,unit,turn=record['id'].rsplit('-',2)
            assert unit==lane
            if plan_id not in index:
                continue
            assert turn=='0'
            plan=index[plan_id]
            assert plan['family']==record['parent'] and plan['family'] in proof['families']
            if stage!='contrasts96':
                assert plan['family'] in allowed
            accepted[lane].append(plan)
    totals={}
    unique=set()
    for lane,rows in accepted.items():
        seen={r['id'] for r in rows}
        assert len(seen)==len(rows)
        totals[lane]=dict(physicalRows=len(rows),firstOccurrences=len(seen-unique),idea=counts(rows,'idea'),
            topic=counts(rows,'topic'),activeThemes=len(counts(rows,'family')),
            laterDevelopmentFamily=sum(r['family'] in dev for r in rows))
        unique|=seen
    return dict(assigned=len(index),assignedTopics=counts(index.values(),'topic'),
                acceptedDistinctPlans=len(unique),accepted=totals)


def make():
    packs={k:load(lineage/k/'packs.json',pin) for k,pin in pins.items()}
    train,dev,blocked=eligibility(packs)
    labels=manual()
    metadata={}
    typed={}
    rows=[]
    for name,(stage,*_) in studies.items():
        metadata[stage],typed[stage]=plan_index(stage)
        rows.extend(open_rows(name,typed[stage],labels[name],dev))
    metadata['contrasts96'],typed['contrasts96']=plan_index('contrasts96')
    assert len(rows)==611
    census={k:training(k,typed[k],packs,train,dev) for k in typed}
    presence={}
    for key,pin in schedules.items():
        sources=load(lineage/key/'schedule.json',pin)['sources']
        presence[key]=[]
        for study in typed:
            spec=packs['pairs96' if study=='contrasts96' else study]['sources']
            included=set(sources)&set(spec)
            if included:
                assert included==set(spec)
                assert all(sources[k]['trace']==spec[k]['trace'] for k in spec)
                presence[key].append(study)
    summary=dict(version=1,author='Codex',developmentOnly=True,manualLabels=codeHash,
                 plans=metadata,packs=pins,schedules=schedules,headerRoots={s:v[-1] for s,v in studies.items()},
                 subjects={s:development([x for x in rows if x['study']==s]) for s in studies},
                 assignmentOnly=census,trainingSourcesPresent=presence,
                 familyLocks=dict(train=len(train),development=len(dev),excluded=len(blocked),
                                  bySource=dict(Counter(k.split('-')[1] for k in sorted(train)))))
    return {'reading.jsonl':b''.join(compact(row)+b'\n' for row in rows),
            'summary.json':json.dumps(summary,indent=2,ensure_ascii=False).encode()+b'\n'}


if __name__=='__main__':
    cli=ArgumentParser()
    cli.add_argument('--write',action='store_true',help='Create new derived reports once')
    args=cli.parse_args()
    for name,body in make().items():
        path=here/name
        if args.write and not path.exists():
            with path.open('xb') as f:
                f.write(body)
        assert path.read_bytes()==body,path
        print(name,digest(body))
