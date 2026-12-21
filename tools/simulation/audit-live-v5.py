#!/usr/bin/env python3
"""Audit visitor-initiated interviews from saved writer, annotation and executor logs."""
from collections import Counter, deque
from pathlib import Path
import gzip
import json
import runpy
import subprocess
import sys

# Load the existing checks in a private instance. No previous audit is written.
HERE = Path(__file__).resolve().parent
v4 = runpy.run_path(str(HERE / 'audit-live-v4.py'))
a = v4['audit']
c = a.c
SIM, HOME, DATA = a.SIM, a.HOME, a.DATA
BATCH = a.BATCH = SIM / 'batches/live-v5'
OUT = SIM / 'audits/live-v5'
JOB = 'gpu-ed0c4e480ba0'
read, lines, digest, hashed, index = c.read, c.lines, c.digest, c.hashed, c.index
wires, byid, field, refs, parse, only, counts = c.wires, c.byid, c.field, c.refs, c.parse, c.only, c.counts


def stories():
    """Check the six authored training plans and recover each source's ordered bank."""
    plans = lines(SIM / 'authors/characters-pilot.jsonl')
    prior = lines(SIM / 'authors/brief-pilot.jsonl')
    source = index([v for v in lines(HOME / 'adaptive/job-136da51bf6c5.sessions.jsonl')
                    if v['id'] in {s['source'] for s in plans}], 'id')
    axes = {d['id'] for g in json.loads(read(DATA / 'worlds/profiling/discovery/axes.json')) for d in g['axes']}
    assert len(axes) == 54 and len(source) == len(plans) == len(prior) == 6
    assert len({r['id'] for r in plans}) == len({r['brief'] for r in plans}) == 6
    people, agenda = [], []
    for p, s in zip(plans, prior, strict=True):
        original = source[p['source']]
        assert p['source'] == s['visitor'] and p['id'] != p['source']
        assert p['split'] == original['split'] == 'train' and original['accepted']
        assert set(original['bank']) == axes and len(original['bank']) == 54
        assert p['brief'] and 22 <= len(p['reference']) <= 30
        assert set(p['reference']) <= axes and set(p['reference'].values()) <= {1, 2, 4, 5}
        people.append(dict(**p, bank=original['bank']))
        agenda.append({**s, 'id':'open-'+p['id'], 'visitor':p['id'], 'agenda':'open '+s['agenda'], 'prior':s})
    directions = {k:dict(low=sum(v['reference'].get(k,3) < 3 for v in plans),
                         high=sum(v['reference'].get(k,3) > 3 for v in plans)) for k in sorted(axes)}
    return people, agenda, directions


def reproduce(people, agenda, facts, trials):
    """Rebuild the exact requests and provisional decisions, with no model access."""
    js = """
        import {readFileSync} from 'node:fs'
        import {storyRequest,openingProposal,stories} from './tools/simulation/story.mjs'
        import {briefStyle,briefProposal} from './tools/simulation/brief.mjs'
        import {requestFor,digest} from './tools/interview/sol.mjs'
        const {people,agenda,facts,trials}=JSON.parse(readFileSync(0,'utf8'))
        const prior=agenda.map(s=>s.prior)
        const sources=people.map(v=>({id:v.source,bank:v.bank,split:v.split}))
        const plans=stories(people.map(({bank,...p})=>p),prior,sources)
        const results=trials.map(({j,n,board,history,current,observations,part,rating})=>{
          const {person,agenda:s}=plans[j],kind=s.agenda.split(' ')[n-1]
          const req=storyRequest(s,person,current,board,history,kind,facts[s.knowledge].reference,n-1,observations)
          if(!rating)return {req}
          const {system,signs}=requestFor(part.say,rating.example)
          const state={interviewView:{questions:current?[current]:[],observations}}
          const proposal=kind==='open'?openingProposal(part,person,rating.scores):
            briefProposal(state,n,part,person.reference,rating.scores)
          return {req,proposal,systemHash:digest(system),positiveFirst:Object.keys(signs).filter(k=>signs[k]===1)}
        })
        console.log(JSON.stringify({plans,results,briefStyle}))
    """
    args = json.dumps(dict(people=people, agenda=agenda, facts=facts, trials=[t for t,_ in trials]))
    result = subprocess.run(['node', '--input-type=module', '-e', js], cwd=a.ROOT, input=args,
                            capture_output=True, text=True, check=True)
    output = json.loads(result.stdout)
    assert output['plans'] == [dict(person=p, agenda=s) for p,s in zip(people,agenda,strict=True)]
    for result, (attempt, expected) in zip(output['results'], trials, strict=True):
        assert result == expected, (attempt['j'], attempt['n'])
    return output['briefStyle']


