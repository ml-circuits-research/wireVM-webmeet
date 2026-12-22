"""Offline inspection of the order74 training schedule and the public arrow panel."""
import ast
import gc
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import json
from pathlib import Path
import struct
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[3]
RUNS = ROOT/'runs'
LOG = ROOT/'tests/lineage/simulation'
WEB = ROOT.parent/'nlu-demo/benchmarks/webmeet'
DEST = LOG/'arrow84'
BATCH=ROOT.parent/'sop-llm-dataset/datasets/common/simulation/batches'
F,A,Q,L='tool.draw-find','tool.draw-arrow','tool.draw-ask','tool.draw-ask-link'
SHA=lambda data:sha256(data).hexdigest()
SCHEDULE=(LOG/'order74/schedule.json').read_bytes()
SPEC=json.loads(SCHEDULE)


def visible(path):
    return path.is_file() and path.stat().st_mode & 4


def read(path):
    assert visible(path),path
    return path.read_bytes()


def matrix(z,key):
    # Small uncompressed NumPy tables in the training archives.
    data=z.read(key+'.npy')
    assert data[:8]==b'\x93NUMPY\x01\x00'
    p=10+int.from_bytes(data[8:10],'little')
    head=ast.literal_eval(data[10:p].decode())
    assert not head['fortran_order']
    n,*shape=head['shape']
    width=shape[0] if shape else 1
    code={'<f4':'f','<i4':'i','|b1':'?','|u1':'B'}[head['descr']]
    result=list(struct.iter_unpack('<'+str(width)+code,memoryview(data)[p:]))
    assert len(result)==n
    return result


def packs():
    total=Counter()
    for name,s in SPEC['sources'].items():
        p=RUNS/name
        meta=json.loads(read(p/'input4.json'))
        raw=read(p/'input4.jsonl')
        assert SHA(raw)==s['trace']==meta['trace']
        n=s['rows']
        assert n==meta['rows']
        traces=list(map(json.loads,raw.splitlines()))
        assert len(traces)==n
        ops=meta['menu']['ops']
        path=p/'input4.npz'
        assert visible(path),path
        if 'packed' in s:
            assert SHA(read(path))==s['packed']
        with ZipFile(path) as z:
            assert matrix(z,'dev')==[(False,)]*n
            gold=matrix(z,'gold')
            mask=matrix(z,'mask') if 'mask.npy' in z.namelist() else [(1,)]*len(gold)
        weights=[1.0]*n
        if 'weights' in s:
            data=read(LOG/s['weightFile'])
            assert SHA(data)==s['weights']
            weights=struct.unpack('<'+str(n)+'f',data)
        choices=[[] for _ in traces]
        for (i,_,op,*args),(active,) in zip(gold,mask,strict=True):
            if active>0:
                kind=ops[op] or 'STOP'
                choices[i].append(kind)
                total[kind]+=1
        assert all(x[-1]=='STOP' and x.count('STOP')==1 for x in choices)
        yield name,s,meta,traces,[tuple(c[:-1]) for c in choices],weights
    assert total==Counter(SPEC['operations']) and total['STOP']==SPEC['rows']==189560


def compact(x):
    return SHA(json.dumps(x,separators=(',',':'),ensure_ascii=False).encode())


def normal(text):
    return ' '.join(text.casefold().split())


def literal(x):
    if not x.startswith('literal.'):
        return ''
    first,*parts=x[8:].split('_')
    buf=bytearray(first.encode())
    for tail in parts:
        buf.append(int(tail[:2],16))
        buf.extend(tail[2:].encode())
    return buf.decode()


def shape(syntax):
    # Ordered SOP wire classes. No interpretation of text, role or word choice.
    return ' '.join(w.removeprefix('syntax.') for w in syntax.split() if w.startswith('syntax.'))


def mention(tokens,query):
    key=normal(query).split()
    return [i for i in range(len(tokens)) if key and tokens[i:i+len(key)]==key]


def order(tokens,source,dest):
    if not tokens:
        return 'unrecorded'
    s,t=mention(tokens,source),mention(tokens,dest)
    if not s or not t or s[0]==t[0]:
        return 'unresolved'
    return 'source-first' if s[0]<t[0] else 'destination-first'


