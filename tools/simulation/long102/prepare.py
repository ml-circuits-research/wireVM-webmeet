"""Reconcile every supervised node, shape or copy row with its original input4 inventory."""
from collections import Counter, defaultdict
from argparse import ArgumentParser
import csv
import gzip
import json
import runpy
import subprocess

from common import (HERE, ROOT, DATA, RUNS, LOG, BASE, PIN, REGISTER, read, rows, check,
                    compact, digest, sha, write_json, write_rows, aggregate)

STORY = 'stories35/scene'
EXCHANGE = 'exchanges-v1'
KINDS = ('node', 'shape', 'copy')
STEPS = ('scene','focus','say','syntax','calls','after','reply','replySyntax')
CONVERSATIONS = ('conversationPlans38/flows', 'conversationPlans38/returns')


def census(schedule):
    pin = read(LOG / 'factors94/blend86/report.json')
    assert pin['schedule'] == PIN and pin['rows'] == schedule['rows']
    source = check(RUNS / 'factors94/blend86/rows.tsv.gz', pin['outputs']['rows.tsv.gz'])
    selected, counts, freq = defaultdict(dict), Counter(), Counter()
    with gzip.open(source, 'rt') as f:
        for r in csv.DictReader(f, delimiter='\t'):
            key, index = r['source'], int(r['index'])
            assert index == counts[key]
            counts[key] += 1
            program = r['supervisedProgram'].split()
            operations = [kind for kind in KINDS if kind in program]
            freq.update(operations)
            if operations or 'stories35' in key or 'changed-' in key:
                selected[key][index] = dict(source=key,index=index,id=r['id'],parent=r['parent'],
                    writer=r['writer'],board=r['board'],operations=operations,
                    weight=float(r['weight']),program=program,masked=int(r['masked']))
    assert counts == {k:v['rows'] for k,v in schedule['sources'].items() if v['rows']}
    assert freq == dict(node=17026,shape=843,copy=10236)
    return selected, freq


def family(source, trace):
    if 'key' in trace:
        return trace['key']
    if source.startswith('mass38/'):
        return source.replace('mass38/blend86-','mass38/')
    name=source.split('/')[-1].removeprefix('bound54-').removeprefix('relabel54-')
    if name=='stories35-scene':
        return STORY
    if name==EXCHANGE:
        return EXCHANGE
    if name.startswith(('conversationPlans38-', 'mass38-')):
        return name.replace('-', '/', 1)
    return name


def packets(data, registry, schedule):
    codec = runpy.run_path(str(check(HERE.parent / 'effects92/inspect.py')))
    classes=read(LOG / 'coverage/classes.json')['classes']
    product=read(LOG / 'product38/menu.json',schedule['menu'])
    for key, candidates in data.items():
        def file(extension):
            path=RUNS / key / ('input4.'+extension)
            return check(path,registry[path.relative_to(ROOT.parent).as_posix()]['sha256'])
        lock=schedule['sources'][key]
        metadata=read(file('json'))
        assert metadata['trace']==lock['trace'] and metadata['rows']==lock['rows']
        menu=metadata['menu']
        assert [op or 'STOP' for op in menu['ops']]==[r['op'] for r in product['operations']]
        graph=codec['Graph'](codec['arrays'](file('npz')),classes,product['constants'])
        trace=rows(file('jsonl'),lock['trace'])
        for (index,calls),t in zip(codec['programs'](graph,menu),trace,strict=True):
            if index not in candidates:
                continue
            r=candidates[index]
            k=family(key,t)
            if not r['operations'] and k!=STORY:
                continue
            assert t.get('id','unknown')==r['id'],(key,index)
            selected=[c for c in calls if c['keep']]
            assert r['program']==[c['op'] for c in selected] and len(calls)-len(selected)==r['masked']
            context=t.get('context',t)
            assert context['condition']=='input4' and context['world']==graph.memory[index]
            values=[pos for pos in range(graph.world,graph.limit) if graph.kind(pos)=='vm.value']
            current=[graph.value(p,3) for p in values]
            ptrs=[c['args']['name'] for c in selected if c['op']=='node']
            hints=[current[values.index(p)] if p in values else None for p in ptrs]
            assert len(current)==len(set(current))
            if r['id']=='unknown':
                assert k==EXCHANGE
                r['id']=f'exchange-input4-{index}'
            group='stories' if k==STORY else 'exchanges' if k==EXCHANGE else 'conversation' if k in CONVERSATIONS else 'diagram'
            r.update(group=group,archive=k,roles=context['turns'],labels=t['labels'],prior=t.get('relabel',{}).get(
                'originalLabels',t.get('originalLabels',t['labels'])),storedSyntax=t.get('input',t.get('syntax')),
                oldPlan=t.get('plan') or t.get('relabel',{}).get('plan'),
                receiptBefore=t.get('before'),receiptAfter=t.get('after'),packed=current,pointers=ptrs,
                hints=hints,anchored=sum(graph.anchored(p) for p in ptrs),origin=t.get('origin'),
                historyWires=context['history'],worldWires=context['world'])
            for name in ('parent','writer'):
                if r[name]=='unknown':
                    r[name]=None
            yield r