def opening(row, part, rating, reference, history, final, active, previous):
    """The first message can add evidence and ask, with no earlier exchange to close."""
    assert row['index'] == 1 and row['open'] is None and part['behaviour'] == 'open'
    assert not previous and not active and not row['edits'] and part['retract'] is None
    visible = row['visible']
    inp, markers = byid(visible['input']), byid(visible['markers'])
    for kind in ('profile.open-reading','profile.question','profile.answer','profile.observation',
                 'profile.retraction','profile.exchange','profile.source'):
        assert not wires(visible['markers'], kind)
    assert not a.board(visible['state'])
    current = []
    for j, text in enumerate(row['syntax'].split(' || ')):
        prefix = f'u{j}.'
        for raw in text.splitlines():
            key = prefix+parse(raw)[0]
            current.append(key)
            c.check_syntax(inp[key], raw, prefix)
            live = markers['source.1.'+key]
            assert refs(live,'syntax') == [key] and field(live,'wire') == key and field(live,'turn') == '1'
            assert parse(live)[1] == 'profile.live-source'
    assert refs(inp['user'],'member') == current
    if history:
        assert not wires(history[0],'profile.exchange')
        block = byid(history[0])
        for key in ['user', *current]:
            c.check_syntax(block['past.1.'+key], inp[key], 'past.1.')
    calls = [step['call'] for step in row['steps']]
    assert calls == part['proposal'] and calls[-1] == dict(type='tool.profile-ask', args=dict(action='action.continue'))
    assert all(s['type'] in ('tool.profile-infer','tool.profile-observe') for s in calls[:-1])
    position = row['start']
    assert position == 1 + sum(len(v) for v in visible.values())
    scores = []
    for step in row['steps']:
        assert position == step['at'] == step['target'][0]+1
        op, args = step['call']['type'], step['call']['args']
        lines_ = step['outputs']
        assert not wires(lines_,'profile.answer') and not wires(lines_,'profile.retraction')
        _, typ, values = parse(lines_[0])
        assert typ == op and dict(values) == {k:'$'+v for k,v in args.items()}
        position += 1+len(lines_)
        if op == 'tool.profile-ask':
            q = only(wires(lines_,'profile.question'))
            assert not wires(lines_,'profile.observation')
            assert field(q,'turn') == '1' and field(q,'prompt') == row['response']
            assert all(refs(w,'question') == [parse(q)[0]] for w in wires(lines_,'profile.open-reading'))
            previous.append(q)
            continue
        assert not wires(lines_,'profile.question')
        result = only(wires(lines_,'profile.observation'))
        assert not refs(result,'answer') and field(result,'turn') == '1'
        assert refs(result,'axis') == [args['axis']] and refs(result,'score') == [args['score']]
        axis, score = args['axis'][5:], int(args['score'].split('.')[1])
        _, _, token, direct = only([s for s in rating['scores'] if s[:2] == [axis,score]])
        assert (score-3)*(reference[axis]-3) > 0 and direct == (op == 'tool.profile-observe')
        assert field(result,'basis') == ('stated' if direct else 'inferred')
        if direct:
            src = args['source']
            assert refs(result,'source') == [src]
            key = only(refs(markers[src],'syntax'))
            assert src == 'source.1.'+key and key in current
            assert token.lower() in [v.lower() for _, v in parse(inp[key])[2]]
            previous.append(f'@{src} profile.source turn=1 wire="{key}"')
        else:
            assert not refs(result,'source')
        previous.append(result)
        oid = parse(result)[0]
        assert oid not in active
        active[oid] = dict(id=oid, turn=1, axis=axis, score=score, stated=direct)
        scores.append(active[oid])
    assert position == row['stop'][0]+1 and row['stop'][1] == 0
    if final:
        assert all(w in final for w in previous)
    return parse(q)[0], scores, None, 'continue', None