def legacy():
    # Use the tracked accepted pairs archive. The materialized per-shard
    # scene copies are private and are never opened.
    ids={}
    pairs=ROOT.parent/'sop-llm-dataset/datasets/common/simulation/batches/pairs39/accepted.jsonl.gz'
    raw=gzip.decompress(read(pairs))
    for name in ['pairs','stories35','name39-fresh','name39-balanced','drawPlans38']:
        body=raw if name=='pairs' else read(RUNS/name/'scene.jsonl')
        for x in map(json.loads,body.splitlines()):
            assert x['split']=='train'
            if x['id'] in ids:
                assert x['say']==ids[x['id']]['say']
            ids[x['id']]={k:x[k] for k in ('parent','writer','say','syntax','scene','focus','calls')}
    text=read(RUNS/'lexical-v1/rehearsal.jsonl')
    assert SHA(text)==json.loads(read(ROOT/'tests/lineage/lexical-v1/rehearsal.json'))['sha256']
    rehearsal=defaultdict(set)
    for session in map(json.loads,text.splitlines()):
        for t in session:
            assert t['split']=='train'
            rehearsal[SHA(t['syntax'].encode())].add((t['syntax'],t['text']))
    for t,x in rehearsal.items():
        if len(x)==1:
            syntax,say=next(iter(x))
            ids[t]=dict(say=say,syntax=syntax)
    return ids


def scenes(k,meta,traces):
    if not k.startswith('mass38/order74-'):
        return {}
    raw=read(RUNS/k.removeprefix('mass38/')/'scene.jsonl')
    assert SHA(raw)==meta['accepted']
    items={}
    for r,t in zip(map(json.loads,raw.splitlines()),traces,strict=True):
        assert r['split']=='train' and all(r[c]==t[c] for c in ('id','parent','writer'))
        assert compact(r['calls'])==t['labels']
        items[r['id']]=r
    return items


def corpus(k):
    if k.startswith('trunk59/'):
        return 'legacy'
    slug=Path(k).name
    if 'lookup41-' in slug:
        return slug.split('lookup41-')[1].split('-')[0]
    if 'composition60-' in slug:
        return 'composition60'
    return 'new-'+slug.split('-')[1]