def docsteps(doc):
    prev=doc['initial']
    for i,turn in enumerate(doc['turns']):
        assert turn['turn']==i
        after=turn['after']
        yield {**{k:turn[k] for k in ('say','syntax','calls','reply','replySyntax')},
                'scene':prev['scene'],'after':after['scene'],'focus':prev['focus'],
                'afterFocus':after['focus'],'priorProfile':prev.get('profile'),'afterProfile':after.get('profile')}
        prev=after


def conversation(key,wanted):
    lock=read(LOG/(key+'.json'))
    for d in rows(DATA/key/'records.jsonl.gz',lock['accepted']):
        if not d['accepted']:
            continue
        assert d['split']=='train' and not d.get('policyUsed')
        history=[]
        for i,step in enumerate(docsteps(d)):
            ident=d['id']+'#'+str(i)
            if ident in wanted:
                yield dict(**step,id=ident,parent=d['parent'],split='train',history=history.copy(),
                           openingAxis=d.get('axisFirst'),writer=d['origin'] if isinstance(d['origin'],str) else d['origin']['campaign'],
                           conversation=d['id'])
            history.append(dict(**step,id=ident))


def scene_records(key,wanted,lock):
    if key in CONVERSATIONS:
        yield from conversation(key,wanted)
        return
    tag='stories35' if key==STORY else key.split('/')[-1]
    reference=lock.get('accepted') or read(RUNS/key/'input4.json')['accepted']
    for row in rows(RUNS/tag/'scene.jsonl',reference):
        if key==STORY or row['id'] in wanted:
            assert row['split']=='train'
            yield row


def exchanges():
    found=defaultdict(list)
    for source in ['lexical-v1/rehearsal.jsonl','interleaved-sources/cases.jsonl']:
        for i,record in enumerate(rows(RUNS/source)):
            for j,r in enumerate(record if isinstance(record,list) else record['commands']):
                assert r['split']=='train'
                found[sha(r['syntax'].encode())].append((source,i,j,r['text'],r['syntax']))
    return found


def attach(item,raw):
    pair=item['archive'],item['id']
    assert raw['id']==item['id'] and raw['split']=='train'
    assert item['storedSyntax'] in {sha(raw['syntax'].encode()),digest(raw['syntax'])},pair
    plan=item.pop('oldPlan') or raw['calls']
    assert digest(raw['calls'])==item['prior'] and digest(plan)==item['labels'],pair
    assert [v['type'].removeprefix('tool.draw-') for v in plan]==item['program'] and not item['masked'],pair
    item.update(parent=raw['parent'],writer=item['writer'] or raw.get('writer'),
                originMessage=sha(raw['say'].encode()),hasOrder=bool(raw.get('sourceOrder')),
                status='archived',usesLayout='layout' in raw['scene'])
    return plan


