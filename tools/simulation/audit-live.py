#!/usr/bin/env python3
"""Audit the archived live-v1 teaching labels without contacting a model or executing a policy."""
from collections import Counter
from pathlib import Path
import gzip
import json
import runpy
import shlex
import sys

if not __debug__:
    raise RuntimeError('Assertions are required for this audit')
base = runpy.run_path(str(Path(__file__).with_name('audit-profile.py')))
DATA, HOME = base['DATA'], base['HOME']
read, lines, index, digest = (base[n] for n in ('read', 'lines', 'index', 'digest'))
counts, summary = base['counts'], base['summary']
SIM = DATA / 'datasets/common/simulation'
BATCH = SIM / 'batches/live-v1'
OUT = SIM / 'audits/live-v1'
SOL = 'gpt-6.2-sol'
COLLECTOR = 'gpu-08d6609695c1'


def hashed(value):
    return digest(json.dumps(value, ensure_ascii=False, separators=(',', ':')))


def parse(row):
    """Read a serialized SOP wire. Retain order and repeated reference fields."""
    key, kind, *slots = shlex.split(row)
    assert key.startswith('@')
    return key[1:], kind, [tuple(s.split('=', 1)) for s in slots]


def field(row, key):
    values = [v for k, v in parse(row)[2] if k == key]
    assert len(values) == 1, (row, key)
    return values[0]


def refs(row, key):
    return [v[1:] for k, v in parse(row)[2] if k == key and v.startswith('$')]


def wires(rows, kind):
    return [w for w in rows if w.split(' ', 2)[1] == kind]


def byid(rows):
    mapping = {w.split(' ', 1)[0][1:]: w for w in rows}
    assert len(mapping) == len(rows)
    return mapping


def only(items):
    one, = items
    return one


def board(wires_):
    result = []
    for line in wires(wires_, 'draw.view'):
        _, _, slots = parse(line)
        values = dict(slots)
        result.append(dict(name=values['label'], kind='edge' if 'from' in values else 'node',
                           id=values['object'][1:], colour=values['colour'],
                           **{'from':values.get('from','')[1:], 'to':values.get('to','')[1:]}))
    return result


def check_edits(row, visible):
    """Check each emitted view against the writer's archived structured edits."""
    objects = {o['id']:o.copy() for o in visible}
    steps = [s for s in row['steps'] if s['call']['type'].startswith('tool.draw-')]
    for edit, step in zip(row['edits'],steps,strict=True):
        target, value, op = edit['target'],edit['value'],edit['op']
        actual = only(board(step['outputs']))
        output = only(wires(step['outputs'],'draw.result'))
        assert refs(output,'object') == [actual['id']]
        names = {o['name']:o['id'] for o in objects.values() if o['kind']=='node'}
        call, args = step['call']['type'],step['call']['args']
        if op == 'node':
            assert call=='tool.draw-node' and target not in names and actual['id'] not in objects
            assert actual['kind']=='node' and actual['name']==target
        elif op == 'connect':
            assert call=='tool.draw-arrow' and actual['kind']=='edge' and actual['id'] not in objects
            assert actual['from']==args['from']==names[target] and actual['to']==args['to']==names[value]
        else:
            assert actual['id']==args['target']==names[target]
            assert call=={'rename':'tool.draw-rename','colour':'tool.draw-set'}[op]
            expected=dict(objects[names[target]])
            expected['name' if op=='rename' else 'colour']=value
            assert expected==actual
        objects[actual['id']]=actual
    return list(objects.values())


def check_syntax(wire, original, prefix):
    """Check the exact ordered syntax slots under the turn's ID namespace."""
    w, t, slots = parse(original)
    assert parse(wire) == (prefix+w, t, [(k,'$'+prefix+v[1:] if v.startswith('$') else v)
                                         for k,v in slots]), (wire, original)


