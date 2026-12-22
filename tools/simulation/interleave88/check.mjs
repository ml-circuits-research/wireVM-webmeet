// Executor contract only. The fixtures supply the entire plan, including STOP.
// No policy is loaded or scored. Each reading is an archived SOP fragment.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {isDeepStrictEqual as same} from 'node:util'
import {openModel} from '../../../models/common/release.mjs'
import {presentedReply} from '../../../models/common/committed-replies.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request,evidence} from '../../../wireVMTools/common/inference.mjs'
import {activeMemory,openState,readState} from '../../../wireVMTools/common/state.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {control} from '../../../wireVMTools/common/vm.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {policy} from '../arms.mjs'

const bytes=name=>readFileSync(new URL(name,import.meta.url))
const read=name=>JSON.parse(bytes(name))
const sha=name=>createHash('sha256').update(bytes(name)).digest('hex')
const {prompt,readings}=read('readings.json')
const {board,facts,calls,cases}=read('plans.json')
const argv=process.argv.slice(2)
const option=argv[0]?.startsWith('--')?argv.shift():'--both'
assert(['--off','--on','--both'].includes(option)&&argv.length<=1,
  'Usage: node check.mjs [--off|--on|--both] [new-report.json]')
assert.equal(new Set(cases.map(c=>c.id)).size,cases.length)
const result={purpose:'Fixed executor checks',policyUsed:false,readerInvoked:false,
  hashes:Object.fromEntries(['check.mjs','readings.json','plans.json'].map(f=>[f,sha(f)])),runs:[]}
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const typed=(rows,type)=>rows.filter(w=>w.type===type)
const label=i=>'t'+(i+1)

// A fixture may refer only to the declared producer. Public batch IDs need
// not equal the joint turn's ordinal, especially after a profile operation.
async function replay(active,state,{input,plan},pastBatch){
  const syntax=input.flatMap(k=>sentences(readings[k].syntax))
  const tx=request(active,state,syntax)
  const question=state.interviewView?.questions.find(q=>!q.status)
  const selected=[]
  const replayed=await tx.predict({begin:()=>()=>{
    const step=plan[selected.length]
    if(!step)return null
    const call=structuredClone(calls[step])
    if(call.args.question==='@question')call.args.question=question.id
    if(call.args.batch==='@pastBatch')call.args.batch=pastBatch
    else if(call.args.batch?.startsWith('@')){
      const producer=plan.indexOf(call.args.batch.slice(1))
      assert(producer>=0&&producer<selected.length,'Invalid fixture dependency')
      const batch=tx.observations.find(w=>w.type==='knowledge.batch'&&get(w,'by')===label(producer))
      // A rejected lookup cannot grant a handle. Keep the attempted operation
      // visible in the negative control without borrowing another lookup.
      call.args.batch=batch?.id??'batch.unavailable.'+label(producer)
    }
    selected.push(call)
    return call
  }})
  assert.deepEqual(replayed.calls,selected)
  return replayed
}

async function setup(active,prior){
  const state=start(initial(board))
  if(!prior)return {state}
  const opening=prior==='question'?{input:['invite'],plan:['ask']}:{input:['cats'],plan:['findCats','getLegs']}
  const r=await replay(active,state,opening)
  assert(!r.error&&!r.partial&&r.session.index===2)
  assert.deepEqual(r.session.scene,state.scene)
  if(prior==='question'){
    const [q]=r.session.interviewView.questions
    assert.equal(q.axis,'lead')
    assert.equal(q.status,null)
    assert.equal(q.prompt,prompt)
    assert.equal(r.interviewQuestion,prompt)
    return {state:r.session}
  }
  assert.equal(prior,'pastBatch')
  assert.equal(typed(r.observations,'knowledge.answer').length,1)
  return {state:r.session,pastBatch:typed(r.observations,'knowledge.batch')[0].id}
}

