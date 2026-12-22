// Deterministic archive assembly from pworker receipts. Never read evaluation wording.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {data,ledger,read,lines,scenes,hash,digest,save,writeRows,menu,menuPath} from './plans.mjs'

const jobs=read(join(ledger,'jobs.json'))
const archive=(file,records)=>save(join(data,file),gzipSync(records.map(r=>JSON.stringify(r)).join('\n')+'\n'))
const proof=lines(join(data,'proof-a.jsonl'))
const selected=new Map()
const receipts=[]
const rounds=[]
for(const {round} of jobs.rounds){
  const record=read(join(ledger,'replay-'+round+'.json'))
  const campaign='facts'+round+'38'
  const base=join(data,'../backward31/subscription',campaign)
  const path=join(data,'attempts-'+round+'.jsonl.gz')
  assert.equal(record.typedProof,hash(join(data,'proof-a.jsonl')))
  assert.equal(record.inputs,hash(join(base,'inputs.jsonl')))
  for(const src of record.authors)assert.equal(src.sha256,hash(join(base,'part-'+src.i+'.jsonl')))
  assert.equal(record.attempts,hash(path))
  const all=gunzipSync(readFileSync(path)).toString().trimEnd().split('\n').map(JSON.parse)
  assert.equal(all.length,record.complete+record.incomplete.length)
  rounds.push({round,campaign,packets:record.authors.length,attempts:record.attempts,
    tried:all.length,successful:record.complete,failed:record.incomplete.length,
    messages:read(join(base,'protocol.json')).turns})
  for(const attempt of all){
    const take=attempt.complete&&!selected.has(attempt.id)
    receipts.push({round,id:attempt.id,complete:attempt.complete,selected:take,
      split:attempt.split,turnsReplayed:attempt.turns.length,error:attempt.turns.at(-1)?.error})
    if(take)selected.set(attempt.id,attempt)
  }
}
assert.equal(selected.size,scenes.length)
const files={train:[],development:[]}
const intents=new Map(),operations=new Map(),shapes=new Map()
const surfaces={train:new Set(),development:new Set()}
const parentSignatures={train:new Set(),development:new Set()}
const methods=new Map()
const counts=new Map()
const planKey=calls=>{
  const refs=new Map()
  return calls.map(c=>[c.type,Object.entries(c.args).map(([k,v])=>{
    if(v.startsWith('literal.')){
      if(!refs.has(v))refs.set(v,refs.size)
      return [k,'literal'+refs.get(v)]
    }
    return [k,v]
  })])
}
for(const op of menu.operations){
  if(!['tool.dialog-','tool.frame-','tool.identity-'].some(p=>op.op.startsWith(p)))continue
  operations.set(op.op,{op:op.op,enabled:!op.error,train:0,development:0})
}
for(const [i,planned] of scenes.entries()){
  const s=selected.get(planned.id)
  assert.equal(s.id,proof[i].id)
  assert.equal(s.split,planned.split)
  assert.equal(s.turns.length,planned.turns.length)
  assert(s.complete&&s.policy==='none'&&s.decisions===0)
  const history=[]
  const signature=digest(s.turns.map(t=>planKey(t.calls)))
  parentSignatures[s.split].add(signature)
  for(const [turn,t] of s.turns.entries()){
    assert.equal(t.id,planned.id+'.'+(turn+1))
    assert.equal(t.turn,turn)
    for(const k of ['before','after','calls','reply','replySyntax','state'])
      assert.deepEqual(t[k],proof[i].steps[turn][k])
    assert.equal(digest(t.initialSOP),t.before)
    assert.equal(digest(t.afterSOP),t.after)
    if(turn)assert.equal(s.turns[turn-1].after,t.before)
    assert.equal(t.targets.length,t.calls.length+1)
    assert.equal(t.targets.at(-1)[1],0)
    assert.equal(t.context.turns.length,2*turn)
    assert(t.replySyntax&&t.syntax&&t.exchange.reply.length&&t.exchange.request.length)
    for(const c of t.calls){
      assert(operations.get(c.type)?.enabled)
      operations.get(c.type)[s.split]++
      for(const [slot,v] of Object.entries(c.args)){
        const source=v.startsWith('literal.')?'current literal':menu.constants.some(k=>k.id===v)?v:
          v==='user'?'current turn':'earlier result'
        const key=[c.type,slot,source].join('\t')
        if(!counts.has(key))counts.set(key,{operation:c.type,slot,source,train:0,development:0})
        counts.get(key)[s.split]++
      }
    }
    const tag=s.plan+'.'+(turn+1)
    const key=JSON.stringify(planKey(t.calls))
    if(!methods.has(key))methods.set(key,{pattern:JSON.parse(key),train:[],development:[]})
    methods.get(key)[s.split].push({id:t.id,shape:t.shape})
    if(!intents.has(tag))intents.set(tag,{tag,split:s.split,examples:[]})
    const normalized=t.say.trim().split(/\s+/u).join(' ').toLowerCase()
    surfaces[s.split].add(normalized)
    intents.get(tag).examples.push({id:t.id,shape:t.shape,plan:digest(key),surface:digest(normalized)})
    const message={id:t.id,turn,scene:t.scene,focus:t.focus,initialSOP:t.initialSOP,
      beforeFacts:t.beforeFacts,say:t.say,syntax:t.syntax,calls:t.calls,after:t.afterScene,
      afterSOP:t.afterSOP,afterFacts:t.state,reply:t.reply,replySyntax:t.replySyntax}
    const row={...message,history:[...history],parent:s.parent,plan:s.plan,planSignature:signature,
      split:s.split,writer:t.receipt.model,receipt:t.receipt,readerHash:s.readerHash,menu:s.menu,
      policy:'none',decisions:0,validation:'executor-only',context:t.context,targets:t.targets,exchange:t.exchange,
      shape:t.shape,source:{round:s.round,attempt:s.id,turn}}
    files[s.split].push(row)
    history.push(message)
  }
}
const sequences=[...methods.values()].map(q=>({...q,
  trainShapes:new Set(q.train.map(t=>t.shape)).size,
  developmentShapes:new Set(q.development.map(t=>t.shape)).size}))
