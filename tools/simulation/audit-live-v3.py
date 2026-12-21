#!/usr/bin/env python3
"""Offline audit of live-v3, including whole failed conversations. No inference."""
from collections import Counter, deque
from pathlib import Path
import gzip
import json
import runpy
import subprocess
import sys

if not __debug__:
    raise RuntimeError('Assertions are required')
HERE = Path(__file__).resolve().parent
v2 = runpy.run_path(str(HERE / 'audit-live-v2.py'))
c = v2['checks']
base = c.base
ROOT = HERE.parents[1]
SIM, HOME, DATA = c.SIM, c.HOME, c.DATA
BATCH, OUT = SIM / 'batches/live-v3', SIM / 'audits/live-v3'
JOB = 'gpu-04b8c112cb6f'
DESIGN = 'brief'
read, lines, digest, hashed = c.read, c.lines, c.digest, c.hashed
counts, summary, index, only = c.counts, c.summary, c.index, c.only
wires, byid, field, refs, parse = c.wires, c.byid, c.field, c.refs, c.parse


def check_instructions(job, schedule, facts, trials):
    """Recompute private instructions, the public SOL prompt and archived supervision."""
    js = """
        import {readFileSync} from 'node:fs'
        import {plans} from './tools/interview/briefs.mjs'
        import {requestFor,digest} from './tools/interview/sol.mjs'
        import {checkSchedule,briefStyle,briefRequest,briefProposal} from './tools/simulation/brief.mjs'
        const {schedule,prior,facts,trials}=JSON.parse(readFileSync(0,'utf8'))
        checkSchedule(schedule,prior)
        const population=await plans()
        const selected=schedule.map(s=>population.find(v=>v.id===s.visitor))
        const results=trials.map(({person,index,ctx,observations,kind,current,part,rating})=>{
          const s=schedule[person],visitor=selected[person]
          const req=briefRequest(s,visitor,current,ctx.board,ctx.history,kind,facts[s.knowledge].reference,
            index-1,observations)
          if(!rating)return {req}
          const {system,signs}=requestFor(part.say,rating.example)
          const state={interviewView:{questions:[current],observations}}
          const proposal=briefProposal(state,index,part,visitor.reference,rating.scores)
          return {req,proposal,systemHash:digest(system),positiveFirst:Object.keys(signs).filter(k=>signs[k]===1)}
        })
        const profiles=selected.map(v=>({id:v.id,brief:v.brief,split:v.split,
          bank:v.bank.map(a=>a.id),reference:v.reference}))
        console.log(JSON.stringify({results,profiles,briefStyle}))
    """
    prior = lines(SIM / 'authors/live-pilot.jsonl')
    for path in [ROOT / 'models/splits.json', HOME / 'briefs/agent-data.jsonl', HOME / 'briefs/agent-transfer.jsonl']:
        read(path)
    payload = json.dumps(dict(schedule=schedule, prior=prior, facts=facts, trials=[p for p, _ in trials]))
    proc = subprocess.run(['node', '--input-type=module', '-e', js], cwd=ROOT, input=payload,
                          capture_output=True, text=True, check=True)
    replay = json.loads(proc.stdout)
    assert job['style'] == replay['briefStyle']
    assert hashed([p['reference'] for p in replay['profiles']]) == job['profiles']
    for result, (request, expected) in zip(replay['results'], trials, strict=True):
        assert result == expected, (request['person'], request['index'], result.keys(), expected.keys())
    ids = [p['visitor'] for p in schedule]
    originals = index([v for v in lines(HOME / 'adaptive/job-136da51bf6c5.sessions.jsonl') if v['id'] in ids], 'id')
    definitions = index([a for g in json.loads(read(DATA / 'worlds/profiling/discovery/axes.json'))
                         for a in g['axes']], 'id')
    assert len(definitions) == 54
    profiles = []
    for person in replay['profiles']:
        old, ref = originals[person['id']], person['reference']
        assert old['accepted'] and old['split'] == person['split'] == 'train'
        assert old['brief'] == person['brief'] and old['bank'] == person['bank']
        assert set(person['bank']) == set(ref) == set(definitions) and set(ref.values()) <= {1, 2, 4, 5}
        assert all(old['reference'][k] == ref[k] for k in old['reference'])
        profiles.append(dict(visitor=person['id'], plan=hashed(ref), strengths=counts(ref.values())))
    return index(replay['profiles'], 'id'), dict(
        profileHash=job['profiles'], profiles=profiles, exactRequestsRebuilt=len(trials),
        privateDirectionsPerRequest=54, turnSpecificAxisInstructions=0,
        exactRatingPromptsAndDecisions=sum('proposal' in e for _, e in trials))