def project(batch):
    records=[]
    for t,doc in batch:
        records.append(dict(say=doc['say'],syntax=doc['syntax'],order=doc.get('sourceOrder')))
    data=''.join(compact(r)+'\n' for r in records)
    proc=subprocess.run(['node',str(HERE/'project.mjs')],input=data.encode(),stdout=subprocess.PIPE,check=True)
    for (t,doc),result in zip(batch,map(json.loads,proc.stdout.splitlines()),strict=True):
        if result.get('error'):
            t.update(result,status='unknown')
            continue
        now=result['ordered']
        old=t['packed']
        t.update(status='equal' if now==old else 'changed',sameSet=set(now)==set(old),
                 sameUnorderedNominals=old==result['legacy'],current=now,added=len(set(now)-set(old)),
                 lost=len(set(old)-set(now)),nameLoss=sum(p not in now for p in t['hints']),
                 moved=sum(p in now and old.index(p)!=now.index(p) for p in t['hints']))


def trajectory(s):
    return {k:s[k] for k in STEPS}


def story_source(archive):
    # Variants are real alternate suffixes. Use the entire path, not an ID prefix.
    def sig(parent,steps):
        return digest([parent,steps])
    index={sig(s['parent'],s['history']+[trajectory(s)]):key for key,s in archive.items()}
    assert len(index)==len(archive)
    for r in archive.values():
        prior=[]
        for past in r['history']:
            prior.append(dict(past))
            key=index[sig(r['parent'],prior)]
            assert trajectory(archive[key])==past
            past['id']=key


def task(row,raw,plan,plans):
    def convert(turn):
        info={k:turn[k] for k in STEPS if k in turn}
        for field in ('id','afterFocus','afterDigest','priorProfile','afterProfile','sourceOrder'):
            if field in turn:
                info[field]=turn[field]
        return info
    current=convert(raw)
    current['calls']=plan
    history=[]
    for i,past in enumerate(raw.get('history',[])):
        h=convert(past)
        h.setdefault('id',row['id']+'#history-'+str(i))
        recorded=plans.get(h['id'])
        if recorded:
            h['calls']=recorded
        h['scheduledPrefix']=bool(recorded)
        history.append(h)
    result=dict(**current,parent=raw['parent'],writer=row['writer'],split='train',history=history,
                previous={k:row[k] for k in ('source','index','weight','labels','prior','storedSyntax','status',
                                             'receiptBefore','receiptAfter','historyWires','worldWires','group')})
    for field in ('openingAxis','opening','initialQuestion','composeKnowledge','conversation'):
        if raw.get(field) is not None:
            result[field]=raw[field]
    return result


