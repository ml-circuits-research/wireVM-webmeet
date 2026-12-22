#!/usr/bin/env python3
"""Verify live-v6 training provenance and count directions. No provider or policy calls.

Run without arguments to generate the report, --check to reproduce it or
--dry-run to verify the historical baseline without writing anything.
"""
from collections import Counter
import gzip
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

if not __debug__:
    raise RuntimeError('This audit requires assertions')
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SIM = ROOT.parent / 'sop-llm-dataset/datasets/common/simulation'
CAL = SIM.parent.parent / 'profiling/interview-v6/sol-calibration'

# Recreate every author request from the typed state before that turn, including
# the board and full chat. The only supervision inputs used are archived labels.
# Replay rejected attempts without advancing the session or inventing syntax.
REPLAY = """
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {openModel} from './models/common/release.mjs'
import {plans} from './tools/interview/briefs.mjs'
import {requestFor,digest} from './tools/interview/sol.mjs'
import {record} from './tools/simulation/record.mjs'
import {briefStyle,briefRequest,briefProposal,validateReply} from './tools/simulation/brief.mjs'
import {decode} from './tools/simulation/writer-json.mjs'
import * as six from './tools/simulation/live6/index.mjs'
import {judgments} from './tools/simulation/live6/judgments.mjs'
const {schedule,facts,job,records,attempts,logs,dry}=JSON.parse(readFileSync(0,'utf8'))
const json=x=>JSON.parse(JSON.stringify(x))
const hash=x=>digest(JSON.stringify(x))
const people=await plans()
const visitors=schedule.map(s=>{
  const p=people.find(v=>v.id===s.visitor)
  assert(p.split==='train'&&Object.keys(p.reference).length===54)
  return {...p,bank:p.bank.map(a=>a.id)}
})
assert.equal(hash(visitors.map(v=>v.reference)),job.profiles)
assert.equal(briefStyle,job.style)
assert.equal(hash(schedule),job.agenda)
function verifyReads(check,question,reply,history,obs){
  const tasks=judgments(question,reply,check.axis,obs,history)
  for(const [task,{body,parse,...mapping}] of Object.entries(tasks)){
    const row=logs[task].shift(), id=job.corrections[task]
    assert.equal(row.task,task)
    assert.equal(row.id,id)
    assert.deepEqual(row.body,body)
    assert.equal(row.request,hash(body))
    for(const [k,v] of Object.entries(mapping))assert.deepEqual(row[k],v)
    const result={job:id,request:hash(body)}
    if(row.error)result.error=row.error
    else{
      assert.equal(row.model,body.model)
      assert.equal(row.stop,'stop')
      const raw=JSON.parse(row.raw)
      assert.deepEqual(Object.keys(raw).sort(),[...body.response_format.json_schema.schema.required].sort())
      result.value=parse(raw)
      assert.deepEqual(result.value,row.value)
    }
    assert.deepEqual(result,check.reads[task])
  }
}
const {runtime}=await openModel('wireVSS',{weights:false})
const sessions=[]
try{
  for(const [j,s] of schedule.entries()){
    const v=visitors[j], r=records[j], a=attempts[j], ref=facts.find(f=>f.id===s.knowledge).reference
    const script={id:s.id,turns:[]}, history=[], rows=[]
    const {state:initial}=await record(runtime,v,script)
    let state=initial, last
    for(const [i,kind] of s.agenda.split(' ').entries()){
      const req=logs.requests.shift(), view=state.interviewView, current=view.questions.at(-1)
      const n=i+1, part=r.script.turns[i], writing=req.request
      assert.deepEqual([req.id,req.index,req.kind,req.question],[s.id,n,kind,current])
      const row={index:n,asked:current.axis,kind,committed:n<=a.acceptedTurns}
      rows.push(row)
      const board=state.scene.objects.map(o=>({name:o.label,kind:o.kind,id:o.id,colour:o.colour,
        from:o.start,to:o.end,x:o.x,size:o.size}))
      const rebuild=()=> (dry?briefRequest:six.request)(s,v,current,board,history,kind,ref,i,dry?view.observations:view)
      if(!writing)assert.throws(rebuild)
      else{
        assert.deepEqual(json(rebuild()),writing)
        const writer=logs.authors.shift()
        assert.equal(writer.context,'')
        assert.equal(writer.request,hash({model:job.model,system:writing.system+' '+job.style,
          messages:[{role:'user',content:writing.text}],max_tokens:writer.maxTokens,stream:false}))
        row.behaviour=writing.behaviour
        row.unavailable=writing.correctionUnavailable
        if(writing.correction)row.target=writing.correction
        if(req.input){
          assert(!writer.error&&writer.model===job.model&&writer.stop==='end_turn')
          const raw=decode(writer.raw)
          assert.equal(digest(raw.say),req.input)
          if(part){
            const p={say:raw.say,edits:raw.edits}
            validateReply(p,JSON.stringify(raw),writing,state)
            if(!dry)six.checkTarget(p,writing,{})
            for(const key of Object.keys(p))assert.deepEqual(part[key],p[key])
            if(kind==='knowledge')assert.deepEqual(part.reference,ref)
            if(kind==='draw')assert.deepEqual(part.proposal,[])
          }
          const rating=logs.ratings[0]
          if(['answer','both'].includes(kind)&&rating?.input===req.input&&rating.question===digest(current.prompt)){
            logs.ratings.shift()
            const {system,signs}=requestFor(raw.say,rating.example)
            assert.equal(digest(system),rating.systemHash)
            assert.deepEqual(Object.keys(signs).filter(k=>signs[k]===1),rating.positiveFirst)
            if(!rating.error){
              row.scores=rating.scores
              if(!dry)assert.deepEqual(req.scores,rating.scores)
              if(req.correction)verifyReads(req.correction,current.prompt,raw.say,history,view.observations)
              if(part){
                const log={},corrections={async read(){return req.correction.reads}}
                const proposal=dry?briefProposal(state,n,part,v.reference,rating.scores):
                  await six.propose({state,n,part,reference:v.reference,rating,attempt:log,corrections,history})
                assert.deepEqual(proposal.calls,part.proposal)
                assert.deepEqual(proposal.rejected,req.rejected)
                assert.deepEqual(log.correction,req.correction)
              }
            }else assert(req.failure)
          }else assert(!req.scores&&!req.correction&&(!part||['knowledge','draw'].includes(kind)))
        }else assert(!part&&req.failure)
      }
      if(part){
        script.turns.push(part)
        const step=await record(runtime,v,script)
        last=step.pack
        assert.equal(last.accepted,row.committed)
        if(row.committed){
          state=step.state
          const t=last.turns.at(-1)
          assert.equal(t.after,req.after)
          if(i)assert.equal(t.before,history.at(-1).after)
          history.push({question:current.prompt,visitor:part.say,assistant:t.response,after:t.after})
          row.kept=state.interviewView.observations.filter(o=>o.turn===n)
          if(part.retract)row.withdrawn=view.observations.find(o=>o.id===part.retract)
        }
      }else assert(!row.committed)
      if(!row.committed){
        assert.deepEqual(req.failure,a.rejection)
        assert(!req.after)
        break
      }
      assert(!req.failure)
    }
    assert.deepEqual(script,r.script)
    assert.equal(history.length,a.acceptedTurns)
    if(last)assert.deepEqual(json(last),r.pack)
    else assert(!r.pack)
    sessions.push({id:s.id,completed:r.completed,reference:v.reference,active:state.interviewView.observations,rows})
  }
  for(const [name,rows] of Object.entries(logs))assert.equal(rows.length,0,name)
  console.log(JSON.stringify(sessions))
}finally{await runtime.lib.close()}
"""