def check_rating(rating, req, say):
    assert rating['input'] == digest(say) == req['input']
    assert rating['question'] == digest(req['question']['prompt'])
    # The previous pilot used the same polarity randomisation with no question.
    v2['check_rating']({k: v for k, v in rating.items() if k != 'question'})


def board(rows):
    nodes = c.board(rows)
    for item, w in zip(nodes, wires(rows, 'draw.view'), strict=True):
        item.update(x=int(field(w, 'x')), size=field(w, 'size'))
    return nodes


def check_scene(row, scene, selection):
    """Independently track typed edits, including removal and changes by description."""
    objects = {o['id']:o.copy() for o in scene}
    steps = [s for s in row['steps'] if s['call']['type'].startswith('tool.draw-')]
    for edit, step in zip(row['edits'], steps, strict=True):
        op, name, value = (edit[k] for k in ('op', 'target', 'value'))
        nodes = {o['name']:o for o in objects.values() if o['kind'] == 'node'}
        call, args = step['call']['type'], step['call']['args']
        result = only(wires(step['outputs'], 'draw.result'))
        assert field(result, 'status') == 'changed'
        if selection:
            assert name == selection['target']
            node = nodes[name]
            if selection['by'] == 'leftmost position':
                assert all(n is node or n['x'] > node['x'] for n in nodes.values())
            elif selection['by'] == 'rightmost position':
                assert all(n is node or n['x'] < node['x'] for n in nodes.values())
            else:
                assert selection['by'] == 'colour (' + node['colour'] + ')'
                assert only([n for n in nodes.values() if n['colour'] == node['colour']]) == node
        if op == 'remove':
            target = nodes[name]['id']
            assert call == 'tool.draw-remove' and args == {'target':target}
            assert not any(o['from'] == target or o['to'] == target for o in objects.values())
            assert not board(step['outputs'])
            assert field(result, 'removed') == target
            del objects[target]
            continue
        output = only(board(step['outputs']))
        assert refs(result, 'object') == [output['id']]
        if op in ('node', 'connect'):
            assert output['id'] not in objects
            if op == 'node':
                assert call == 'tool.draw-node' and name not in nodes
                assert output['kind'] == 'node' and output['name'] == name
            else:
                assert call == 'tool.draw-arrow' and output['kind'] == 'edge'
                assert args['from'] == output['from'] == nodes[name]['id']
                assert args['to'] == output['to'] == nodes[value]['id']
        else:
            expected = nodes[name].copy()
            assert args['target'] == expected['id']
            if op == 'rename':
                assert call == 'tool.draw-rename'
                expected['name'] = value
            elif op == 'colour':
                assert call == 'tool.draw-set' and args['property'] == 'p.colour'
                expected['colour'] = value
            else:
                assert op == 'grow' and call == 'tool.draw-scale' and args['direction'] == 'p.grow'
                assert output['size'] != expected['size']
                expected['size'] = output['size']
            assert output == expected
        objects[output['id']] = output
    return list(objects.values())


