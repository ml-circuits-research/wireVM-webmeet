// Offline training only. No policy, reader, writer or rater predictions.
// INPUT.jsonl: one {visitor:"table-001",answers:[{id,question,reply,syntax,
// ratings:[[axis,score,word,stated]],complete},...]} per training visitor.
// syntax is the public rVSS candidate.sop string (or null on reader failure).
// node tools/simulation/tables/replay.mjs INPUT.jsonl NEW_OUTPUT_DIR [wireVSS|toolVSS]
// node tools/simulation/tables/replay.mjs --smoke
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createWriteStream} from 'node:fs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {pipeline} from 'node:stream/promises'
import {createGzip,gunzipSync} from 'node:zlib'
import {dataset,openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {inspectReply} from '../../../models/profiling/interview.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {dump} from '../../../wireVMTools/common/state.mjs'
import {get,serialize} from '../../../wireVMTools/common/wires.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {ask,propose} from '../../interview/observations.mjs'
import {policy} from '../arms.mjs'

const {bank}=policyConfig
const axes=new Map(bank.map(a=>[a.id,a]))
assert.equal(axes.size,54)
const seed=731,caps=[7,10,13,16,20],positions=4096
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const hash=obj=>digest(JSON.stringify(obj))
const sop=rows=>rows.map(serialize)
const snapshot=(active,state)=>({editor:dump(active.host,state),profile:state.interview.toSOP(),
  history:(state.interviewHistory??[]).map(sop)})
const shuffled=key=>bank.map(a=>[hash([seed,key,a.id]),a]).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,a])=>a)
const starters=shuffled('opening')

// The question tool alone sees this order. It breaks exact ties after ranking
// the full bank. Never change the order inside a session or skip a follow-up.
function schedule(visitor,n,pending,retry){
  const index=Number(visitor.slice(6))-1
  const first=retry??(n===0?starters[index%bank.length].id:null)
  const rank=a=>a.id===first?0:pending.has(a.id)?1:2
  const available=shuffled([visitor,n]).sort((a,b)=>rank(a)-rank(b))
  assert(pending.has(available[0].id))
  return {available,cap:caps[(index+n)%caps.length]}
}

function checkTable(visitor,answers){
  assert.equal(visitor.split,'train')
  assert.match(visitor.id,/^table-\d{3}$/)
  assert(Number(visitor.id.slice(6))>0)
  for(const [id,value] of Object.entries(visitor.reference))assert(axes.has(id)&&[1,2,4,5].includes(value))
  const table=new Map(answers.map(a=>[a.id,a]))
  assert.equal(table.size,answers.length,'Duplicate answer id')
  assert.equal(table.size,bank.length,'Supply a row with null syntax for each unavailable answer')
  for(const {id,question} of bank)assert.equal(table.get(id)?.question,question,'Wrong question for '+id)
  return table
}

function labels(row,reference){
  assert(Array.isArray(row.ratings)&&typeof row.inputComplete==='boolean')
  for(const [id,score,word,stated] of row.ratings){
    assert(axes.has(id)&&[1,2,4,5].includes(score)&&typeof word==='string'&&typeof stated==='boolean',
      'Malformed confirmed rating')
  }
  // Confirmed ratings are the sole source of calls. An assigned direction
  // can reject a contradictory rating but can never add a missing label.
  const confirmed=Object.fromEntries(row.ratings.map(([id,score])=>[id,score]))
  const {calls,rejected}=propose(row.open,row.index,row.syntax,{...confirmed,...reference},row.ratings)
  row.rejected=rejected
  row.complete=row.inputComplete&&!rejected.length
  row.missingPrimary=Object.hasOwn(reference,row.open.axis)&&!calls.some(c=>c.args.axis==='axis.'+row.open.axis)
  return calls
}

