// Self-contained rehearsal controls only. Verify the archived plain and pending
// views, keeping every previous drawing instruction and the actual bank question.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createInterface} from 'node:readline'
import {openModel} from '../../../models/common/release.mjs'
import {pair,translator,sentences,decode} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {begin,parseProgram} from '../../../wireVMTools/common/vm.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {withInitialQuestion,initialLength} from '../connections86/context.mjs'
import {aligned,readReply,readerId,close} from '../contrasts74/reader.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
const archived={...runtime.host,sourceOrder:false,nominalSpans:true}
const convert=translator(runtime.lib)
Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,partialResults:true,discussionFocus:true})
const bank=[...policyConfig.bank]
const active=exchangeProjection(await policy(runtime,'frozen',bank),'input4',readReply)
const fingerprint=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const profile=s=>(s.interview??active.interview.initial).toSOP()
function board(legacy,live,when){
  const {layout,...before}=legacy.scene
  const {layout:actual,...after}=live.scene
  assert(actual,'Missing live layout')
  if(layout)assert.deepEqual(actual,layout,'Different archived layout '+when)
  assert.deepEqual(after,before,'Different drawing or coordinates '+when)
  assert.equal(live.focus,legacy.focus,'Different focus '+when)
  assert.deepEqual(live.pending,legacy.pending,'Different pending drawing '+when)
}

async function check(input){
  const {session,turn,index,original,question,withPrompt,labels,operations}=input
  const audit={session,turn,index,original,withPrompt,question,labels,operations,
    reader:readerId,proof:[],status:'unverified',phase:'archive'}
  try{
    const refs=[]
    const old=pair(archived,runtime.lib,convert,input.steps.map(t=>t.source),({row,current,translated})=>{
      assert(row.split==='train')
      const expected=begin(archived,decode,current,sentences(row.syntax))
      for(const call of parseProgram(row.calls))expected.step(call)
      refs.push({current,translated,after:expected.finish().session})
    })
    assert(!old.failed&&refs.length===turn+1,'Could not reproduce legacy trajectory')
    const first=refs[0].current
    assert(!first.index&&!first.back.length&&!first.forward.length&&!first.pending,'Requires an earlier world')
    let state=trainingSession(first.scene,first.focus)
    const entry=withPrompt?policyConfig.bank[question]:null
    bank.splice(0,bank.length,...policyConfig.bank.filter(q=>q===entry),...policyConfig.bank.filter(q=>q!==entry))
    if(entry){
      const {syntax,prompt}=policyConfig.questions.readings.find(v=>v.id===entry.id)
      audit.initialQuestion={axis:entry.id,syntax,prompt}
      state=withInitialQuestion(active,state,audit.initialQuestion)
    }
    const before=profile(state)
    for(const [i,step] of input.steps.entries()){
      const {current,translated,after}=refs[i]
      audit.phase='context'
      board(current,state,'before')
      const calls=step.calls??translated
      if(step.scheduled){
        assert.equal(fingerprint(translated),step.before,'Legacy call hash')
        assert.equal(fingerprint(calls),step.labels,'Scheduled call hash')
      }
      assert(calls.every(c=>c.type.startsWith('tool.draw-')),'Non-drawing context')
      const record={turn:i,labels:fingerprint(calls),scheduled:step.scheduled,oldReply:step.priorReply,
        oldSyntax:fingerprint(step.source.syntax),message:fingerprint(step.source.text)}
      audit.proof.push(record)
      audit.phase='reader'
      const {syntax,sourceOrder}=await aligned(step.source.text)
      record.syntax=fingerprint(syntax)
      record.order=fingerprint(sourceOrder)
      const tx=request(active,state,sentences(syntax,sourceOrder))
      verifyWorld(state,tx,initialLength(active,state))
      record.context=tx.enc.context
      if(i===turn)assert.deepEqual(tx.enc.context.turns,input.roles,'Missing speaker history')
      audit.phase='pointer'
      const targets=record.targets=[]
      const result=await tx.predict({begin:()=>enc=>{
        const call=calls[targets.length]??null
        targets.push(wireTarget(active.lib.config,enc,call))
        return structuredClone(call)
      }})
      record.receipts=result.receipts
      audit.phase='effect'
      if(result.error||result.partial||result.interrupted)throw Error(result.error||result.interrupted||'Incomplete transaction')
      assert.deepEqual(result.calls,calls,'Changed teaching calls')
      assert(result.receipts.length===calls.length&&result.receipts.every(r=>!r.issue&&!r.resolution),'Unexpected receipt')
      assert.equal(result.decisions,calls.length+1)
      assert.equal(targets.at(-1)[1],0)
      board(after,result.session,'after')
      audit.phase='history'
      const done=await active.remember(result)
      const exchange=done.session.transcript.at(-1)
      assert(exchange.request.length&&exchange.reply.length,'Incomplete exchange')
      assert.equal(profile(done.session),before,'Changed profile or question')
      state=done.session
      record.reply=done.presentation.text
      record.changedReply=record.oldReply!==record.reply
      record.replySyntax=fingerprint(done.replySyntax)
      record.exchange=fingerprint(exchange)
      record.effect=fingerprint(state.scene)
      record.focus=state.focus
      record.verified=true
    }
    assert.equal(audit.proof.at(-1).labels,labels)
    audit.unchangedProfile=profile(state)===before
    audit.status='verified'
    audit.phase='done'
  }catch(e){
    audit.status=audit.phase
    audit.error=String(e.message).split('\n')[0].slice(0,200)
  }
  return audit
}
try{
  for await(const line of createInterface({input:process.stdin}))
    process.stdout.write(JSON.stringify(await check(JSON.parse(line)))+'\n')
}finally{await runtime.lib.close();await close()}