def vm_turn(t, req, part, rating, previous, history, final, active, reference):
    # In v3 all 54 dimensions are eligible. This view is local to the archive check.
    eligible = dict(kind=req['kind'], request=dict(intended=list(reference)))
    pending, scores = c.check_program(t, eligible, rating, reference, previous, history, final)
    calls = [s['call'] for s in t['steps'] if s['call']['type'].startswith('tool.profile-')]
    assert calls == part.get('proposal', [])
    effects = [w for step in t['steps'] for w in step['outputs']]
    behaviour, retract = part['behaviour'], part['retract']
    status, action, correction = None, None, None
    if calls:
        status = 'declined' if behaviour in ('decline', 'switch') else 'answered'
        action = behaviour if behaviour in ('switch', 'resume') else 'continue'
        assert calls[0]['args'] == dict(question=t['open']['id'], status='status.'+status)
        assert refs(only(wires(effects, 'profile.answer')), 'status') == ['status.'+status]
        assert calls[-1]['args'] == dict(action='action.'+action)
        if status == 'declined':
            assert not scores
    withdrawn = wires(effects, 'profile.retraction')
    if behaviour == 'correct':
        assert retract in active and calls[1] == dict(type='tool.profile-retract', args=dict(observation=retract))
        prior = active.pop(retract)
        assert prior['turn'] < t['index'] and not any(s['axis'] == prior['axis'] for s in scores)
        revoked = only(withdrawn)
        assert refs(revoked, 'observation') == [retract] and int(field(revoked, 'turn')) == t['index']
        if final:
            assert revoked in final
        previous.append(revoked)
        correction = dict(observation=retract, axis=prior['axis'], score=prior['score'],
                          originalTurn=prior['turn'], distance=t['index']-prior['turn'])
    else:
        assert not withdrawn and retract is None
    for score, w in zip(scores, wires(effects, 'profile.observation'), strict=True):
        oid = parse(w)[0]
        assert oid not in active
        score.update(id=oid, turn=t['index'])
        active[oid] = score
    if rating:
        proposed = Counter((k, v) for k, v, _, _ in rating['scores'])
        kept = Counter((s['axis'], s['score']) for s in scores)
        rejected = Counter((r['id'], r['score']) for r in req['rejected'])
        assert proposed == kept + rejected
    return pending, scores, status, action, correction