def collect():
    older=legacy()
    intentions={}
    for source in ['plans','plans45','relative','relative45']:
        for line in gzip.decompress(read(BATCH/'lookup41'/(source+'.jsonl.gz'))).splitlines():
            v=json.loads(line)
            intentions[v['id']]=[g['intent']['action'] for g in v.get('intents',[v])]
    bindings={}
    for line in gzip.decompress(read(BATCH/'contrasts74/revision77/plans.jsonl.gz')).splitlines():
        v=json.loads(line)
        if v['zone']=='G':
            bindings[v['id']]=[h['objects'] for h in v['trail'][-1]['intents'][0]['hints']]
    record=[]
    programs=Counter()
    weights=Counter()
    by_pack={}
    for k,s,meta,traces,choices,scale in packs():
        relevant=sum(A in seq or seq in [(F,Q),(F,L),(F,F,Q)] for seq in choices)
        by_pack[k]=dict(rows=len(choices),trace=s['trace'],arrows=sum(seq.count(A) for seq in choices),
                        rowsWithArrows=sum(A in seq for seq in choices),single=sum(seq==(F,F,A) for seq in choices))
        scene=scenes(k,meta,traces) if relevant else {}
        for i,(t,seq,w) in enumerate(zip(traces,choices,scale,strict=True)):
            programs[seq]+=1
            weights[seq]+=w
            if A not in seq and seq not in [(F,Q),(F,L),(F,F,Q)]:
                continue
            ident=t.get('id') or t['syntax']
            r=scene.get(ident) or older.get(ident,{})
            adjusted=t.get('relabel',t)
            calls=adjusted.get('plan',r.get('calls',[]))
            if calls:
                assert compact(calls)==t['labels'],(k,i)
            if 'originalLabels' in adjusted and r.get('calls'):
                assert compact(r['calls'])==adjusted['originalLabels'],(k,i,ident)
            objects=r.get('scene',{}).get('objects')
            labels={o['id']:o['label'] for o in objects or [] if o['kind']=='node'}
            tokens=[str(x['value']).casefold() for x in r.get('sourceOrder',[])]
            typ=tuple(c['type'] for c in calls)
            ctx=t.get('context',t)
            n=seq.count(A)
            cls=('single' if seq==(F,F,A) else 'multi' if n>1 else 'mixed' if n else
                 'ask-link' if L in seq else 'ask' if seq==(F,Q) else 'two-ask')
            raw=normal(r.get('say',''))
            info=dict(pack=k,index=i,source=corpus(k),category=cls,ops=' '.join(seq),edges=n,
                      writer=t.get('writer') or r.get('writer') or 'unknown',
                      parent=t.get('parent') or r.get('parent'),id=ident,weight=w,
                      history=bool(ctx['history']),textHash=SHA(raw.encode()) if raw else None,
                      world=compact(objects) if objects is not None else None,
                      nodes=len(labels) if objects is not None else None,
                      shape=shape(r.get('syntax','')),words=len(tokens) or None,
                      orderAvailable=bool(tokens),typed=typ==seq)
            if not n:
                info['intended']=' '.join(intentions.get(r.get('origin'),[])) or 'unknown'
                info['status']=' '.join(x['status'] for x in r.get('hits',[])) or 'unknown'
            if n:
                arcs=[c['args'] for c in calls if c['type']==A]
                endpoints=[a[v] for a in arcs for v in ('from','to')]
                info['distinctEnds']=len(set(endpoints)) if arcs else None
                info['allExisting']=all(p in labels for p in endpoints) if objects is not None and arcs else None
                info['sharedEndpoint']=len(set(endpoints))<len(endpoints) if arcs else None
                info['onlyEdges']=all(x in (A,F) for x in seq)
                info['arrowLayout']=sum(1 for j,q in enumerate(seq) if q==A and seq[max(0,j-2):j]==(F,F))
            if cls=='single':
                assert typ==seq and arcs[0]['from']!=arcs[0]['to']
                args=[literal(c['args']['query']) for c in calls[:2]]
                info['queryOrder']=order(tokens,*args)
                info['focus']='unknown'
                if labels:
                    assert info['allExisting']
                    a,b=(labels[o] for o in endpoints)
                    info.update(labelOrder=order(tokens,a,b),
                                exactLabels=[normal(q)==normal(name) for q,name in zip(args,(a,b))],
                                mentions=sum(bool(mention(tokens,name)) for name in (a,b)) if tokens else None,
                                focus='source' if r['focus']==endpoints[0] else 'destination' if r['focus']==endpoints[1]
                                    else 'other' if r['focus'] else 'none')
                    info['boardPlan']=compact([objects,r['focus'],arcs])
                    info['pairWorld']=compact([objects,r['focus'],sorted(endpoints)])
                    info['roleOrder']=endpoints[0]<endpoints[1]
                    if r.get('hits'):
                        info['foundOrdered']=[x['objects'] for x in r['hits']]==[[p] for p in endpoints]
                    if r.get('situation') in bindings:
                        info['assignedOrdered']=bindings[r['situation']]==[[p] for p in endpoints]
                    if tokens and info['queryOrder'] in ('source-first','destination-first'):
                        wordings=tokens.copy()
                        for arg in args:
                            for j in mention(tokens,arg):
                                wordings[j:j+len(arg.split())]=['<ref>']+['']*(len(arg.split())-1)
                        info['masked']=SHA(' '.join(filter(bool,wordings)).encode())
            record.append(info)
    return record,programs,weights,by_pack