def session(j, rec, attempt, job, person, plan, facts, questions, logs, trials):
    key, visitor = plan['id'], person['id']
    assert key == rec['id'] == attempt['id'] == rec['script']['id']
    assert visitor == rec['visitor'] == attempt['visitor']
    assert rec['script']['emptyProfile'] and rec['split'] == 'train'
    assert digest(gzip.decompress(read(BATCH / (key+'.json.gz')))) == hashed(rec) == attempt['hash']
    steps = plan['agenda'].split()
    complete = rec['completed']
    committed = attempt['acceptedTurns']
    assert attempt['completed'] == complete and rec['planned'] == attempt['planned'] == len(steps)
    pack, script = rec.get('pack',{}), rec['script']['turns']
    archive, final = pack.get('turns',[]), pack.get('final',{})
    history, personal = final.get('history'), final.get('profile','').splitlines()
    if pack:
        assert pack['seed'] == person['bank'] and pack['visitor'] == visitor
        assert not pack['initial']['history']
        for typ in ('profile.question','profile.answer','profile.observation','profile.retraction'):
            assert not wires(pack['initial']['profile'].splitlines(),typ)
    if complete:
        assert pack['accepted'] and committed == len(steps) == len(archive) == len(script) == len(history)
    else:
        assert attempt['rejection'] == rec['rejection'] and committed+1 == rec['rejection']['index']
    rows, chat, previous, scene = [], [], [], []
    active, pending, failure = {}, None, None
    held, interruptions = [], []
    for n, kind in enumerate(steps[:committed+int(not complete)],1):
        req = logs['requests'].popleft()
        assert (req['id'],req['index'],req['kind']) == (key,n,kind)
        current, writing = req.get('question'), req.get('request')
        if n == 1:
            assert kind == 'open' and 'question' not in req
        else:
            assert kind != 'open' and current['id'] == pending and current['status'] is None
            assert current['prompt'] == questions[current['axis']]['prompt']
        writer, raw, rating = {}, None, None
        part = script[n-1] if n <= len(script) else None
        if writing:
            writer = logs['authors'].popleft()
            ctx = json.loads(writing['text'].splitlines()[0])
            assert ctx['person'] == person['brief'] and ctx['project'] == plan['project']
            assert len(ctx['privateBackground']) == len(person['reference'])
            assert not writer['context'] and writing['intended'] == []
            if n == 1:
                assert set(ctx) == {'person','project','privateBackground'} and not chat and not scene
            else:
                assert ctx['history'] == chat and ctx['openQuestion'] == current['prompt'] and ctx['board'] == scene
            payload = dict(model=job['model'], system=writing['system']+' '+job['style'],
                           messages=[dict(role='user',content=writing['text'])],
                           max_tokens=writer['maxTokens'],stream=False)
            assert hashed(payload) == writer['request']
            if 'input' in req:
                raw = writer['decoded']
                assert digest(raw['say']) == req['input']
                assert writer['stop'] == 'end_turn' and writer['model'] == job['model']
            expected = dict(req=writing)
            if part and kind in ('open','answer','both'):
                rating = logs['ratings'].popleft()
                if n == 1:
                    assert rating['input'] == req['input'] and 'question' not in rating
                    a.v2['check_rating'](rating)
                else:
                    a.check_rating(rating, req, raw['say'])
                expected.update(proposal=dict(calls=part['proposal'],rejected=req['rejected']),
                                systemHash=rating['systemHash'],positiveFirst=rating['positiveFirst'])
            elif logs['ratings'] and logs['ratings'][0].get('error') and logs['ratings'][0]['input'] == req.get('input'):
                rating = logs['ratings'].popleft()
                assert req.get('failure')
            trial = dict(j=j,n=n,board=scene,history=chat.copy(),current=current,
                         observations=list(active.values()),part=part,rating=rating if part else None)
            trials.append((trial,expected))
        if n > committed:
            assert req['failure'] == rec['rejection'] and 'after' not in req
            failure = dict(id=key,visitor=visitor,turn=n,kind=kind,reason=req['failure']['reason'],
                           stage=('writerRequest' if not writing else 'author' if writer.get('error') else
                                  'reader' if req.get('readerError') else 'annotation' if rating and rating.get('error')
                                  else 'executor' if part else 'visitorOutput'),
                           input=req.get('input'),readerError=req.get('readerError'),authorStop=writer.get('stop'),
                           pendingQuestion=current,raw=writer.get('raw'),committedPrefix=committed,
                           unattempted=len(steps)-n,unattemptedKinds=counts(steps[n:]))
            if part:
                failed = archive[n-1]
                failure.update(uncommittedRating=rating and rating.get('scores'), uncommittedCalls=part.get('proposal'),
                               edits=part['edits'],reference=part.get('reference'),
                               failedCalls=[s['call'] for s in failed['steps'] if 'outputs' not in s])
                if 'visible' in failed:
                    inp = byid(failed['visible']['input'])
                    failure['absentInputLiterals'] = [v for call in failure['failedCalls'] for v in call['args'].values()
                                                      if v.startswith('literal.') and v not in inp]
            break
        row = archive[n-1]
        assert row['index'] == n and row['open'] == current
        assert row['before'] == (chat[-1]['after'] if chat else hashed(pack['initial']))
        assert row['after'] == req['after'] and row['syntax'] == part['syntax']
        assert all(row[k] == part[k] == raw[k] for k in ('say','edits'))
        assert raw['behaviour'] == part['behaviour'] == writing['behaviour']
        assert raw.get('retract') == part['retract']
        assert (kind in ('both','draw')) == bool(row['edits'])
        assert (kind in ('open','both','answer')) == bool(rating)
        if kind == 'knowledge':
            ref = facts[plan['knowledge']]['reference']
            assert part['reference'] == ref and row['response'] == ref['expected']
        assert a.board(row['visible']['state']) == scene
        selection = writing.get('selection')
        scene = a.check_scene(row,scene,selection)
        if n == 1:
            pending, scores, status, action, correction = opening(row,part,rating,person['reference'],history,
                                                                  personal,active,previous)
        else:
            c.check_visible(row,questions[current['axis']],history)
            pending, scores, status, action, correction = a.vm_turn(row,req,part,rating,previous,history,
                                                                     personal,active,person['reference'])
        if rating:
            proposed = Counter((k,v) for k,v,_,_ in rating['scores'])
            kept = Counter((s['axis'],s['score']) for s in scores)
            rejected = Counter((r['id'],r['score']) for r in req['rejected'])
            assert proposed == kept + rejected
        if action == 'resume':
            assert held and status == 'answered'
        resumed = bool(status and held)
        if status:
            for d in held:
                assert d['question'] == current['id']
                d.update(closedAt=n,outcome=status)
            held.clear()
        elif kind != 'open':
            assert kind in ('draw','knowledge') and pending == current['id']
            detour = dict(index=n,kind=kind,question=pending,closedAt=None,outcome=None)
            held.append(detour)
            interruptions.append(detour)
        rows.append(dict(id=key,turn=n,kind=kind,say=row['say'],words=len(row['say'].split()),
                         behaviour=part['behaviour'],status=status,action=action,resumed=resumed,correction=correction,
                         unavailable=writing.get('correctionUnavailable'),selection=selection,edits=row['edits'],
                         task=writing.get('task'),scores=scores,rejected=req.get('rejected',[]),
                         proposals=len(rating['scores']) if rating else 0,short=n-1 in plan['short'],
                         story=n-1 in plan['story'],calls=len(row['steps']),start=row['start'],
                         stop=row['stop'][0]+1,complete=complete))
        chat.append(dict(question=current and current['prompt'],visitor=row['say'],assistant=row['response'],after=row['after']))
    if final:
        assert chat[-1]['after'] == hashed(final)
        assert a.board([w for w in final['editor'].splitlines() if not w.startswith('@save')]) == scene
        closed = {only(refs(w,'question')) for w in wires(personal,'profile.answer')}
        assert set(byid(wires(personal,'profile.question'))) - closed == {pending}
        revoked = {only(refs(w,'observation')) for w in wires(personal,'profile.retraction')}
        assert set(byid(wires(personal,'profile.observation'))) - revoked == set(active)
    detail = dict(id=key,visitor=visitor,source=person['source'],profileAxes=len(person['reference']),
                  completed=complete,planned=len(steps),committed=committed,active=list(active.values()),
                  activeAxes=len({s['axis'] for s in active.values()}),detours=interruptions,lastPending=pending,
                  stops=[r['stop'] for r in rows],wordCounts=[r['words'] for r in rows],
                  statistics=a.describe(rows),opening=a.profile_stats(rows[:1]))
    return rows,detail,failure