function verify(previous,result,row){
  const {session:state}=result
  assert.deepEqual(state.scene,previous.scene)
  assert.equal(state.index,previous.index+2)
  const {questions,observations}=state.interviewView
  assert.equal(questions.length,row.index+1)
  assert.deepEqual(questions.at(-2),{...row.open,status:'answered'})
  const next=questions.at(-1)
  assert(next.status===null&&next.turn===row.index&&next.prompt===axes.get(next.axis).question)
  assert.equal(new Set(questions.map(q=>q.axis)).size,questions.length)
  assert.equal(result.interviewQuestion,next.prompt)
  assert.equal(result.response,next.prompt)
  assert.equal(state.interviewHistory.length,row.index)
  const answers=state.interview.select('profile.answer',{question:row.open.id})
  assert.equal(answers.length,1)
  assert.deepEqual(observations.filter(o=>o.turn<row.index),previous.interviewView.observations)
  const added=observations.filter(o=>o.turn===row.index)
  const expected=row.steps.slice(1,-1).map(({call:{type,args}})=>[
    args.axis,args.score,type==='tool.profile-observe'?'stated':'inferred',args.source??null,answers[0].id])
  assert.deepEqual(added.map(o=>['axis.'+o.axis,'score.'+o.score,o.basis,
    o.source?'source.'+row.index+'.'+o.source:null,o.answer]),expected)
}

async function apply(active,state,row,reference){
  if(typeof row.syntax!=='string'||!row.syntax.trim())throw Error('Missing prepared syntax')
  assert(typeof row.say==='string'&&row.say.trim(),'Missing reply')
  const tx=request(active,state,sentences(row.syntax))
  const config=active.lib.config
  row.visible={state:sop(tx.stateWires),input:sop(tx.inputWires),markers:sop(tx.markers)}
  row.memory=tx.enc.worldCount
  row.start=tx.enc.features.length
  row.visibleExchanges=tx.markers.filter(w=>w.type==='profile.exchange').length
  assert(tx.markers.some(w=>w.type==='profile.open-reading'&&get(w,'question')===row.open.id))
  function measure(){
    row.positions=tx.enc.features.length
    if(row.positions>positions)throw Error('Position budget exceeded')
  }
  measure()
  for(const call of labels(row,reference)){
    const step={at:row.positions,call}
    row.steps.push(step)
    step.target=wireTarget(config,tx.enc,call)
    const at=tx.observations.length
    await tx.step(call)
    step.outputs=sop(tx.observations.slice(at))
    measure()
    assert.equal(row.positions,step.at+step.outputs.length+1)
  }
  row.stop=wireTarget(config,tx.enc,null)
  const result=tx.finish()
  verify(state,result,row)
  row.response=result.response
  row.after=hash(snapshot(active,result.session))
  return result.session
}

const histogram=values=>Object.fromEntries(Object.entries(Object.groupBy(values,x=>x)).map(([k,v])=>[k,v.length]))
function lengths(sizes){
  const fraction=k=>sizes.length?sizes.filter(n=>n>k).length/sizes.length:null
  return {sessions:sizes.length,lengths:histogram(sizes),over5:fraction(5),over10:fraction(10),
    turnsOver5:sizes.reduce((n,x)=>n+Math.max(0,x-5),0),turnsOver10:sizes.reduce((n,x)=>n+Math.max(0,x-10),0)}
}