function inspect(active,example,state,r,enabled){
  const {id,plan,issues=[],prior,legacy,atomic=false,reject=false}=example
  const problems=[]
  const check=(ok,why)=>{if(!ok)problems.push(why)}
  const rows=r.observations
  const s=r.session
  const profile=active.interview.snapshot(s.interview)
  const old=readState(active.host,openState(active.host,state))
  const now=readState(active.host,openState(active.host,s))
  const answers=typed(rows,'knowledge.answer')
  const batches=typed(rows,'knowledge.batch')
  const proofs=typed(rows,'knowledge.fact')
  const rawAnswers=answers.map(w=>({id:w.id,by:get(w,'by'),text:get(w,'text'),
    proofs:all(w,'proof').map(key=>{
      const fact=proofs.find(t=>t.id===key)
      return fact?{id:key,batch:get(fact,'batch'),field:get(fact,'field'),record:get(fact,'record'),
        source:all(fact,'source'),values:all(fact,'value')}:{missing:key}
    })}))
  const reply=r.error?undefined:presentedReply(r,{get,activeMemory,evidence,catalog:active.host.public})
  const report={id,legacy,atomic,prior,plan,calls:r.calls,decisions:r.decisions,error:r.error,partial:r.partial,
    response:r.response,visible:reply?.text,sources:reply?.sources,
    batches:batches.map(w=>({id:w.id,by:get(w,'by'),term:get(w,'term')})),answers:rawAnswers,
    receipts:r.receipts,issues:typed(rows,'host.rejection').map(w=>({at:w.id,issue:get(w,'issue')})),
    index:s.index,revision:s.scene.revision,undo:s.back.length,focus:s.focus,
    board:s.scene.objects.map(o=>[o.id,o.label,o.colour,o.size]),profile,problems}
  check(same(now.world,old.world)&&same(now.names,old.names)&&same(now.associations,old.associations),
    'The conversation memory changed')
  check(same(now.scene,s.scene)&&s.focus===now.focus&&same(now.pending,s.pending),'Scene and current graph disagree')
  check(same(state.scene,initial(board))&&state.back.length===0,'The input state was mutated')
  check(new Set(rows.map(w=>w.id)).size===rows.length,'Duplicate wire ID')
  if(reject){
    check(!!r.error&&s===state&&!reply,'Expected refusal without a commit')
    check(!answers.length||atomic,'A false handle produced evidence')
    if(enabled&&atomic){
      check(r.calls.length===plan.length,'Atomic failure happened before the last step')
      if(id==='atomic-unfinished')check(r.decisions===plan.length+1,'The unfinished lookup must fail at STOP')
    }
    return report
  }
  check(!r.error&&!r.interrupted,'Transaction did not commit normally')
  check(r.calls.length===plan.length&&r.decisions===plan.length+1,'Every step and STOP must execute')
  check(s.index===state.index+2,'One turn must advance the clock once')
  check(!!r.partial===!!issues.length,'Incorrect partial result')
  if(!atomic){
    const bad=r.receipts?.filter(t=>t.issue)??[]
    check(bad.length===issues.length,'Unexpected number of typed issues')
    for(const key of issues){
      const position=plan.indexOf(key)+1
      check(bad.some(t=>t.type===calls[key].type&&t.position===position&&t.issue),
        'Missing issue for '+key+' at '+position)
    }
  }

  // Expected changes are independent of the editor implementation.
  const expected=initial(board)
  let focus=''
  for(const step of plan){
    if(step==='paint'){expected.objects[0].colour='green';focus='obj1';expected.revision++}
    if(step==='size'){expected.objects[1].size='small';focus='obj2';expected.revision++}
  }
  check(same(s.scene,expected)&&focus===s.focus&&!s.pending,'Unexpected board, selection or pending state')
  check(!!r.changed===!!focus,'Incorrect change flag')
  check(s.back.length===Number(!!focus)&&!s.forward.length,'Unexpected undo history')
  if(focus&&s.back.length)check(same(control(s,'undo').scene,{...initial(board),revision:expected.revision+1}),
    'A single undo must restore the board')
  const effects=typed(rows,'draw.result').filter(w=>get(w,'status')==='changed')
  check(effects.length===expected.revision,'Wrong number of published edits')
  for(const step of ['paint','size'])if(plan.includes(step))
    check(effects.some(w=>get(w,'by')===label(plan.indexOf(step))),'Missing edit receipt for '+step)

  const wanted=Object.values(facts).filter(f=>plan.includes(f.answer))
  check(answers.length===wanted.length,'Wrong number of catalog answers')
  check(batches.length===Object.values(facts).filter(f=>plan.includes(f.find)).length,'Wrong number of published batches')
  for(const f of wanted){
    const first=plan.indexOf(f.find),last=plan.indexOf(f.answer)
    const batch=batches.find(w=>get(w,'by')===label(first))
    const answer=rawAnswers.find(w=>w.by===label(last))
    const description=' for '+f.question
    check(!!batch&&r.calls[last]?.args.batch===batch.id,'Wrong batch pointer'+description)
    check(!!answer&&!!batch&&answer.proofs.length>0&&answer.proofs.every(p=>
      p.batch===batch.id&&p.field===calls[f.answer].args.field&&p.record===f.record&&
      p.source.includes(f.source)&&p.values.includes(f.value)),'Unverified evidence'+description)
    check(answer?.text===f.value+' ['+f.source+']','Incorrect fact'+description)
    check(answer&&r.response?.includes(answer.text)&&reply?.text.includes(f.value),'Missing reply'+description)
    check(reply?.sources.some(source=>source.includes(f.record)&&source.includes(f.source)),'Missing citation'+description)
  }
  if(!wanted.length)check(!reply?.knowledge,'A lookup alone cannot supply an answer')

  if(plan.includes('close')){
    const [q,next]=profile.questions
    const [obs]=profile.observations
    check(q?.status==='answered'&&q.id===state.interviewView.questions[0].id,'Wrong profile question closed')
    check(profile.observations.length===1&&obs.axis==='lead'&&obs.turn===2&&obs.score===5&&
      obs.basis==='inferred'&&profile.axes.lead===5,'Missing or unexpected profile score')
    check(!!obs?.answer&&get(s.interview.get(obs.answer),'question')===q?.id,'Score not linked to the answer')
    check(profile.questions.length===1+Number(plan.includes('ask')),'Incorrect follow-up count')
    if(plan.includes('ask'))check(next?.status===null&&next.prompt===r.interviewQuestion&&
      reply?.text.endsWith(next.prompt),'Follow-up question lost')
  }else check(same(profile,active.interview.snapshot(state.interview)),'Profile changed without a request')
  return report
}