def summary(rows, sessions, bank):
    result = a.details(rows,sessions,bank)
    openings = [r for r in rows if r['kind'] == 'open']
    personal = [r for r in rows if r['status'] or r['kind'] == 'open']
    result['continuity']['verifiedQuestions'] = len(rows)-len(openings)
    result['openings'] = a.profile_stats(openings)
    result['unscoredOpenings'] = [r['id'] for r in openings if not r['scores']]
    result['includingOpenings'] = a.profile_stats(personal)
    result['includingOpeningsExceptDeclines'] = a.profile_stats([r for r in personal if r['status'] != 'declined'])
    result['actionsIncludingFirstAsk'] = counts(r['action'] for r in personal)
    result['activeAxesByVisitor'] = {s['visitor']:s['activeAxes'] for s in sessions}
    result['activeOpeningObservations'] = sum(o['turn'] == 1 for s in sessions for o in s['active'])
    assert result['activeObservations'] == result['includingOpenings']['retained']-len(result['withdrawals'])
    return result


def report():
    for source in ('audit-profile.py','audit-live.py','audit-live-v2.py','audit-live-v3.py','audit-live-v4.py'):
        read(HERE / source)
    job = json.loads(read(BATCH / 'jobs.json'))
    assert job['design'] == 'story' and job['raterContext'] == 'reply-and-question-if-open'
    assert job['reference'] == 'partial-character' and job['script'] == job['files']['live.mjs']
    people, agenda, directions = stories()
    assert job['profiles'] == hashed([v['reference'] for v in people])
    assert job['agenda'] == hashed(agenda) and job['total'] == sum(len(s['agenda'].split()) for s in agenda)
    facts = index(lines(SIM / 'authors/knowledge-pilot.jsonl'),'id')
    attempts = lines(BATCH / 'attempts.jsonl')
    manifest = json.loads(read(BATCH / 'manifest.json'))
    raw = gzip.decompress(read(BATCH / 'records.jsonl.gz'))
    assert digest(raw) == manifest['sha256'] and manifest['reports'] == attempts
    assert manifest['version'] == 2 and manifest['source'] == 'live'
    assert manifest['policyDecisions'] is False and manifest['split'] == 'train'
    records = [json.loads(line) for line in raw.splitlines()]
    requests = lines(BATCH / 'requests.jsonl')
    authors = lines(BATCH / (job['author']+'.author.jsonl'))
    transport = v4['decode_authors'](job,authors)
    ratings = lines(BATCH / (job['rater']+'.jsonl'))
    logs = dict(requests=deque(requests),authors=deque(authors),ratings=deque(ratings))
    rater = json.loads(read(BATCH / (job['rater']+'.json')))
    calibration = json.loads(read(HOME / 'sol-calibration' / (rater['calibration']+'.json')))
    assert rater['options']['model'] == c.SOL and calibration['options'] == rater['options']
    read(HOME / 'calibration' / (calibration['promptSource']+'.json'))
    bank = json.loads(read(DATA / 'worlds/profiling/editor/interview/questions-rvss.json'))
    assert bank['reader'] == job['reader']
    questions = index(bank['readings'],'id')
    trials, failures, sessions, rows = [], [], [], []
    for j, args in enumerate(zip(records,attempts,people,agenda,strict=True)):
        rec, attempt, person, plan = args
        committed, detail, loss = session(j,rec,attempt,job,person,plan,facts,questions,logs,trials)
        rows.extend(committed)
        sessions.append(detail)
        if loss:
            failures.append(loss)
    assert all(not log for log in logs.values())
    assert reproduce(people,agenda,facts,trials) == job['style']
    accepted = [s for s in sessions if s['completed']]
    discarded = [s for s in sessions if not s['completed']]
    kept, lost = [r for r in rows if r['complete']], [r for r in rows if not r['complete']]
    assert len(requests) == len(rows)+len(failures)
    assert len(requests)+sum(f['unattempted'] for f in failures) == job['total']
    assert len(accepted)+len(failures) == len(records)
    dev, dev_plan, answers = a.base['development']()
    assert set(dev_plan).isdisjoint({s[k] for s in sessions for k in ('visitor','source')})
    editorial = index(lines(SIM / 'audits/profile-v1/situations.jsonl'),'id')
    groups = counts(editorial[s['source']]['group'] for s in sessions)
    complete = counts(editorial[s['source']]['group'] for s in accepted)
    first = next((r for r in records if r['completed']),None)
    example = first or max(records,key=lambda r:sum('after' in t for t in r.get('pack',{}).get('turns',[])))
    result = dict(cohort=BATCH.name,split='train',collector=JOB,policyDecisions=False,transport=transport,
        writer=job['model'],writerJob=job['author'],reader=job['reader'],
        labeler=c.SOL,labelerJob=job['rater'],calibration=rater['calibration'],
        collectorFiles=job['files'],agenda=job['agenda'],profileHash=job['profiles'],example=example['id'],
        plannedDirections=directions,plannedScoreCounts=counts(k for p in people for k in p['reference'].values()),
        instructions=dict(reconstructed=len(trials),turnSpecificAxisInstructions=0,
            reconstructedRatings=sum('proposal' in expect for _,expect in trials),
            withoutPriorQuestion=sum('proposal' in e and t['n']==1 for t,e in trials),
            withPriorQuestion=sum('proposal' in e and t['n']>1 for t,e in trials)),
        collection=dict(planned=job['total'],attempted=len(requests),unattempted=job['total']-len(requests),
            authorCalls=len(authors),writerStops=counts(w.get('stop','missing') for w in authors),
            parserInputs=sum('readerError' in q for q in requests),
            readerErrors=counts(q['readerError'] for q in requests if q.get('readerError')),
            ratings=len(ratings),committed=len(rows),completeTurns=len(kept),discardedPrefixTurns=len(lost),
            completeSessions=len(accepted),attemptedSessions=len(records),failureStages=counts(f['stage'] for f in failures),
            plannedLengths=counts(s['planned'] for s in sessions),committedLengths=counts(s['committed'] for s in sessions),
            completeLengths=counts(s['committed'] for s in accepted),failures=failures),
        sessions=sessions,complete=summary(kept,accepted,questions),discardedPrefixes=summary(lost,discarded,questions),
        allCommitted=a.describe(rows),allPersonalIncludingOpenings=a.profile_stats([r for r in rows if r['status'] or r['kind']=='open']),
        bySituation={g:dict(visitors=n,share=round(n/len(sessions),5),accepted=complete.get(g,0),
                            acceptedShare=round(complete.get(g,0)/len(accepted),5) if accepted else None)
                     for g,n in groups.items()},
        overlap=a.base['overlap']([r['say'] for r in kept],answers),
        overlapAllCommitted=a.base['overlap']([r['say'] for r in rows],answers),sharedVisitorIDs=0,
        developmentReaders=dev['readerAttempts'],developmentFailures=dev['readerFailures'],
        sourceHashes=dict(sorted(a.base['FILES'].items())))
    return result,transcript(example)