def check_visible(row, question, history):
    vis = row['visible']
    inp, markers = byid(vis['input']), byid(vis['markers'])
    i, q = row['index'], row['open']
    assert q['status'] is None and q['prompt'] == question['prompt']
    readings = [r for r in wires(vis['markers'],'profile.open-reading') if refs(r,'question') == [q['id']]]
    assert len(readings) == len(question['syntax'].split(' || '))
    assert field(markers[q['id']], 'prompt') == q['prompt']
    for n, text in enumerate(question['syntax'].split(' || ')):
        prefix = f"{q['id']}.{n}.u{q['turn']}."
        channel = markers[only(refs(readings[n],'utterance'))]
        assert field(channel,'speaker') == 'assistant'
        for key, raw in zip(refs(channel,'member'), text.splitlines(), strict=True):
            check_syntax(markers[key], raw, prefix)
    current = []
    for n, text in enumerate(row['syntax'].split(' || ')):
        for raw in text.splitlines():
            key = f'u{n}.' + parse(raw)[0]
            current.append(key)
            check_syntax(inp[key], raw, f'u{n}.')
            live = markers[f'source.{i}.{key}']
            assert refs(live,'syntax') == [key] and field(live,'wire') == key
            assert int(field(live,'turn')) == i and parse(live)[1] == 'profile.live-source'
    assert refs(inp['user'],'member') == current
    if history:
        assert all(w in vis['markers'] for group in history[:i-1] for w in group)
        block = byid(history[i-1])
        for key in ['user', *current]:
            check_syntax(block[f'past.{i}.{key}'], inp[key], f'past.{i}.')
    return inp, markers


def check_program(row, request, rating, frozen, previous, history, final):
    """Verify open/close linkage, retained score, proof and edit outputs."""
    i, q = row['index'], row['open']
    context = row['visible']
    markers = byid(context['markers'])
    assert set(previous).issubset(context['markers'])
    position = row['start']
    assert position == 1 + sum(map(len,context.values()))
    published = []
    for step in row['steps']:
        assert position == step['at'] == step['target'][0]+1
        _, op, arguments = parse(step['outputs'][0])
        assert op == step['call']['type'] and dict(arguments) == {
            k:'$'+v for k,v in step['call']['args'].items()}
        published.extend(step['outputs'])
        position += 1 + len(step['outputs'])
    assert position == row['stop'][0]+1 and row['stop'][1] == 0
    calls = [s['call'] for s in row['steps']]
    kind = request['kind']
    answering = kind in ('answer','both')
    edits = row['edits']
    assert (kind in ('draw','both')) == bool(edits)
    assert len(edits) == len(wires(published,'draw.result'))
    assert all(field(w,'status')=='changed' for w in wires(published,'draw.result'))
    assert all('tool.profile-' not in c['type'] for c in calls) == (not answering)
    answers = wires(published,'profile.answer')
    asks = wires(published,'profile.question')
    assert len(answers) == len(asks) == int(answering)
    pending = q['id']
    if answering:
        answer = only(answers)
        assert refs(answer,'question') == [q['id']] and int(field(answer,'turn')) == i
        assert calls[0]['type']=='tool.profile-close' and calls[-1]['type']=='tool.profile-ask'
        pending = parse(only(asks))[0]
        assert row['response'].endswith(field(only(asks),'prompt'))
        if history:
            exchange = only(wires(history[i-1],'profile.exchange'))
            assert refs(exchange,'answer') == [parse(answer)[0]]
            assert refs(exchange,'reply') == [f'past.{i}.user']
    elif history:
        assert not wires(history[i-1],'profile.exchange')
    if kind == 'knowledge':
        result = only(wires(published,'knowledge.answer'))
        facts = byid(wires(published,'knowledge.fact'))
        assert field(result,'text') == row['response']
        assert refs(result,'proof') and all(k in facts for k in refs(result,'proof'))
    changed = answers + asks + wires(published,'profile.observation')
    if final:
        assert all(w in final for w in changed)
    previous.extend(changed)
    scores = []
    for step in row['steps']:
        args = step['call']['args']
        if 'axis' not in args:
            continue
        line = only(wires(step['outputs'],'profile.observation'))
        axis, score = args['axis'][5:], int(args['score'].split('.')[1])
        assert refs(line,'axis') == [args['axis']] and refs(line,'score') == [args['score']]
        assert refs(line,'answer') == [parse(only(answers))[0]] and int(field(line,'turn')) == i
        assert axis in request['request']['intended'] and (score-3)*(frozen[axis]-3)>0
        _, _, token, direct = only([s for s in rating['scores'] if s[:2] == [axis,score]])
        assert direct == ('source' in args)
        if direct:
            source = args['source']
            assert refs(line,'source') == [source]
            key = only(refs(markers[source],'syntax'))
            proof = byid(context['input'])[key]
            assert token.lower() in [v.lower() for k,v in parse(proof)[2]]
            stored = f'@{source} profile.source turn={i} wire="{key}"'
            if final:
                assert stored in final
            previous.append(stored)
        else:
            assert not refs(line,'source')
        scores.append(dict(axis=axis, score=score, stated=direct))
    return pending, scores