def inspect_session(person, record, plan, attempt, job, profile, bank, facts, logs, trials):
    key, visitor = record['id'], record['visitor']
    assert key == plan['id'] == attempt['id'] == record['script']['id']
    assert visitor == plan['visitor'] == attempt['visitor'] == profile['id']
    assert profile['split'] == record['split'] == 'train'
    assert record['completed'] == attempt['completed']
    assert digest(gzip.decompress(read(BATCH / (key + '.json.gz')))) == hashed(record) == attempt['hash']
    stages = plan['agenda'].split()
    assert record['planned'] == attempt['planned'] == len(stages)
    pack = record.get('pack', {})
    if pack:
        assert pack['seed'] == profile['bank'] and pack['visitor'] == visitor
    final = pack.get('final', {})
    history, personal = final.get('history'), final.get('profile', '').splitlines()
    archive, script = pack.get('turns', []), record['script']['turns']
    succeeded = attempt['acceptedTurns']
    if record['completed']:
        assert pack['accepted'] and len(archive) == len(stages) == len(script) == succeeded == len(history)
    else:
        assert attempt['rejection'] == record['rejection'] and succeeded+1 == attempt['rejection']['index']
    rows, chat, previous, scene = [], [], [], []
    active, held, interruptions = {}, [], []
    pending, failure = None, None
    for i, kind in enumerate(stages[:succeeded+int(not record['completed'])], 1):
        req = logs['requests'].popleft()
        assert (req['id'], req['index'], req['kind']) == (key, i, kind)
        current, writing = req['question'], req.get('request')
        if pending is not None:
            assert pending == current['id']
        assert current['prompt'] == bank[current['axis']]['prompt'] and current['status'] is None
        writer, raw, rating = {}, None, None
        label = script[i-1] if i <= len(script) else None
        if writing:
            writer = logs['authors'].popleft()
            ctx = json.loads(writing['text'].splitlines()[0])
            assert ctx['person'] == profile['brief'] and ctx['project'] == plan['project']
            assert ctx['history'] == chat and ctx['openQuestion'] == current['prompt'] and ctx['board'] == scene
            assert not writer['context'] and writing['intended'] == [] and len(ctx['privateBackground']) == 54
            payload = dict(model=job['model'], system=writing['system']+' '+job['style'],
                           messages=[dict(role='user', content=writing['text'])],
                           max_tokens=writer['maxTokens'], stream=False)
            assert hashed(payload) == writer['request']
            if 'input' in req:
                raw = writer['decoded'] if 'decoded' in writer else json.loads(writer['raw'])
                assert digest(raw['say']) == req['input']
                assert writer['stop'] == 'end_turn' and writer['model'] == job['model']
            expected = dict(req=writing)
            if label and kind in ('answer', 'both'):
                rating = logs['ratings'].popleft()
                check_rating(rating, req, raw['say'])
                expected.update(proposal=dict(calls=label['proposal'], rejected=req['rejected']),
                                systemHash=rating['systemHash'], positiveFirst=rating['positiveFirst'])
            elif logs['ratings'] and logs['ratings'][0].get('error') and logs['ratings'][0]['input'] == req.get('input'):
                rating = logs['ratings'].popleft()
                assert req.get('failure')
            trials.append((dict(person=person, index=i, ctx=ctx, observations=list(active.values()), kind=kind,
                                current=current, part=label, rating=rating if label else None), expected))
        if i > succeeded:
            assert req['failure'] == record['rejection'] and 'after' not in req
            if req.get('readerError'):
                assert not label and not rating
            failure = dict(id=key, visitor=visitor, turn=i, kind=kind, reason=req['failure']['reason'],
                           stage=('writerRequest' if not writing else 'author' if writer.get('error') else
                                  'reader' if req.get('readerError') else 'annotation' if rating and rating.get('error')
                                  else 'executor' if label else 'visitorOutput'),
                           readerError=req.get('readerError'), authorStop=writer.get('stop'),
                           input=req.get('input'), question=current, behaviour=(writing or {}).get('behaviour'),
                           authored=raw, committedPrefix=succeeded, prefixAccepted=pack.get('accepted'),
                           unattempted=len(stages)-i, nextKinds=counts(stages[i:]))
            if raw is None and writer.get('raw'):
                failure['unparsedAuthorOutput'] = writer['raw']
            if label:
                failure['uncommittedRating'] = rating and rating.get('scores')
                failure['uncommittedCalls'] = label.get('proposal')
                failure['uncommittedEdits'] = label.get('edits', [])
                failed = archive[i-1]
                assert failed['open'] == current and failed['syntax'] == label['syntax']
                assert failed['before'] == (chat[-1]['after'] if chat else hashed(pack['initial']))
                failure['failedStep'] = [s['call'] for s in failed['steps'] if 'outputs' not in s]
                if 'visible' in failed:
                    c.check_visible(failed, bank[current['axis']], [])
                    assert board(failed['visible']['state']) == scene
                    missing = [arg for step in failure['failedStep'] for arg in step['args'].values()
                               if arg.startswith('literal.') and arg not in byid(failed['visible']['input'])]
                    failure['absentInputLiterals'] = missing
                if kind == 'knowledge':
                    assert facts[plan['knowledge']]['reference'] == label['reference']
                    failure['uncommittedFact'] = label['reference']
            break
        row = archive[i-1]
        assert row['index'] == i and row['open'] == current
        assert row['before'] == (chat[-1]['after'] if chat else hashed(pack['initial']))
        assert row['after'] == req['after'] and row['syntax'] == label['syntax']
        assert all(label[k] == raw[k] == row[k] for k in ('say', 'edits'))
        assert raw['behaviour'] == label['behaviour'] == writing['behaviour']
        assert raw.get('retract') == label['retract']
        assert (kind in ('both', 'draw')) == bool(row['edits'])
        assert (kind in ('both', 'answer')) == bool(rating)
        if kind == 'knowledge':
            ref = facts[plan['knowledge']]['reference']
            assert ref == label['reference'] and row['response'] == ref['expected']
        assert board(row['visible']['state']) == scene
        selection = writing.get('selection')
        scene = check_scene(row, scene, selection)
        c.check_visible(row, bank[current['axis']], history)
        pending, scores, status, action, correction = vm_turn(
            row, req, label, rating, previous, history, personal, active, profile['reference'])
        if action == 'resume':
            assert held and status == 'answered'
        resumed = bool(status and held)
        if status:
            for detour in held:
                assert detour['question'] == current['id']
                detour.update(closedAt=i, outcome=status)
            held.clear()
        else:
            assert kind in ('draw', 'knowledge') and pending == current['id']
            detour = dict(index=i, kind=kind, question=pending, closedAt=None, outcome=None)
            held.append(detour)
            interruptions.append(detour)
        words = len(row['say'].split())
        rows.append(dict(id=key, turn=i, kind=kind, say=row['say'], words=words, behaviour=label['behaviour'],
                         status=status, action=action, resumed=resumed, correction=correction,
                         unavailable=writing.get('correctionUnavailable'), selection=selection,
                         edits=row['edits'], task=writing.get('task'), scores=scores, rejected=req.get('rejected', []),
                         proposals=len(rating['scores']) if rating else 0, short=i in plan['short'],
                         story=i in plan['story'], calls=len(row['steps']), start=row['start'],
                         stop=row['stop'][0]+1, complete=record['completed']))
        chat.append(dict(question=current['prompt'], visitor=row['say'], assistant=row['response'], after=row['after']))
    if final:
        assert chat[-1]['after'] == hashed(final)
        assert board([w for w in final['editor'].splitlines() if not w.startswith('@save')]) == scene
        closed = {only(refs(w, 'question')) for w in wires(personal, 'profile.answer')}
        assert set(byid(wires(personal, 'profile.question'))) - closed == {pending}
        revoked = {only(refs(w, 'observation')) for w in wires(personal, 'profile.retraction')}
        assert set(byid(wires(personal, 'profile.observation'))) - revoked == set(active)
    detail = dict(id=key, visitor=visitor, completed=record['completed'], planned=len(stages), committed=succeeded,
                  active=list(active.values()), detours=interruptions, lastPending=pending,
                  stops=[s['stop'] for s in rows], wordCounts=[s['words'] for s in rows], statistics=describe(rows))
    return rows, detail, failure