def transcript(record):
    key = record['id']
    title = 'A complete visitor-initiated dialogue' if record['completed'] else 'A discarded interview prefix'
    out = ['# '+title,'',f"Source [{key}](../../batches/live-v5/{key}.json.gz), visitor `{record['visitor']}`. "
           'The visitor went first. Messages and selected effect wires below come from the archive.','']
    for row in record.get('pack',{}).get('turns',[]):
        if 'after' not in row:
            break
        out += [f"## Turn {row['index']}",'', '**Visitor**','','```text',row['say'],'```','',
                '**VM response**','','```text',row['response'],'```','', '**Calls and effects**','','```text']
        for step in row['steps']:
            out.append(step['outputs'][0])
            for w in step['outputs'][1:]:
                if parse(w)[1] in ('profile.answer','profile.observation','profile.question','profile.retraction',
                                    'draw.view','draw.result','knowledge.answer'):
                    out.append(w)
                    if parse(w)[1] == 'profile.observation' and refs(w,'source'):
                        src = byid(row['visible']['markers'])[only(refs(w,'source'))]
                        out.extend([src,byid(row['visible']['input'])[only(refs(src,'syntax'))]])
        out += ['```','']
    if not record['completed']:
        out += ['**Discarded**','', 'The next turn failed. See [the report](report.json).','']
    return '\n'.join(out)


if __name__ == '__main__':
    assert sys.argv[1:] in ([],['--plan'],['--check'])
    if sys.argv[1:] == ['--plan']:
        people, agenda, directions = stories()
        reproduce(people,agenda,{},[])
        print('Visitors',len(people),'scheduled turns',sum(len(p['agenda'].split()) for p in agenda),
              'planned directions',sum(bool(n) for p in directions.values() for n in p.values()))
        print('agenda',hashed(agenda),'profiles',hashed([p['reference'] for p in people]))
    else:
        data, example = report()
        for name, body in [('report.json',json.dumps(data,ensure_ascii=False,indent=2)+'\n'), ('example.md',example)]:
            path = OUT/name
            if sys.argv[1:]:
                assert path.read_text(encoding='utf-8') == body
            else:
                OUT.mkdir(parents=True,exist_ok=True)
                path.write_text(body,encoding='utf-8')
            print(path,digest(body))
        print('Completed',data['collection']['completeSessions'],'out of',data['collection']['attemptedSessions'])
        print('Openings',data['complete']['openings'])
        print('Including openings',data['complete']['includingOpenings'])
        print('Active after retractions',data['complete']['activeObservations'])