def digest(raw):
    return sha256(raw).hexdigest()


def lines(path):
    return [json.loads(row) for row in path.read_bytes().splitlines()]


def direction(score):
    assert score in (1, 2, 4, 5)
    return 'low' if score < 3 else 'high'


def decode(raw, positive_first):
    assert raw['choice'] in ('A', 'B') and type(raw['strong']) is bool
    return 3 + (2 if raw['strong'] else 1) * (1 if (raw['choice'] == 'A') == positive_first else -1)


def verify_correction(req, withdrawal, replacement, reference, row):
    """Reconcile separate SOL responses with the actual withdrawn and added observations."""
    check, selected = req['correction'], row['target']
    axis, target = check['axis'], check['target']
    assert (axis, target, check['originalTurn']) == (selected['axis'], selected['id'], selected['turn'])
    assert check['reference'] == reference[axis] and check['openQuestion'] == row['asked']
    assert check['openReading'] == [s for s in req['scores'] if s[0] == axis]
    assert withdrawal['job'] != replacement['job']
    if not withdrawal.get('error'):
        key = json.loads(withdrawal['raw'])['target']
        assert withdrawal['value'] == withdrawal['keys'].get(key, key)
    task = json.loads(replacement['body']['messages'][1]['content'])
    assert set(task) == {'question', 'reply', 'dimension', 'A', 'B'} and task['dimension'] == axis
    reading = replacement.get('value')
    if not replacement.get('error'):
        raw = json.loads(replacement['raw'])
        score = None if raw['choice'] == 'unknown' else decode(raw, replacement['positiveFirst'])
        assert reading == check['replacement'] == [axis, score, raw['word'], raw['stated']]
    score = reading[1] if reading else None
    mismatch = score is not None and direction(score) != direction(reference[axis])
    confirmed = withdrawal.get('value') == target
    if check['accepted']:
        assert confirmed and score is not None and not mismatch
        assert all(direction(s[1]) == direction(score) for s in check['openReading'])
        if row['committed']:
            prior = row['withdrawn']
            assert (prior['id'], prior['score']) == (target, check['priorScore'])
            assert [o['score'] for o in row['kept'] if o['axis'] == axis] == [score]
    else:
        assert not row['committed'] and 'reason' in check and check['discardedScores'] == req['scores']
        assert check['reason'] in [r['reason'] for r in req['rejected']]
    return dict(id=req['id'], turn=req['index'], target=target, axis=axis, originalTurn=check['originalTurn'],
                older=selected['older'], otherAxis=selected['offTopic'], priorScore=check['priorScore'],
                confirmed=confirmed, replacement=score, sheet=reference[axis], mismatch=mismatch,
                accepted=check['accepted'], committed=row['committed'], reason=check.get('reason'),
                discardedOpenScores=len(check.get('discardedScores', [])))