def describe(rows):
    if not rows:
        return dict(replies=0)
    answers = [r for r in rows if r['kind'] in ('answer','both')]
    observations = [s for r in answers for s in r['scores']]
    dismissed = [d for r in answers for d in r['rejected']]
    edits = [e for r in rows for e in r['edits']]
    calls = sum(r['calls'] for r in rows)
    return dict(replies=len(rows), kinds=counts(r['kind'] for r in rows),
                calls=calls, decisionsIncludingStop=calls+len(rows),
                startPositions=summary(r['start'] for r in rows), stopPositions=summary(r['stop'] for r in rows),
                stopExceeds={str(n):sum(r['stop']>n for r in rows) for n in (256,512,1024,2048,4096)},
                drawingEdits=counts(e['op'] for e in edits), answered=len(answers),
                intendedAxes=sum(r['intendedCount'] for r in answers),
                optionalAxes=sum(r['intendedCount']-1 for r in answers),
                noObservation=sum(not r['scores'] for r in answers),
                observationsPerAnswer=counts(len(r['scores']) for r in answers),
                meanObservations=round(len(observations)/len(answers),5) if answers else None,
                stated=sum(s['stated'] for s in observations), inferred=sum(not s['stated'] for s in observations),
                retained=len(observations), proposals=len(observations)+len(dismissed),
                loggedRejections=counts(d['reason'] for d in dismissed),
                auditedRejections=counts(d['auditReason'] for d in dismissed),
                missingPrimary=sum(r['missingPrimary'] for r in answers),
                missingSecondary=sum(r['missingSecondary'] for r in answers),
                deferred=sum(not r['answering'] for r in rows),
                answeredAfterDetour=sum(r['resumed'] for r in answers))


def transcript(record):
    pack = record['pack']
    name = record['id']
    out = ['# A complete mixed interview', '',
           f"Source [{name}](../../batches/live-v1/{name}.json.gz), visitor `{record['visitor']}`. "
           'The dialogue below quotes the archived messages, including the short VM acknowledgments. '
           'The call and effect lines quote the archive. The visitor and assistant did not see these annotations as chat messages.',
           '', '**Opening question**', '', pack['turns'][0]['open']['prompt'], '']
    for t in pack['turns']:
        out += [f"## Turn {t['index']}", '', '**Visitor**', '', t['say'], '', '**VM response**', '']
        out += ['```text',t['response'],'```']
        out += ['', '**Recorded calls and effects**', '', '```text']
        for step in t['steps']:
            out.append(step['outputs'][0])
            for w in step['outputs']:
                if parse(w)[1] in ('profile.answer','profile.observation','draw.view','knowledge.answer'):
                    out.append(w)
                    if parse(w)[1]=='profile.observation' and refs(w,'source'):
                        source = byid(t['visible']['markers'])[only(refs(w,'source'))]
                        out.extend([source, byid(t['visible']['input'])[only(refs(source,'syntax'))]])
        out += ['```','']
    return '\n'.join(out)


