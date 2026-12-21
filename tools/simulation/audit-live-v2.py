#!/usr/bin/env python3
"""Recount live-v2. Read only archived visitor, reader, annotation and VM records."""
from collections import Counter
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import gzip
import json
import subprocess
import sys

if not __debug__:
    raise RuntimeError('Assertions are required for this audit')

# Use the same integrity checks on this batch in a separate module instance.
sys.dont_write_bytecode = True
spec = spec_from_file_location('archived_live_checks', Path(__file__).with_name('audit-live.py'))
checks = module_from_spec(spec)
spec.loader.exec_module(checks)
ROOT = Path(__file__).resolve().parents[2]
BASE, DATA, HOME, SIM = checks.base, checks.DATA, checks.HOME, checks.SIM
BATCH = checks.BATCH = SIM / 'batches/live-v2'
OUT = SIM / 'audits/live-v2'
COLLECTOR = 'gpu-4dd3df0676e6'
read, lines, index, digest = checks.read, checks.lines, checks.index, checks.digest
counts, describe, hashed = checks.counts, checks.describe, checks.hashed


def check_rating(rating):
    """Reconcile SOL's A/B choice and strength with the recorded signed score."""
    assert rating['model']==checks.SOL and not rating.get('error')
    assert 'question' not in rating
    assert rating['example']==int(rating['input'][0],16)%2
    decoded=[]
    for v in json.loads(rating['raw'])['observations']:
        assert v['choice'] in ('A','B')
        high_first=v['dimension'] in rating['positiveFirst']
        positive=(v['choice']=='A') == high_first
        signed=(2 if v['strong'] else 1)*(1 if positive else -1)
        decoded.append([v['dimension'], 3+signed, v['word'], v['stated']])
    assert decoded==rating['scores']