def statistics(sessions, all_attempts=False):
    counts, reasons = Counter(), Counter()
    for session in sessions:
        ref = session['reference']
        for obs in session['active']:
            counts['active'] += 1
            counts['active.' + direction(obs['score'])] += 1
        for row in session['rows']:
            if not all_attempts and not row['committed']:
                continue
            counts['turns'] += 1
            asked = row['asked']
            if row.get('behaviour') in ('answer', 'resume', 'correct'):
                counts['asked.' + direction(ref[asked])] += 1
            reasons.update(r['reason'] for r in row.get('rejected', []))
            for axis, score, _, _ in row.get('scores', []):
                which = 'asked' if axis == asked else 'other'
                counts['proposals'] += 1
                counts['proposals.' + direction(score)] += 1
                counts[which + '.proposals'] += 1
                if direction(score) != direction(ref[axis]):
                    counts['disagree'] += 1
                    counts[which + '.disagree'] += 1
            counts['withdrawn'] += int(bool(row.get('withdrawn')))
            for obs in row.get('kept', []):
                side = direction(obs['score'])
                assert side == direction(ref[obs['axis']])
                counts['retained'] += 1
                counts['retained.' + side] += 1
                if obs['axis'] == asked:
                    counts['asked.retained.' + side] += 1
    assert counts['active'] == counts['retained'] - counts['withdrawn']
    return dict(counts={k:counts[k] for k in ['turns', 'proposals', 'disagree', 'retained', 'withdrawn', 'active']},
                directions={k:dict(low=counts[k+'.low'], high=counts[k+'.high'])
                            for k in ['asked', 'proposals', 'retained', 'active', 'asked.retained']},
                openRatings={k:dict(proposed=counts[k+'.proposals'], disagree=counts[k+'.disagree'])
                             for k in ['asked', 'other']}, rejected=dict(sorted(reasons.items())))