def audit(records, jobs, schedule, attempts, requests, ratings, authors, source, questions, knowledge):
    accepted, all_rows, failures, details, mismatches = [], [], [], [], []
    observed_requests = set()
    observed_ratings = set()
    for record, plan, attempt in zip(records, schedule, attempts, strict=True):
        key, visitor = record['id'], record['visitor']
        assert key == plan['id'] == attempt['id']
        assert visitor == plan['visitor'] == attempt['visitor']
        assert source[visitor]['split'] == record['split'] == 'train' and source[visitor]['accepted']
        assert record['completed'] == attempt['completed']
        assert digest(gzip.decompress(read(BATCH / (key+'.json.gz')))) == hashed(record) == attempt['hash']
        stages = plan['agenda'].split()
        assert record['planned'] == len(stages) == attempt['planned']
        pack = record.get('pack',{})
        if pack:
            assert pack['seed'] == source[visitor]['bank'] and pack['visitor'] == visitor
        archive = pack.get('turns', [])
        succeeded = attempt['acceptedTurns']
        final = pack.get('final',{})
        history = final.get('history')
        personal = final.get('profile','').splitlines()
        if record['completed']:
            assert pack['accepted'] and len(archive)==len(stages)==succeeded==len(history)
        else:
            assert attempt['rejection'] == record['rejection'] and succeeded+1==attempt['rejection']['index']
        chat, steps, previous = [], [], []
        pending, deferred, scene = None, False, []
        frozen = source[visitor]['reference']
        size = succeeded + int(not record['completed'])
        for i,kind in enumerate(stages[:size],1):
            req = requests[key,i]
            observed_requests.add((key,i))
            assert kind == req['kind']
            ctx = json.loads(req['request']['text'].split('\n')[0])
            assert ctx['history'] == chat and ctx['person'] == source[visitor]['brief']
            assert ctx['project']==plan['project'] and ctx['openQuestion']==req['question']['prompt']
            if pending is not None:
                assert pending == req['question']['id']
            writer = authors[key,i]
            payload = dict(model=jobs['model'], system=req['request']['system']+' '+jobs['style']+writer['context'],
                           messages=[dict(role='user',content=req['request']['text'])],
                           max_tokens=writer['maxTokens'], stream=False)
            assert hashed(payload) == writer['request'] and jobs['model'] == writer['model']
            rating = ratings.get(req.get('input'))
            if rating:
                assert rating['model'] == SOL
                observed_ratings.add(req['input'])
            if i>succeeded:
                assert req['failure'] == record['rejection']
                failures.append(dict(id=key,visitor=visitor,kind=kind, index=i,readerError=req.get('readerError'),
                                     reason=record['rejection']['reason'],writerStop=writer.get('stop'),
                                     discardedTurns=succeeded,unattempted=len(stages)-i))
                break
            t, script = archive[i-1],record['script']['turns'][i-1]
            assert t['index']==i and t['open']==req['question']
            assert t['before']==(chat[-1]['after'] if chat else hashed(pack['initial']))
            assert t['after']==req['after']
            assert ctx['board']==board(t['visible']['state'])==scene
            scene=check_edits(t,scene)
            assert writer['stop']=='end_turn'
            part = json.loads(writer['raw'])
            assert digest(t['say']) == req['input']
            assert all(t[k]==part[k]==script[k] for k in ('say','edits'))
            assert t['syntax']==script['syntax']
            answering = kind in ('answer','both')
            assert answering == bool(rating)
            if kind=='knowledge':
                ref = knowledge[plan['knowledge']]['reference']
                assert ref==script['reference'] and t['response']==ref['expected']
            check_visible(t, questions[t['open']['axis']], history)
            pending,scores=check_program(t,req,rating,frozen,previous,history,personal)
            intended=req['request']['intended']
            assert bool(intended)==answering
            if answering:
                assert intended[0]==t['open']['axis']
            audit_rejections=[]
            for event in req.get('rejected',[]):
                missing = event['id'] in intended and event['id'] not in frozen and event['reason']=='disagree'
                audit_rejections.append({**event,'auditReason':'missingAssignedReference' if missing else event['reason']})
            if rating:
                proposed=Counter((s[0],s[1]) for s in rating['scores'])
                assert proposed == Counter((e['id'],e['score']) for e in audit_rejections) + Counter(
                    (s['axis'],s['score']) for s in scores)
            for n,axis in enumerate(intended):
                if axis in frozen:
                    continue
                mismatches.append(dict(id=key,index=i,role='primary' if n==0 else 'secondary',axis=axis,
                    archivedReason=[r['reason'] for r in audit_rejections if r['id']==axis]))
            steps.append(dict(id=key,turn=i,kind=kind,say=t['say'],edits=t['edits'],scores=scores,
                              rejected=audit_rejections,start=t['start'],stop=t['stop'][0]+1,
                              calls=len(t['steps']),answering=answering,resumed=answering and deferred,
                              intendedCount=len(intended),
                              missingPrimary=int(bool(intended) and intended[0] not in frozen),
                              missingSecondary=sum(k not in frozen for k in intended[1:])))
            deferred=not answering
            chat.append(dict(question=t['open']['prompt'],visitor=t['say'],assistant=t['response'],after=t['after']))
        if final:
            assert t['after']==hashed(final)
            # Undo and reset checkpoints carry separate historical board views.
            active=[w for w in final['editor'].splitlines() if not w.startswith('@save')]
            assert board(active)==scene
            closed={only(refs(w,'question')) for w in wires(personal,'profile.answer')}
            open_ids=set(byid(wires(personal,'profile.question')))-closed
            assert open_ids=={pending}
        if record['completed']:
            accepted.extend(steps)
        all_rows.extend(steps)
        detours=[]
        for i,t in enumerate(archive[:succeeded]):
            if stages[i] in ('knowledge','draw'):
                closed=next((j+1 for j in range(i+1,succeeded) if stages[j] in ('answer','both')),None)
                detours.append(dict(index=i+1,kind=stages[i],question=t['open']['id'],closedAt=closed))
        details.append(dict(id=key,visitor=visitor,completed=record['completed'],planned=len(stages),
                            committed=succeeded,stops=[s['stop'] for s in steps],detours=detours,
                            lastPending=pending,sourceReferenceCount=len(frozen),statistics=describe(steps)))
    assert observed_requests == set(requests) and observed_ratings == set(ratings)
    return accepted, all_rows, details, failures, mismatches