def panel():
    f=WEB/'cases/context/parameters79/arrow.jsonl'
    p=WEB/'results/context/parameters79/order74/off'
    meta=json.loads(read(p/'arrow.json'))
    breakdown=json.loads(read(p/'arrow-breakdown.json'))
    cases=read(f)
    raw=gzip.decompress(read(p/'arrow.jsonl.gz'))
    assert SHA(raw)==meta['raw']==breakdown['raw']
    assert SHA(cases)==meta['fixtures']==breakdown['fixtures']
    assert meta['weights']==json.loads(read(LOG/'order74/audit.json'))['archives']['wireVSS']['archive']
    outcomes={x['id']:x for x in breakdown['rows']}
    result=[]
    for case,actual in zip(map(json.loads,cases.splitlines()),map(json.loads,raw.splitlines()),strict=True):
        assert case['id']==actual['id']
        if case['id'] not in outcomes:
            continue
        goal,=case['goals']
        assert goal['action']=='arrow'
        a,b=(case['objects'][goal[k]]['label'] for k in ('target','to'))
        reading=actual['reading']
        tokens=[str(x['value']).casefold() for x in reading['sourceOrder']]
        z=outcomes[case['id']]
        result.append(dict(id=case['id'],category=case['category'],decision=z['decision'],
                           exact=actual['result']['exact'],hits=z['hits'],plan=z['calls'],
                           shape=shape(reading['syntax']),words=len(tokens),
                           mentions=sum(bool(mention(tokens,q)) for q in (a,b)),
                           labelOrder=order(tokens,a,b),nodes=len(case['objects']),
                           textHash=SHA(normal(case['text']).encode())))
    assert len(result)==65
    return result,meta


def stats(rows):
    def unique(key):
        return len({r.get(key) for r in rows if r.get(key)})
    def dist(key):
        return Counter(str(r.get(key)) for r in rows)
    return dict(rows=len(rows),weight=round(sum(r['weight'] for r in rows),3),
                arrows=sum(r['edges'] for r in rows),uniquePrograms=unique('ops'),
                writers=dist('writer'),sources=dist('source'),edges=dist('edges'),
                parents=unique('parent'),worlds=unique('world'),worldPlans=unique('boardPlan'),
                messages=unique('textHash'),syntaxClasses=unique('shape'),
                masked=unique('masked'),rowsMasked=sum(bool(r.get('masked')) for r in rows),
                missingTexts=sum(not r['textHash'] for r in rows),
                missingWorld=sum(not r['world'] for r in rows),
                history=dist('history'),nodes=dist('nodes'),focus=dist('focus'),
                allExisting=dist('allExisting'),onlyEdges=dist('onlyEdges'),shared=dist('sharedEndpoint'),
                sourceOrder=dist('orderAvailable'),mentionOrder=dist('labelOrder'),queryOrder=dist('queryOrder'),
                mentions=dist('mentions'),typed=dist('typed'),hits=dist('foundOrdered'),
                clauses=Counter(r['shape'].split().count('clause') if r['shape'] else -1 for r in rows))


def ledger():
    gc.disable()
    rows,counts,weights,sources=collect()
    gc.enable()
    cases,meta=panel()
    programs={' '.join(k):[v,round(weights[k],6)] for k,v in counts.items()}
    blob=dict(schedule=SHA(SCHEDULE),panel=meta,cases=cases,rows=rows,sources=sources,programs=programs)
    body=json.dumps(blob,separators=(',',':')).encode()
    path=DEST/'observations.json.gz'
    if path.exists():
        assert gzip.decompress(read(path))==body
    else:
        with path.open('xb') as f:
            f.write(gzip.compress(body,compresslevel=3,mtime=0))
    return blob