const shapeLedger=[...intents.values()].map(r=>({...r,shapes:new Set(r.examples.map(s=>s.shape)).size,
  uniquePhrasings:new Set(r.examples.map(s=>s.surface)).size,programs:new Set(r.examples.map(s=>s.plan)).size}))
assert(shapeLedger.every(r=>r.examples.length===8))
const overlap=sets=>[...sets.development].filter(x=>sets.train.has(x))
const report={campaign:'factsPlans38',modelPredictions:0,splitBy:'whole conversation plan family',
  validation:'SOP reading, typed pointer reachability, executor, committed reply and state only',
  semanticValidation:'No second reader or independent intent adjudication',
  developmentPlan:'nested',menu:hash(menuPath),typedProof:hash(join(data,'proof-a.jsonl')),
  jobs:hash(join(ledger,'jobs.json')),rounds,operations:[...operations.values()],
  exactMessageOverlap:overlap(surfaces).map(x=>digest(x)),trajectoryOverlap:overlap(parentSignatures),
  splits:Object.fromEntries(Object.entries(files).map(([k,v])=>[k,{
    conversations:new Set(v.map(r=>r.parent)).size,turns:v.length,
    planFamilies:new Set(v.map(r=>r.plan)).size,
    uniqueTrajectorySignatures:parentSignatures[k].size,
    individualTurnProgramSignatures:sequences.filter(r=>r[k].length).length,
    sharedTurnPrograms:sequences.filter(r=>r.train.length&&r.development.length).length,
    uniqueNormalizedMessages:surfaces[k].size,withEarlierReply:v.filter(r=>r.history.length).length,
    maxHistory:Math.max(...v.map(r=>r.history.length)),maxCalls:Math.max(...v.map(r=>r.calls.length)),
    maxPositions:Math.max(...v.map(r=>r.targets.at(-1)[0]+1)),
    syntaxShapeHistogram:shapeLedger.filter(r=>r.split===k).reduce((a,r)=>{
      a[r.shapes]=(a[r.shapes]??0)+1
      return a
    },{}),
  }])),files:{}}
assert(!report.trajectoryOverlap.length)
archive('accepted.jsonl.gz',files.train)
archive('development.jsonl.gz',files.development)
writeRows(join(data,'selection.jsonl'),receipts)
writeRows(join(ledger,'argument-sources.jsonl'),[...counts.values()])
writeRows(join(ledger,'variation.jsonl'),shapeLedger)
writeRows(join(ledger,'programs.jsonl'),sequences)
for(const file of ['plans.jsonl','probes.jsonl','selection.jsonl','accepted.jsonl.gz','development.jsonl.gz']){
  report.files[file]=hash(join(data,file))
}
save(join(data,'manifest.json'),JSON.stringify(report,null,2)+'\n')
console.log(report.splits,report.operations,report.exactMessageOverlap.length)