async function collect(enabled){
  const modes=new Map(),examples=[]
  for(const entry of cases){
    try{
      const partial=!entry.atomic
      if(!modes.has(partial)){
        const host={...runtime.host,partialResults:partial,discussionFocus:true,composeKnowledge:enabled}
        modes.set(partial,await policy({...runtime,host},'frozen'))
      }
      const active=modes.get(partial)
      const {state,pastBatch}=await setup(active,entry.prior)
      const r=await replay(active,state,entry,pastBatch)
      const observation=inspect(active,entry,state,r,enabled)
      const supported=enabled||entry.legacy==='supported'
      observation.expected=supported?'satisfy contract':'legacy limitation'
      observation.ok=supported?!observation.problems.length:
        !!observation.problems.length&&!!(r.error||r.partial)
      examples.push(observation)
    }catch(e){
      examples.push({id:entry.id,ok:false,runnerError:e.stack})
    }
  }
  const failed=examples.filter(r=>!r.ok).map(r=>r.id)
  const unsupported=examples.filter(r=>r.ok&&r.expected==='legacy limitation').map(r=>r.id)
  const summary={composeKnowledge:enabled,checked:examples.length,unsupported,failed}
  result.runs.push({summary,examples})
  if(failed.length)process.exitCode=1
}

try{
  if(option!=='--on')await collect(false)
  if(option!=='--off')await collect(true)
}finally{await runtime.lib.close()}
const body=JSON.stringify(result,null,2)+'\n'
if(argv.length){
  writeFileSync(argv[0],body,{flag:'wx'})
  console.log(JSON.stringify(result.runs.map(r=>r.summary)))
}else process.stdout.write(body)