def audit(dry):
    batch = SIM / ('batches/live-v4' if dry else 'batches/live-v6')
    job = json.loads((batch/'jobs.json').read_bytes())
    manifest = json.loads((batch/'manifest.json').read_bytes())
    assert job['design'] == ('brief-transport' if dry else 'live6')
    assert job['raterContext'] == 'question-and-reply' and job['reference'] == 'complete-profile'
    assert job['script'] == job['files']['live.mjs']
    assert manifest['source'] == 'live' and manifest['split'] == 'train' and manifest['policyDecisions'] is False
    schedule = lines(SIM/'authors/brief-pilot.jsonl')
    facts = lines(SIM/'authors/knowledge-pilot.jsonl')
    attempts = lines(batch/'attempts.jsonl')
    assert attempts == manifest['reports'] and job['total'] == sum(len(s['agenda'].split()) for s in schedule)
    stream = gzip.decompress((batch/'records.jsonl.gz').read_bytes())
    assert digest(stream) == manifest['sha256']
    records = []
    for plan, raw, attempt in zip(schedule, stream.splitlines(), attempts, strict=True):
        r = json.loads(raw)
        assert raw == gzip.decompress((batch/(r['id']+'.json.gz')).read_bytes())
        assert digest(raw) == attempt['hash'] and r['split'] == 'train'
        assert r['id'] == plan['id'] == attempt['id'] and r['visitor'] == plan['visitor'] == attempt['visitor']
        assert r['planned'] == attempt['planned'] == len(plan['agenda'].split())
        assert r['completed'] == attempt['completed']
        if r['completed']:
            assert r['planned'] == attempt['acceptedTurns']
        else:
            assert r['rejection'] == attempt['rejection'] and r['rejection']['index'] == 1 + attempt['acceptedTurns']
        records.append(r)
    logs = {'requests':lines(batch/'requests.jsonl'), 'authors':lines(batch/(job['author']+'.author.jsonl'))}
    rater = json.loads((batch/(job['rater']+'.json')).read_bytes())
    calibration = json.loads((CAL/(rater['calibration']+'.json')).read_bytes())
    assert rater['options'] == calibration['options'] and rater['options']['model'] == 'gpt-6.2-sol'
    sol = {'ratings':job['rater'], **job.get('corrections', {})}
    assert len(set(sol.values())) == len(sol) == (1 if dry else 3)
    for task, key in sol.items():
        meta = json.loads((batch/(key+'.json')).read_bytes())
        assert meta['id'] == key and meta['upstream'] == 'openai-sol' and meta['calibration'] == rater['calibration']
        if task != 'ratings':
            assert meta['task'] == task and meta['code'] == job['files']['live6/judgments.mjs']
            assert meta['model'] == rater['options']['model']
        path = batch/(key+'.jsonl')
        logs[task] = lines(path) if path.exists() else []
    for rating in logs['ratings']:
        assert rating['example'] == int(rating['input'][0], 16) % 2
        if not rating.get('error'):
            assert rating['model'] == rater['options']['model']
            values = json.loads(rating['raw'])['observations']
            assert rating['scores'] == [[v['dimension'], decode(v, v['dimension'] in rating['positiveFirst']),
                                         v['word'], v['stated']] for v in values]
    payload = dict(job=job, records=records, attempts=attempts, schedule=schedule, facts=facts, logs=logs, dry=dry)
    proc = subprocess.run(['node', '--input-type=module', '-e', REPLAY], cwd=ROOT, input=json.dumps(payload),
                          stdout=subprocess.PIPE, text=True, check=True)
    sessions = json.loads(proc.stdout)
    corrections, attempts_by_turn = [], iter(logs['requests'])
    for session in sessions:
        for row in session['rows']:
            req = next(attempts_by_turn)
            row['rejected'] = req.get('rejected', [])
            if 'correction' in req:
                i = len(corrections)
                corrections.append(verify_correction(req, logs['withdrawal'][i], logs['replacement'][i],
                                                     session['reference'], row))
    complete = [s for s in sessions if s['completed']]
    discarded = [s for s in sessions if not s['completed']]
    checks = dict(planned=sum(len(s['correct']) for s in schedule),
                  reached=sum(bool(r.get('target') or r.get('unavailable')) for s in sessions for r in s['rows']),
                  rated=len(corrections), older=sum(c['older'] for c in corrections),
                  otherAxis=sum(c['otherAxis'] for c in corrections), mismatches=sum(c['mismatch'] for c in corrections),
                  committed=sum(c['committed'] for c in corrections),
                  rejected=dict(Counter(c['reason'] for c in corrections if c['reason'])), details=corrections)
    raw_hashes = {p.name:digest(p.read_bytes()) for p in sorted(batch.iterdir())
                  if p.is_file() and p.name.endswith(('.jsonl', '.json', '.gz'))}
    return dict(cohort=batch.name, split='train', policyDecisions=False, writer=job['model'], author=job['author'],
                reader=job['reader'], sol=rater['options']['model'], jobs=sol, files=job['files'],
                rawSHA256=raw_hashes, logs={k:len(v) for k,v in logs.items()}, planned=job['total'],
                unattempted=job['total']-len(logs['requests']), attempts=attempts, completed=len(complete),
                allAttempts=statistics(sessions, True), allCommitted=statistics(sessions),
                complete=statistics(complete), discardedPrefixes=statistics(discarded), corrections=checks)


if __name__ == '__main__':
    assert sys.argv[1:] in ([], ['--dry-run'], ['--check'])
    dry = '--dry-run' in sys.argv
    data = audit(dry)
    if dry:
        baseline = json.loads((SIM/'audits/live-v4/report.json').read_bytes())['complete']
        counts = data['complete']['counts']
        assert counts['proposals'] == baseline['statistics']['personal']['proposals'] == 80
        assert counts['disagree'] == baseline['statistics']['personal']['rejected']['disagree'] == 28
        assert counts['active'] == baseline['activeObservations'] == 46
        assert data['complete']['directions']['active']['low'] == 5
        print('Historical live-v4 baseline verified. No files written.')
    else:
        out = SIM/'audits/live-v6/report.json'
        raw = (json.dumps(data, indent=2, ensure_ascii=False)+'\n').encode()
        if '--check' in sys.argv:
            assert out.read_bytes() == raw
        else:
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(raw)
        print(out, digest(raw))
        print('Corrections', {k:v for k,v in data['corrections'].items() if k!='details'})
    print('Complete sessions', data['completed'], 'of', len(data['attempts']), data['complete'])