def attach_all(records,schedule,out,lanes):
    by=defaultdict(list)
    for r in records:
        by[r['archive']].append(r)
    todo=defaultdict(list)
    tasks=[]
    for key,group in sorted(by.items()):
        if key==EXCHANGE:
            lookup=exchanges()
            batch=[]
            for t in group:
                items=lookup[t['storedSyntax']]
                variants={(s,syntax) for _,_,_,s,syntax in items}
                t.update(coords=[a[:3] for a in items],status='unknown')
                if len(variants)!=1:
                    t['error']='exchangeTextNotUnique'
                    continue
                ((text,syntax),)=variants
                t.update(originMessage=sha(text.encode()),hasOrder=False)
                batch.append((t,dict(say=text,syntax=syntax)))
            project(batch)
            for t in group:
                if t['status']!='equal':
                    t['deferred']='historicalExchangeContext'
            continue
        ids={r['id'] for r in group}
        lock=schedule['sources'][group[0]['source']] if group[0]['source'].startswith('mass38/') else {}
        docs={r['id']:r for r in scene_records(key,ids,lock)}
        assert ids<=docs.keys(),(key, sorted(ids-docs.keys())[:3])
        plans={}
        for r in group:
            assert r['id'] not in plans,(key,r['id'])
            plans[r['id']]=attach(r,docs[r['id']])
        if key==STORY:
            assert len(docs)==2488 and len(group)==2445 and sum(not r['roles'] for r in group)==771
            story_source(docs)
        project([(r,docs[r['id']]) for r in group])
        for row in group:
            if row['status']=='equal' and key!=STORY:
                continue
            raw=docs[row['id']]
            if not row['writer'] or not raw.get('parent'):
                row['deferred']='missingWriterOrFamily'
                continue
            lane=int(sha(raw['parent'].encode())[:8],16)%lanes
            item=task(row,raw,plans[row['id']],plans)
            row['lane']=lane
            tasks.append((row['source'],row['index']))
            todo[lane].append(item)
        print(key,len(group),Counter(r['status'] for r in group),flush=True)
    assert len(tasks)==len(set(tasks))
    files={}
    for i in range(lanes):
        name=f'input-{i}.jsonl.gz'
        files[name]=write_rows(out/name,todo[i])
    return files


def main():
    parser=ArgumentParser()
    parser.add_argument('out',type=lambda v:(ROOT/v).resolve())
    parser.add_argument('--lanes',type=int,default=6)
    args=parser.parse_args()
    assert args.out.is_relative_to(RUNS/'long102') and args.lanes>0
    schedule=read(BASE,PIN)
    for source in [HERE/'common.py',HERE/'prepare.py',HERE/'project.mjs',
                   ROOT.parent/'nlu-demo/docs/model-comparison/build/runtime.zip',
                   ROOT/'models/common/encoder.mjs',ROOT/'models/common/archive.mjs',
                   ROOT/'wireVMTools/common/wires.mjs',ROOT/'wireVMTools/common/source-order.mjs',
                   ROOT.parent/'soplang-nlu/lib/syntax.mjs',ROOT.parent/'soplang-nlu/lib/source-order.mjs']:
        check(source)
    source=read(LOG/'factors94/blend86/sources.json')['files']
    selected,freq=census(schedule)
    records=list(packets(selected,source,schedule))
    files=attach_all(records,schedule,args.out,args.lanes)
    files['inventory.jsonl.gz']=write_rows(args.out/'inventory.jsonl.gz',records)
    files['sources.json']=write_json(args.out/'sources.json',REGISTER)
    groups={k:[r for r in records if k in r['operations']] for k in KINDS}
    groups.update(stories=[r for r in records if r['archive']==STORY],
                  openings=[r for r in records if r['archive']==STORY and not r['roles']],
                  blank=[r for r in records if r['board']=='empty' and 'node' in r['operations']],
                  all=records)
    summary={}
    for name,group in groups.items():
        summary[name]=dict(**aggregate(group),current=Counter(r['status'] for r in group),
                           deferred=Counter(r['deferred'] for r in group if r.get('deferred')),
                           lanes=Counter(r['lane'] for r in group if 'lane' in r),
                           nameLoss=sum(r.get('nameLoss',0) for r in group),
                           moved=sum(r.get('moved',0) for r in group))
        print(name,len(group),summary[name]['current'],summary[name]['deferred'],flush=True)
    assert all(summary[k]['rows']==n for k,n in freq.items())
    assert summary['openings']['current']==dict(changed=771)
    assert summary['blank']['current']==dict(equal=2439,changed=1216)
    lock=dict(schedule=PIN,rows=schedule['rows'],packs=len(schedule['sources']),groups=summary,
              raw=files,reader=schedule['reader'],lanes=args.lanes,policyInference=False)
    write_json(args.out/'distribution.json',lock)


if __name__=='__main__':
    main()