def profile_stats(rows):
    observations = [s for r in rows for s in r['scores']]
    rejected = [s for r in rows for s in r['rejected']]
    n = len(rows)
    proposals = sum(r['proposals'] for r in rows)
    assert proposals == len(observations) + len(rejected)
    return dict(turns=n, proposals=proposals, retained=len(observations),
                low=sum(s['score'] < 3 for s in observations), high=sum(s['score'] > 3 for s in observations),
                stated=sum(s['stated'] for s in observations), inferred=sum(not s['stated'] for s in observations),
                rejected=counts(s['reason'] for s in rejected), perReply=round(len(observations)/n, 5) if n else None,
                observationsPerReply=counts(len(r['scores']) for r in rows),
                noObservation=sum(not r['scores'] for r in rows), noProposal=sum(not r['proposals'] for r in rows),
                words=summary(r['words'] for r in rows) if n else None)


def describe(rows):
    if not rows:
        return dict(replies=0)
    personal = [r for r in rows if r['status']]
    answered = [r for r in personal if r['status'] == 'answered']
    calls = sum(r['calls'] for r in rows)
    return dict(replies=len(rows), kinds=counts(r['kind'] for r in rows),
                behaviours=counts(r['behaviour'] for r in rows), actions=counts(r['action'] for r in personal),
                closed=counts(r['status'] for r in personal), personal=profile_stats(personal),
                answers=profile_stats(answered), drawingEdits=counts(e['op'] for r in rows for e in r['edits']),
                tasks=counts(r['task'] for r in rows if r['task']),
                referencesByDescription=counts(r['selection']['by'] for r in rows if r['selection']),
                retractions=sum(bool(r['correction']) for r in rows),
                correctionsUnavailable=sum(bool(r['unavailable']) for r in rows),
                calls=calls, decisionsIncludingStop=calls+len(rows),
                startPositions=summary(r['start'] for r in rows), stopPositions=summary(r['stop'] for r in rows),
                stopExceeds={p:sum(r['stop'] > p for r in rows) for p in [256, 512, 1024, 2048, 4096]},
                allWords=summary(r['words'] for r in rows),
                threeWordsRequested=sum(r['short'] for r in rows),
                exactlyThreeAsRequested=sum(r['short'] and r['words'] == 3 for r in rows),
                threeWordAnswers=sum(r['words'] == 3 for r in answered),
                storiesRequested=sum(r['story'] for r in rows),
                storiesInRange=sum(r['story'] and 70 <= r['words'] <= 100 for r in rows),
                answersAtLeast70Words=sum(r['words'] >= 70 for r in answered),
                answerWordCounts=counts(r['words'] for r in answered))