def planned(schedule, requests, records, ratings, job):
    """Call the real deterministic planner and offline label filter. No weights or provider."""
    js = """
        import {plans} from './tools/interview/briefs.mjs'
        import {propose} from './tools/interview/observations.mjs'
        import {requestFor,digest} from './tools/interview/sol.mjs'
        import {readFileSync} from 'node:fs'
        const input=JSON.parse(readFileSync(0,'utf8'))
        const population=await plans()
        const chosen=input.ids.map(id=>population.find(v=>v.id===id))
        const proposals=input.trials.map(({question,turn,syntax,scores,assigned,person,say,example})=>{
          const profile=chosen[person].reference
          const subset=Object.fromEntries(assigned.map(k=>[k,profile[k]]))
          const {calls,rejected}=propose(question,turn,syntax,subset,scores)
          const {system,signs}=requestFor(say,example)
          return {calls,rejected,systemHash:digest(system),positiveFirst:Object.keys(signs).filter(k=>signs[k]===1)}
        })
        console.log(JSON.stringify({chosen,proposals}))
    """
    for path in [ROOT/'tools/interview/briefs.mjs', ROOT/'tools/interview/observations.mjs',
                 ROOT/'models/splits.json', HOME/'briefs/agent-data.jsonl', HOME/'briefs/agent-transfer.jsonl']:
        read(path)
    ids=[s['visitor'] for s in schedule]
    trials=[]
    expected=[]
    for j,record in enumerate(records):
        for turn,part in enumerate(record['script']['turns'],1):
            req=requests[record['id'],turn]
            if req['kind'] not in ('both','answer'):
                continue
            archived=record['pack']['turns'][turn-1]
            profile_calls=[s['call'] for s in archived['steps'] if s['call']['type'].startswith('tool.profile-')]
            assert part['proposal']==profile_calls
            rating=ratings[req['input']]
            trials.append(dict(question=req['question'],turn=turn,syntax=part['syntax'],scores=rating['scores'],
                               say=part['say'],example=rating['example'],
                               assigned=req['request']['intended'],person=j))
            expected.append(dict(calls=part['proposal'],rejected=req['rejected'],
                                 systemHash=rating['systemHash'],positiveFirst=rating['positiveFirst']))
    payload=json.dumps(dict(ids=ids,trials=trials))
    completed=subprocess.run(['node','--input-type=module','-e',js],cwd=ROOT,input=payload,
                             capture_output=True,text=True,check=True)
    result=json.loads(completed.stdout)
    assert result['proposals']==expected
    chosen=result['chosen']
    assert [v['id'] for v in chosen]==ids
    assert hashed([v['reference'] for v in chosen])==job['profiles']
    old=index([v for v in lines(HOME/'adaptive/job-136da51bf6c5.sessions.jsonl') if v['id'] in ids],'id')
    definitions=index([a for group in json.loads(read(DATA/'worlds/profiling/discovery/axes.json'))
                       for a in group['axes']],'id')
    assert len(definitions)==54
    source={}
    verified=[]
    for person in chosen:
        visitor=person['id']
        previous=old[visitor]
        assert previous['accepted'] and person['split']==previous['split']=='train'
        assert previous['brief']==person['brief'] and previous['bank']==[a['id'] for a in person['bank']]
        scores=person['reference']
        assert set(scores)==set(definitions) and set(scores.values()) <= {1,2,4,5}
        assert len(previous['bank'])==54 and set(previous['bank'])==set(scores)
        assert all(scores[k]==v for k,v in previous['reference'].items())
        verified.append(dict(visitor=visitor,planDigest=hashed(scores),planAxes=len(scores),
                             priorAxes=len(previous['reference'])))
        source[visitor]={**previous,'reference':scores}
    # The private writer instructions, including the optional second axis, must
    # reflect this exact visitor's plan even after failed or interrupted turns.
    by_key=index(schedule,'id')
    roles=Counter()
    for (key,i),req in requests.items():
        visitor=source[by_key[key]['visitor']]
        intended=req['request']['intended']
        if req['kind'] not in ('answer','both'):
            assert not intended
            continue
        axis=req['question']['axis']
        extra=visitor['bank'][(i-1+7)%len(visitor['bank'])]
        assert intended==[axis]+([extra] if i%2==1 and axis!=extra else [])
        persona=[]
        for j,k in enumerate(intended):
            low=visitor['reference'][k]<3
            persona.append(definitions[k]['low' if low else 'name'])
            roles[('primary' if j==0 else 'optional')+('Low' if low else 'High')]+=1
        instruction=('Answer the actual open question, even if a detour came between. Show a preference for '
                     +' and, only if it fits, '.join(persona)+'. Do this through what happened. Do not name the traits.')
        assert req['request']['text'].split('\n')[1]==instruction
    return source,dict(profilesDigest=job['profiles'],visitors=verified,
                       writerDirections=dict(sorted(roles.items())),verifiedProposals=len(trials))


def balance(rows, axes):
    result={k:dict(low=0,neutral=0,high=0,stated=0,inferred=0) for k in axes}
    for row in rows:
        for item in row['scores']:
            axis=result[item['axis']]
            axis['low' if item['score']<3 else 'high']+=1
            axis['stated' if item['stated'] else 'inferred']+=1
    return result


def assigned_outcomes(rows, requests, schedule, source):
    """Keep requested poles and evidence separate, including empty or rejected suggestions."""
    plans={p['id']:source[p['visitor']]['reference'] for p in schedule}
    groups={key:dict(requested=0,notProposed=0,rejected=0,retained=0,stated=0,inferred=0)
            for key in ['primaryLow','primaryHigh','optionalLow','optionalHigh']}
    for row in rows:
        key=row['id']
        req=requests[key,row['turn']]
        for n,k in enumerate(req['request']['intended']):
            direction='Low' if plans[key][k]<3 else 'High'
            outcome=groups[('primary' if n==0 else 'optional')+direction]
            outcome['requested']+=1
            kept=[s for s in row['scores'] if s['axis']==k]
            rejected=[s for s in row['rejected'] if s['id']==k]
            if kept:
                assert len(kept)==1 and not rejected
                outcome['retained']+=1
                outcome['stated' if kept[0]['stated'] else 'inferred']+=1
            else:
                outcome['rejected' if rejected else 'notProposed']+=1
    return groups