def summarize(blob):
    rows=blob['rows']
    cases_off=WEB/'results/context/parameters79/order74/off/arrow-breakdown.json'
    archived=json.loads(read(cases_off))
    assert archived['raw']==blob['panel']['raw']
    lookups={x['id']:' '.join(x['lookups']) for x in archived['rows']}
    groups={k:[x for x in rows if x['category']==k] for k in ['single','mixed','multi','ask','ask-link','two-ask']}
    single=groups['single']
    groups['onlyMulti']=[x for x in groups['multi'] if x['onlyEdges']]
    groups['sharedMulti']=[x for x in groups['onlyMulti'] if x['sharedEndpoint']]
    groups['trailingFind']=[x for x in groups['mixed'] if x['onlyEdges']]
    groups['named']=[x for x in single if x.get('mentions')==2]
    groups['namedReversed']=[x for x in single if x.get('labelOrder')=='destination-first']
    groups['selected']=[x for x in single if x['focus'] in ('source','destination')]
    groups['noScript']=[x for x in single if x['writer'] not in ('codex-grammar','unknown')]
    groups['bothQueries']=[x for x in single if all(x.get('exactLabels',[False]))]
    groups['matchedBoard']=[x for x in groups['named'] if 3<=x['nodes']<=6 and x['focus']=='none' and not x['history']]
    groups['matchedAuthor']=[x for x in groups['matchedBoard'] if x['writer'] not in ('unknown','codex-grammar')]
    groups['attributedMulti']=[x for x in groups['onlyMulti'] if x['writer'] not in ('unknown','codex-grammar')]
    pair=defaultdict(set)
    for x in single:
        if x.get('pairWorld'):
            pair[x['pairWorld']].add(x['roleOrder'])
    prefixes=Counter()
    weighted=Counter()
    for ops,(n,w) in blob['programs'].items():
        parts=ops.split()
        if parts and parts[0]==F:
            prefix=' '.join(parts[:2])
            prefixes[prefix]+=n
            weighted[prefix]+=w
    comments={}
    for k in ['ask','ask-link','two-ask']:
        comments[k]=dict(intents=Counter(r['intended'] for r in groups[k]),status=Counter(r['status'] for r in groups[k]))
    panel=[]
    for orig in blob['cases']:
        x=dict(orig)
        x['lookups']=lookups[x['id']]
        x['overlap']=sum(r['textHash']==x['textHash'] for r in rows)
        x['clauses']=x['shape'].split().count('clause')
        x['trainByWireClasses']=sum(r['shape']==x['shape'] for r in single)
        x['trainByWireClassesAndLabelCount']=sum(r['shape']==x['shape'] and r.get('mentions')==x['mentions'] for r in single)
        x['trainByWireClassesLabelsAndOrder']=sum(r['shape']==x['shape'] and r.get('labelOrder')==x['labelOrder']
            and r.get('mentions')==x['mentions'] and r.get('focus') in (('source','destination') if x['category']=='focus' else ('none',)) for r in single)
        panel.append(x)
    cases={}
    for k in ['all','source-first','destination-first','focus']:
        selected=[x for x in panel if k=='all' or x['category']==k]
        cases[k]={'rows':len(selected),'exact':sum(x['exact'] for x in selected),
                  'callsAndStatus':Counter(' '.join(x['plan'])+' / '+x['lookups'] for x in selected),
                  'decisions':Counter(x['decision'] for x in selected),
                  'clauses':Counter(x['clauses'] for x in selected),
                  'mentions':Counter(x['mentions'] for x in selected),
                  'order':Counter(x['labelOrder'] for x in selected),
                  'matches':{field:sum(x[field]>0 for x in selected) for field in selected[0] if field.startswith('trainBy') or field=='overlap'}}
    return dict(sha256=SHA(read(DEST/'observations.json.gz')),schedule=blob['schedule'],
                rows=sum(v[0] for v in blob['programs'].values()),sources=len(blob['sources']),
                groups={k:stats(r) for k,r in groups.items()},contrast=comments,
                singleSource={k:stats([r for r in single if r['source']==k]) for k in sorted({x['source'] for x in single})},
                singleOrdered=Counter(str(x.get('assignedOrdered')) for x in single),
                afterFirstFind=prefixes,weightedAfterFirstFind=weighted,
                startingWithTwoFindsThenArrow=sum(v[0] for k,v in blob['programs'].items() if k.split()[:3]==[F,F,A]),
                uniqueUnorderedPairs=len(pair),bothDirections=sum(len(v)==2 for v in pair.values()),
                panel=cases,visibleRows=panel)


if __name__=='__main__':
    from sys import argv
    if argv[1:]==['--from-ledger']:
        raw=json.loads(gzip.decompress(read(DEST/'observations.json.gz')))
        assert raw['schedule']==SHA(SCHEDULE)
    else:
        assert not argv[1:]
        raw=ledger()
    result=summarize(raw)
    path=DEST/'summary.json'
    text=(json.dumps(result,indent=2)+'\n').encode()
    if path.exists():
        assert read(path)==text
    else:
        with path.open('xb') as f:
            f.write(text)
    print(result['rows'],result['sources'],result['panel']['all'])