def continuity(sessions, rows):
    held = [d for s in sessions for d in s['detours']]
    return dict(verifiedQuestions=len(rows), priorHistories=len(rows),
                directEvidence=sum(s['stated'] for r in rows for s in r['scores']),
                interruptions=len(held), closedAs=counts(t['outcome'] or 'open' for t in held),
                returns=counts(r['status'] for r in rows if r['resumed']),
                unresolved=[dict(id=s['id'], **d) for s in sessions for d in s['detours'] if not d['closedAt']])


def transcript(record):
    pack = record['pack']
    key = record['id']
    title = 'A complete mixed interview' if record['completed'] else 'A discarded interview prefix'
    out = ['# ' + title, '', f"Source [{key}](../../batches/{BATCH.name}/{key}.json.gz), visitor `{record['visitor']}`. "
           'Messages below quote the archive. Each block of annotations includes the actual calls and selected output wires. '
           'The visitors saw the chat, without those annotations.', '',
           '**Opening question**', '', pack['turns'][0]['open']['prompt'], '']
    for t in pack['turns']:
        if 'after' not in t:
            break
        out += [f"## Turn {t['index']}", '', '**Visitor**', '', '```text', t['say'], '```', '',
                '**VM response**', '', '```text', t['response'], '```', '',
                '**Recorded calls and effects**', '', '```text']
        for step in t['steps']:
            out.append(step['outputs'][0])
            for w in step['outputs'][1:]:
                if parse(w)[1] in ('profile.answer', 'profile.observation', 'profile.retraction', 'profile.question',
                                     'draw.view', 'draw.result', 'knowledge.answer'):
                    out.append(w)
                    if parse(w)[1] == 'profile.observation' and refs(w, 'source'):
                        marker = byid(t['visible']['markers'])[only(refs(w, 'source'))]
                        out.extend([marker, byid(t['visible']['input'])[only(refs(marker, 'syntax'))]])
        out += ['```', '']
    if not record['completed']:
        out += ['**Discarded**', '', 'The next turn failed. See the failure entry in [the report](report.json).', '']
    return '\n'.join(out)