def continuity(details, rows):
    held=[d for s in details for d in s['detours']]
    return dict(verifiedCurrentQuestions=len(rows),priorWriterHistoriesMatched=len(rows),
                checkedCurrentProofs=sum(s['stated'] for r in rows for s in r['scores']),
                inferredWithoutSource=sum(not s['stated'] for r in rows for s in r['scores']),
                interruptions=len(held),answeredLater=sum(t['closedAt'] is not None for t in held),
                distinctReturns=sum(r['resumed'] for r in rows),
                unresolved=[dict(id=s['id'],**d) for s in details for d in s['detours'] if d['closedAt'] is None])


def report():
    for path in ['audit-profile.py','audit-live.py']:
        read(Path(__file__).resolve().with_name(path))
    job=json.loads(read(BATCH/'jobs.json'))
    schedule=lines(SIM/'authors/live-pilot.jsonl')
    assert job['agenda']==hashed(schedule)
    assert job['total']==sum(len(s['agenda'].split()) for s in schedule)
    assert len(set(s['visitor'] for s in schedule))==len(schedule)
    knowledge=index(lines(SIM/'authors/knowledge-pilot.jsonl'),'id')
    attempts=lines(BATCH/'attempts.jsonl')
    manifest=json.loads(read(BATCH/'manifest.json'))
    stream=gzip.decompress(read(BATCH/'records.jsonl.gz'))
    assert digest(stream)==manifest['sha256'] and manifest['reports']==attempts
    assert manifest['version']==2 and manifest['source']=='live'
    assert manifest['policyDecisions'] is False and manifest['split']=='train'
    records=[json.loads(line) for line in stream.splitlines()]
    raw_requests=lines(BATCH/'requests.jsonl')
    raw_authors=lines(BATCH/(job['author']+'.author.jsonl'))
    requests={(r['id'],r['index']):r for r in raw_requests}
    assert len(requests)==len(raw_requests)==len(raw_authors)
    authors=dict(zip(requests,raw_authors,strict=True))
    ratings=index(lines(BATCH/(job['rater']+'.jsonl')),'input')
    rater=json.loads(read(BATCH/(job['rater']+'.json')))
    assert rater['options']['model']==checks.SOL
    calibration=json.loads(read(HOME/'sol-calibration'/(rater['calibration']+'.json')))
    assert calibration['options']==rater['options']
    read(HOME/'calibration'/(calibration['promptSource']+'.json'))
    for rating in ratings.values():
        check_rating(rating)
    qbank=json.loads(read(DATA/'worlds/profiling/editor/interview/questions-rvss.json'))
    assert qbank['reader']==job['reader']
    questions=index(qbank['readings'],'id')
    source,verified=planned(schedule,requests,records,ratings,job)
    kept, all_rows, details, failures, missing=checks.audit(records,job,schedule,attempts,requests,
                                                           ratings,authors,source,questions,knowledge)
    assert not missing
    for loss in failures:
        key=loss['id'],loss['index']
        req=requests[key]
        if req.get('input'):
            assert req['input']==digest(json.loads(authors[key]['raw'])['say'])
        loss['input']=req.get('input')
        loss['pendingQuestion']=req['question']['id']
        loss['archive']=key[0]+'.json.gz'
        pack=index(records,'id')[key[0]].get('pack',{})
        loss['prefixAccepted']=pack.get('accepted')
        if loss['readerError']:
            assert req['input'] not in ratings and 'after' not in req
            assert req['readerError']==loss['reason']
            assert len(pack['turns'])==loss['discardedTurns']
            state=pack['final']
            assert loss['pendingQuestion']==index(details,'id')[key[0]]['lastPending']
            prior=[w for w in state['editor'].splitlines() if not w.startswith('@save')]
            assert checks.board(prior)==json.loads(req['request']['text'].splitlines()[0])['board']
    dev,schedule_dev,answers=BASE['development']()
    assert set(schedule_dev).isdisjoint(source)
    editorial=index(lines(SIM/'audits/profile-v1/situations.jsonl'),'id')
    groups=counts(editorial[k]['group'] for k in source)
    complete={s['visitor'] for s in details if s['completed']}
    selected={s['id'] for s in details if s['completed']}
    by_group=counts(editorial[k]['group'] for k in complete)
    discarded=[r for r in all_rows if r['id'] not in selected]
    stats=describe(kept)
    assert stats['missingPrimary']==stats['missingSecondary']==0
    assert stats['loggedRejections']==stats['auditedRejections']
    assert stats['replies']+len(discarded)+len(failures)==len(requests)
    assert job['total']==len(requests)+sum(f['unattempted'] for f in failures)
    assert len(complete)+len(failures)==len(schedule)
    axes=balance(kept,questions)
    assert sum(d['low']+d['high'] for d in axes.values())==stats['retained']
    assert sum(d['stated'] for d in axes.values())==stats['stated']
    assert sum(d['inferred'] for d in axes.values())==stats['inferred']
    directions=assigned_outcomes(kept,requests,schedule,source)
    assert sum(d['requested'] for d in directions.values())==stats['intendedAxes']
    assert sum(d['retained'] for d in directions.values())==stats['retained']
    later=describe([r for r in kept if r['turn']>1])
    result=dict(cohort='live-v2',split='train',collector=COLLECTOR,writer=job['model'],writerJob=job['author'],
        labeler=checks.SOL,labelerJob=job['rater'],reader=job['reader'],calibration=rater['calibration'],
        profiles=verified,policyDecisions=False,collectorScript=job['script'],
        collection=dict(planned=job['total'],attempts=len(requests),unattempted=job['total']-len(requests),
            writerStops=counts(a.get('stop','missing') for a in raw_authors),
            readerErrors=counts(q['readerError'] for q in raw_requests if q.get('readerError')),
            ratings=len(ratings),committed=len(all_rows),archivedForCompleteHistories=len(kept),
            discardedPrefixTurns=len(discarded),completedSessions=len(complete),attemptedSessions=len(records),
            plannedLengths=counts(s['planned'] for s in details),committedLengths=counts(s['committed'] for s in details),
            completeLengths=counts(s['committed'] for s in details if s['completed']),failures=failures),
        sessions=details,completeSessions=stats,discardedPrefixes=describe(discarded),
        perKind={kind:describe([r for r in kept if r['kind']==kind]) for kind in sorted(stats['kinds'])},
        byTurn={n:describe([r for r in kept if r['turn']==n]) for n in sorted({r['turn'] for r in kept})},
        perPositionBucket={f'{lo+1}-{hi}':describe([r for r in kept if lo<r['stop']<=hi])
                           for lo,hi in ((0,256),(256,512),(512,1024),(1024,2048),(2048,4096))},
        afterFirst={k:dict(count=later[k],total=stats[k]) for k in ('replies','calls','decisionsIncludingStop','retained')},
        bySituation={g:dict(visitors=n,share=round(n/len(schedule),5),accepted=by_group.get(g,0),
                            acceptedShare=round(by_group.get(g,0)/len(complete),5)) for g,n in groups.items()},
        requestedPolesCompleteSessions=directions,profileDirections=axes,
        axesWithoutScores=[k for k,v in axes.items() if not v['low']+v['high']],
        missingDirections=[k+'.'+p for k,v in axes.items() for p in ['low','high'] if not v[p]],
        noObservation=[dict(id=r['id'],turn=r['turn']) for r in kept if r['answering'] and not r['scores']],
        committedContinuity=continuity(details,all_rows),
        acceptedContinuity=continuity([s for s in details if s['completed']],kept),
        overlap=BASE['overlap']([r['say'] for r in kept],answers),sharedVisitorIDs=0,
        developmentReaders=dev['readerAttempts'],developmentFailures=dev['readerFailures'],
        sourceHashes=dict(sorted(BASE['FILES'].items())))
    example=next(r for r in records if r['completed'])
    result['example']=example['id']
    return result,checks.transcript(example).replace('../../batches/live-v1/','../../batches/live-v2/',1)


if __name__=='__main__':
    assert sys.argv[1:] in ([],['--check'])
    data,example=report()
    for name,body in [('report.json',json.dumps(data,ensure_ascii=False,indent=2)+'\n'),('example.md',example)]:
        path=OUT/name
        if sys.argv[1:]:
            assert path.read_text(encoding='utf-8')==body
        else:
            OUT.mkdir(parents=True,exist_ok=True)
            path.write_text(body,encoding='utf-8')
        print(path,digest(body))
    print(data['collection'],data['completeSessions'],data['acceptedContinuity'])