def report():
    jobs = json.loads(read(BATCH/'jobs.json'))
    schedule = lines(SIM/'authors/live-pilot.jsonl')
    knowledge = index(lines(SIM/'authors/knowledge-pilot.jsonl'),'id')
    assert hashed(schedule)==jobs['agenda']
    assert len({s['visitor'] for s in schedule})==len(schedule)
    source_ids={s['visitor'] for s in schedule}
    source = index([v for v in lines(HOME/'adaptive/job-136da51bf6c5.sessions.jsonl') if v['id'] in source_ids],'id')
    assert source.keys()==source_ids
    attempts=lines(BATCH/'attempts.jsonl')
    manifest=json.loads(read(BATCH/'manifest.json'))
    stream=gzip.decompress(read(BATCH/'records.jsonl.gz'))
    assert digest(stream)==manifest['sha256'] and attempts==manifest['reports']
    assert manifest['policyDecisions'] is False and manifest['split']=='train'
    records=[json.loads(line) for line in stream.splitlines()]
    raw_requests=lines(BATCH/'requests.jsonl')
    raw_authors=lines(BATCH/(jobs['author']+'.author.jsonl'))
    requests={(q['id'],q['index']):q for q in raw_requests}
    assert len(requests)==len(raw_requests)==len(raw_authors)
    authors=dict(zip(requests,raw_authors,strict=True))
    ratings=index(lines(BATCH/(jobs['rater']+'.jsonl')),'input')
    rater=json.loads(read(BATCH/(jobs['rater']+'.json')))
    assert rater['options']['model']==SOL
    qbank=json.loads(read(DATA/'worlds/profiling/editor/interview/questions-rvss.json'))
    assert qbank['reader']==jobs['reader']
    questions=index(qbank['readings'],'id')
    kept, all_steps, details, failures, missing=audit(records, jobs, schedule, attempts, requests, ratings, authors,
                                                     source, questions, knowledge)
    dev, dev_plan, dev_text=base['development']()
    assert source_ids.isdisjoint(dev_plan)
    editorial=index(lines(SIM/'audits/profile-v1/situations.jsonl'),'id')
    groups=counts(editorial[k]['group'] for k in source_ids)
    stats=describe(kept)
    assert sum(1 for row in details if row['completed'])==sum(r['completed'] for r in records)
    directions={k:dict(low=0,neutral=0,high=0) for k in questions}
    for row in kept:
        for s in row['scores']:
            directions[s['axis']]['low' if s['score']<3 else 'high']+=1
    later=describe([r for r in kept if r['turn']>1])
    result=dict(cohort='live-v1', collector=COLLECTOR, writer=jobs['model'], writerJob=jobs['author'],
        labeler=SOL, labelerJob=jobs['rater'], reader=jobs['reader'], split='train',
        collection=dict(planned=jobs['total'],attempts=len(requests),unattempted=jobs['total']-len(requests),
            writerStops=counts(a['stop'] for a in raw_authors),
            readerErrors=counts(q['readerError'] for q in raw_requests if q.get('readerError')),
            ratings=len(ratings),committed=len(all_steps),archivedForCompleteHistories=len(kept),
            discardedPrefixTurns=len(all_steps)-len(kept),completedSessions=sum(r['completed'] for r in records),
            sessionLengths=counts(a['acceptedTurns'] for a in attempts), failures=failures),
        sessions=details, completeSessions=stats,
        perKind={kind:describe([r for r in kept if r['kind']==kind]) for kind in sorted(stats['kinds'])},
        perPositionBucket={f'{lo+1}-{hi}':describe([r for r in kept if lo<r['stop']<=hi])
                           for lo,hi in ((0,256),(256,512),(512,1024),(1024,2048),(2048,4096))},
        byTurn={n:describe([r for r in kept if r['turn']==n]) for n in sorted({r['turn'] for r in kept})},
        afterFirst={k:dict(count=later[k],total=stats[k]) for k in ('replies','calls','decisionsIncludingStop','retained')},
        bySituation={k:dict(visitors=v,share=round(v/len(records),5)) for k,v in groups.items()},
        profileDirections=directions, axesWithoutScores=[k for k,v in directions.items() if not sum(v.values())],
        noObservation=[dict(id=r['id'],turn=r['turn']) for r in kept if r['answering'] and not r['scores']],
        attemptedMissingReferences=missing,
        continuity=dict(committedWriterRequestsMatched=len(all_steps),verifiedCurrentQuestions=len(all_steps),
                        checkedCurrentProofs=sum(s['stated'] for r in all_steps for s in r['scores']),
                        inferredWithoutSource=sum(not s['stated'] for r in all_steps for s in r['scores']),
                        deferred=sum(len(s['detours']) for s in details),
                        closedAfterDetour=sum(t['closedAt'] is not None for s in details for t in s['detours'])),
        overlap=base['overlap']([r['say'] for r in kept],dev_text), sharedVisitorIDs=0,
        developmentReaders=dev['readerAttempts'], developmentFailures=dev['readerFailures'],
        sourceHashes=dict(sorted(base['FILES'].items())))
    return result,transcript(next(r for r in records if r['completed']))


if __name__=='__main__':
    assert sys.argv[1:] in ([],['--check'])
    data, example=report()
    for name,body in [('report.json',json.dumps(data,ensure_ascii=False,indent=2)+'\n'),('example.md',example)]:
        path=OUT/name
        if sys.argv[1:]:
            assert path.read_text(encoding='utf-8')==body
        else:
            OUT.mkdir(parents=True,exist_ok=True)
            path.write_text(body,encoding='utf-8')
        print(path, digest(body))
    print(data['collection'], data['completeSessions'], data['continuity'])