def details(rows, sessions, bank):
    active = [{'scores':s['active']} for s in sessions]
    axes = v2['balance'](rows, bank)
    still_active = v2['balance'](active, bank)
    positions = ((0, 256), (256, 512), (512, 1024), (1024, 2048), (2048, 4096))
    earlier = {(r['id'], r['turn']):r for r in rows}
    answered = [r for r in rows if r['status'] == 'answered']
    return dict(statistics=describe(rows), afterFirst=describe([r for r in rows if r['turn'] > 1]),
                continuity=continuity(sessions, rows),
                perKind={k:describe([r for r in rows if r['kind'] == k]) for k in sorted({r['kind'] for r in rows})},
                byTurn={n:describe([r for r in rows if r['turn'] == n]) for n in sorted({r['turn'] for r in rows})},
                perPositionBucket={f'{lo+1}-{hi}':describe([r for r in rows if lo < r['stop'] <= hi]) for lo, hi in positions},
                byAnswerLength={f'{lo+1}-{hi}':profile_stats([r for r in answered if lo < r['words'] <= hi])
                                for lo, hi in ((0,3), (3,12), (12,36), (36,69), (69,1000))},
                noObservation=[dict(id=r['id'], turn=r['turn'], status=r['status'], proposals=r['proposals'])
                               for r in rows if r['status'] and not r['scores']],
                descriptions=[dict(id=r['id'], turn=r['turn'], say=r['say'], selection=r['selection'], edits=r['edits'])
                              for r in rows if r['selection']],
                withdrawals=[dict(id=r['id'], turn=r['turn'], say=r['say'],
                                  earlier=earlier[r['id'],r['correction']['originalTurn']]['say'], **r['correction'])
                             for r in rows if r['correction']],
                declines=[dict(id=r['id'],turn=r['turn'],action=r['action'],say=r['say'])
                          for r in rows if r['status'] == 'declined'],
                correctionsUnavailable=[dict(id=r['id'], turn=r['turn'], reason=r['unavailable'])
                                        for r in rows if r['unavailable']],
                profileDirections=axes, activeProfileDirections=still_active,
                activeObservations=sum(len(s['active']) for s in sessions),
                axesWithoutScores=[k for k,v in axes.items() if not v['low'] + v['high']],
                missingDirections=[k+'.'+p for k,v in axes.items() for p in ['low','high'] if not v[p]])