// A rejected turn is never committed. Its entire partial trace stays in
// attempts. Any verified prefix remains an ordinary replayable pack.
export async function replayVisitor(runtime,visitor,answers,{onSession}={}){
  const table=checkTable(visitor,answers),pending=new Set(axes.keys())
  const sessions=[],attempts=[]
  let retry=null
  while(pending.size){
    const n=attempts.length
    const {available,cap}=schedule(visitor.id,n,pending,retry)
    retry=null
    const active=await policy(runtime,'frozen',available)
    const {interview:tools,lib:{config}}=active
    assert.equal(config.positions,positions)
    const {world}=tools.execute(tools.initial,0,[],[ask])
    let state={...start(initial([])),interview:world,interviewView:tools.snapshot(world)}
    const opening=state.interviewView.questions[0].axis
    assert.equal(opening,available[0].id)
    const source=visitor.id+'-'+String(n+1).padStart(2,'0')
    const pack={visitor:visitor.id,split:'train',source,seed:available.map(a=>a.id),policy:config.dataset,
      mode:runtime.lib.config.dataset,initial:snapshot(active,state),turns:[],accepted:false}
    const log={source,opening,cap,seed:pack.seed}
    while(true){
      const open=state.interviewView.questions.at(-1)
      assert(open.status===null&&open.prompt===table.get(open.axis)?.question)
      log.pending=open
      if(!pending.size){log.end='covered';break}
      if(!pending.has(open.axis)){log.end='repeat';break}
      if(pack.turns.length===cap){log.end='cap';break}
      const answer=table.get(open.axis)
      const row={index:pack.turns.length+1,open,say:answer.reply,syntax:answer.syntax,edits:[],
        label:hash([open.prompt,answer.reply]),ratings:answer.ratings,inputComplete:answer.complete,
        before:pack.turns.at(-1)?.after??hash(pack.initial),steps:[]}
      try{
        state=await apply(active,state,row,visitor.reference)
      }catch(error){
        const capacity=/position budget|working memory/i.test(error.message)
        log.end=capacity?'capacity':!row.syntax?'unavailable':'rejected'
        log.failure={error:error.message,answer,row,retry:capacity&&row.index>1}
        if(log.failure.retry)retry=open.axis
        else pending.delete(open.axis)
        break
      }
      pending.delete(open.axis)
      pack.turns.push(row)
    }
    log.turns=pack.turns.length
    if(log.turns){
      pack.final=snapshot(active,state)
      assert.equal(hash(pack.final),pack.turns.at(-1).after)
      pack.accepted=true
      sessions.push(pack)
      if(onSession)await onSession(pack)
    }
    attempts.push(log)
    assert(attempts.length<=bank.length)
  }
  const turns=sessions.flatMap(s=>s.turns)
  const failed=attempts.filter(a=>a.failure&&!a.failure.retry)
  assert.equal(turns.length+failed.length,bank.length)
  assert.equal(new Set([...turns.map(t=>t.open.axis),...failed.map(a=>a.pending.axis)]).size,bank.length)
  const summary={visitor:visitor.id,opening:attempts[0].opening,...lengths(sessions.map(s=>s.turns.length)),
    ends:histogram(attempts.map(a=>a.end)),turns:turns.length,failed:failed.length,
    complete:turns.filter(t=>t.complete).length,missingPrimary:turns.filter(t=>t.missingPrimary).length,
    labelRejections:histogram(turns.flatMap(t=>t.rejected.map(r=>r.reason))),
    observations:turns.reduce((n,t)=>n+t.steps.length-2,0),empty:turns.filter(t=>t.steps.length===2).length,
    maxPositions:Math.max(0,...turns.map(t=>t.positions)),truncated:turns.filter(t=>t.visibleExchanges<t.index-1).length}
  return {sessions,attempts,summary}
}