def report(decode_authors=None):
    for path in ['audit-live-v2.py', 'audit-live.py', 'audit-profile.py']:
        read(HERE / path)
    job = json.loads(read(BATCH / 'jobs.json'))
    assert job['design'] == DESIGN and job['raterContext'] == 'question-and-reply'
    assert job['reference'] == 'complete-profile' and job['script'] == job['files']['live.mjs']
    schedule, facts = lines(SIM / 'authors/brief-pilot.jsonl'), index(lines(SIM / 'authors/knowledge-pilot.jsonl'), 'id')
    assert job['agenda'] == hashed(schedule) and job['total'] == sum(len(s['agenda'].split()) for s in schedule)
    profiles, _ = check_instructions(job, schedule, facts, [])
    attempts = lines(BATCH / 'attempts.jsonl')
    manifest = json.loads(read(BATCH / 'manifest.json'))
    raw = gzip.decompress(read(BATCH / 'records.jsonl.gz'))
    assert digest(raw) == manifest['sha256'] and manifest['reports'] == attempts
    assert manifest['version'] == 2 and manifest['source'] == 'live'
    assert manifest['policyDecisions'] is False and manifest['split'] == 'train'
    records = [json.loads(line) for line in raw.splitlines()]
    requests = lines(BATCH / 'requests.jsonl')
    authors = lines(BATCH / (job['author']+'.author.jsonl'))
    transport = decode_authors(job, authors) if decode_authors else None
    ratings = lines(BATCH / (job['rater']+'.jsonl'))
    logs = dict(requests=deque(requests), authors=deque(authors), ratings=deque(ratings))
    rater = json.loads(read(BATCH / (job['rater']+'.json')))
    calibration = json.loads(read(HOME / 'sol-calibration' / (rater['calibration']+'.json')))
    assert rater['options']['model'] == c.SOL and calibration['options'] == rater['options']
    read(HOME / 'calibration' / (calibration['promptSource']+'.json'))
    bank = json.loads(read(DATA / 'worlds/profiling/editor/interview/questions-rvss.json'))
    assert bank['reader'] == job['reader']
    questions = index(bank['readings'], 'id')
    trials, failures, sessions, all_rows = [], [], [], []
    for n, (record, plan, attempt) in enumerate(zip(records, schedule, attempts, strict=True)):
        rows, session, loss = inspect_session(n, record, plan, attempt, job, profiles[plan['visitor']],
                                              questions, facts, logs, trials)
        sessions.append(session)
        all_rows.extend(rows)
        if loss:
            failures.append(loss)
    assert all(not log for log in logs.values())
    _, verification = check_instructions(job, schedule, facts, trials)
    accepted = [s for s in sessions if s['completed']]
    kept, lost = [r for r in all_rows if r['complete']], [r for r in all_rows if not r['complete']]
    assert len(requests) == len(all_rows) + len(failures)
    assert len(requests) + sum(f['unattempted'] for f in failures) == job['total']
    assert len(accepted) + len(failures) == len(records)
    assert sum(len(s['active']) for s in sessions) == sum(len(r['scores']) - int(bool(r['correction'])) for r in all_rows)
    dev, dev_plan, answers = base['development']()
    assert set(dev_plan).isdisjoint(profiles)
    editorial = index(lines(SIM / 'audits/profile-v1/situations.jsonl'), 'id')
    groups = counts(editorial[k]['group'] for k in profiles)
    complete = counts(editorial[s['visitor']]['group'] for s in accepted)
    targets = counts(k for s in schedule for k in s['agenda'].split())
    targets.update({k:sum(len(s[k]) for s in schedule) for k in ('short','story','decline','switch','resume','correct')})
    targets['drawingTasks'] = counts(t for s in schedule for t in s['drawing'].values())
    first = next((r for r in records if r['completed']), None)
    example = first or max(records, key=lambda r:sum('after' in t for t in r.get('pack',{}).get('turns',[])))
    result = dict(cohort=BATCH.name, split='train', collector=JOB, policyDecisions=False,
        writer=job['model'], writerJob=job['author'], reader=job['reader'],
        labeler=c.SOL, labelerJob=job['rater'], calibration=rater['calibration'],
        collectorFiles=job['files'], script=job['script'], agenda=job['agenda'], targets=targets,
        instructions=verification, example=example['id'],
        collection=dict(planned=job['total'], attempted=len(requests), unattempted=job['total']-len(requests),
            authorCalls=len(authors), writerStops=counts(w.get('stop','missing') for w in authors),
            parserInputs=sum('readerError' in q for q in requests),
            readerErrors=counts(q['readerError'] for q in requests if q.get('readerError')),
            ratings=len(ratings), committed=len(all_rows), completeTurns=len(kept), discardedPrefixTurns=len(lost),
            completeSessions=len(accepted), attemptedSessions=len(records), failureStages=counts(f['stage'] for f in failures),
            plannedLengths=counts(s['planned'] for s in sessions), committedLengths=counts(s['committed'] for s in sessions),
            completeLengths=counts(s['committed'] for s in accepted), failures=failures),
        sessions=sessions, complete=details(kept, accepted, questions),
        discardedPrefixes=details(lost, [s for s in sessions if not s['completed']], questions),
        allCommitted=describe(all_rows), committedContinuity=continuity(sessions, all_rows),
        bySituation={g:dict(visitors=n, share=round(n/len(schedule),5), accepted=complete.get(g,0),
                            acceptedShare=round(complete.get(g,0)/len(accepted),5) if accepted else None)
                     for g,n in groups.items()},
        overlap=base['overlap']([r['say'] for r in kept], answers),
        overlapAllCommitted=base['overlap']([r['say'] for r in all_rows], answers), sharedVisitorIDs=0,
        developmentReaders=dev['readerAttempts'], developmentFailures=dev['readerFailures'],
        sourceHashes=dict(sorted(base['FILES'].items())))
    if transport is not None:
        result['transport'] = transport
    return result, transcript(example)


def main(decode_authors=None):
    assert sys.argv[1:] in ([], ['--check'])
    data, example = report(decode_authors)
    for name, body in [('report.json', json.dumps(data, ensure_ascii=False, indent=2)+'\n'), ('example.md', example)]:
        path = OUT / name
        if sys.argv[1:]:
            assert path.read_text(encoding='utf-8') == body
        else:
            OUT.mkdir(parents=True, exist_ok=True)
            path.write_text(body, encoding='utf-8')
        print(path, digest(body))
    print(data['collection'], data['complete']['statistics'], data['complete']['continuity'])


if __name__ == '__main__':
    main()