const home=join(dataset,'datasets/common/simulation')
const rows=bytes=>bytes.toString().trim().split('\n').map(JSON.parse)
async function collect(runtime,input,out,mode,roster,rosterHash){
  const bytes=await readFile(input)
  const records=rows(bytes)
  assert.equal(new Set(records.map(r=>r.visitor)).size,records.length)
  for(const r of records){
    assert(!r.split||r.split==='train')
    checkTable(roster.get(r.visitor),r.answers)
  }
  await mkdir(out)
  const reports=[],visitors=[],sha=createHash('sha256'),logs=createHash('sha256')
  async function* generate(){
    for(const record of records){
      const {sessions,summary,attempts}=await replayVisitor(runtime,roster.get(record.visitor),record.answers)
      visitors.push(summary)
      const lines=attempts.map(x=>JSON.stringify(x)+'\n').join('')
      logs.update(lines)
      await writeFile(join(out,'attempts.jsonl'),lines,{flag:'a'})
      for(const s of sessions){
        const line=JSON.stringify(s)
        reports.push({visitor:s.visitor,source:s.source,accepted:true,hash:digest(line),turns:s.turns.length})
        sha.update(line+'\n')
        yield line+'\n'
      }
    }
  }
  await pipeline(generate(),createGzip(),createWriteStream(join(out,'records.jsonl.gz'),{flags:'wx'}))
  const total=k=>visitors.reduce((n,v)=>n+v[k],0)
  const summary={visitors:visitors.length,...lengths(reports.map(r=>r.turns)),turns:total('turns'),
    failed:total('failed'),complete:total('complete'),observations:total('observations'),empty:total('empty'),
    missingPrimary:total('missingPrimary'),truncated:total('truncated'),
    maxPositions:Math.max(...visitors.map(v=>v.maxPositions)),
    labelRejections:visitors.reduce((n,v)=>n+Object.values(v.labelRejections).reduce((a,b)=>a+b,0),0),
    failedCitations:visitors.reduce((n,v)=>n+(v.labelRejections.missingExactWire??0),0),
    repeats:visitors.reduce((n,v)=>n+(v.ends.repeat??0),0),openings:histogram(visitors.map(v=>v.opening))}
  const manifest={source:'tables-v1',split:'train',policyDecisions:false,mode,arm:'frozen',seed,caps,positions,
    roster:rosterHash,input:digest(bytes),code:digest(await readFile(import.meta.filename)),bank:hash(bank),
    sha256:sha.digest('hex'),attempts:logs.digest('hex'),summary,visitors,reports}
  await writeFile(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify(summary))
}

// One structural fixture only, never saved. Cycle the already-read syntax
// from one training interview to exercise both call types and failure paths.
async function smoke(runtime,visitor){
  const raw=gunzipSync(await readFile(join(home,'batches/profile-v1/records.jsonl.gz')))
  const sample=JSON.parse(raw.toString().split('\n',1)[0])
  assert(sample.accepted&&sample.split==='train')
  const answers=bank.map(({id,question},i)=>{
    const {say,syntax}=sample.turns[i%sample.turns.length]
    const word=inspectReply(sentences(syntax),1).syntax.flatMap(w=>w.slots).find(s=>s[1]==='str')[2]
    const score=visitor.reference[id]
    const ratings=score?[[id,score,i%2?'':word,i%2===0]]:[]
    return {id,question,reply:say,syntax,ratings,complete:true}
  })
  const last=answers.findLast(a=>a.ratings.length)
  last.ratings[0][2]='__invalid_citation__'
  last.ratings[0][3]=true
  answers.findLast(a=>!a.ratings.length).syntax=null
  const {summary,sessions}=await replayVisitor(runtime,visitor,answers)
  console.log(JSON.stringify(summary))
  assert.equal(summary.turns,53)
  assert.equal(summary.complete,52)
  assert.equal(summary.labelRejections.missingExactWire,1)
  assert(summary.over10>0)
  assert.equal(summary.observations,Object.keys(visitor.reference).length-1)
  for(const type of ['tool.profile-observe','tool.profile-infer']){
    assert(sessions.some(s=>s.turns.some(t=>t.steps.some(u=>u.call.type===type))))
  }
}

if(import.meta.main){
  const [input,out,mode='wireVSS']=process.argv.slice(2)
  assert((input==='--smoke'?!out:input&&out)&&['wireVSS','toolVSS'].includes(mode))
  const bytes=await readFile(join(home,'authors/tables-v1/roster.jsonl'))
  assert.equal(digest(bytes),'46d56076307dee36feb6984dd84e0dc43ba8e9da25e3ecb4daaad657c5de5e6d')
  const roster=new Map(rows(bytes).map(v=>[v.id,v]))
  const {runtime}=await openModel(mode,{weights:false,observer:'typed'})
  try{
    if(input==='--smoke')await smoke(runtime,roster.get('table-001'))
    else await collect(runtime,input,out,mode,roster,digest(bytes))
  }
  finally{await runtime.lib.close()}
}
