// Training only. A writer may mark an aside. That delimiter is removed
// before the reader and has no representation in the model or the VM.
import {fingerprint} from '../rounds131/transaction.mjs'
import {message,coordinates} from '../rectangle108/transaction.mjs'
import assert from 'node:assert/strict'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {digest} from '../backward31/core.mjs'
import {teach} from '../clauses99/transaction.mjs'
import {validatePlan} from './verify.mjs'

const errorText=e=>String(e.message).split('\n')[0].slice(0,240)

async function acknowledge(active,state,step,reading,t){
  const tx=request(active,state,sentences(reading.syntax,reading.sourceOrder))
  verifyWorld(state,tx)
  const calls=step.calls,targets=[]
  assert.deepEqual(calls,[{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}])
  const expectedStart=digest([tx.enc.features,tx.enc.handles])
  Object.assign(t,{expectedStart,context:tx.enc.context,queries:[],calls,targets})
  const result=await tx.predict({begin:()=>enc=>{
    const call=calls[targets.length]??null
    targets.push(wireTarget(active.lib.config,enc,call))
    return call
  }})
  t.receipts=result.receipts
  assert(!result.error&&!result.partial&&!result.interrupted&&!result.changed)
  assert.deepEqual(result.calls,calls)
  assert.equal(result.decisions,calls.length+1)
  assert.equal(targets.at(-1)[1],0)
  assert.equal(t.receipts.length,1)
  assert(!t.receipts[0].issue&&!t.receipts[0].resolution)
  const done=await active.remember(result),after=done.session
  assert(!after.pending&&!after.back.length)
  assert.deepEqual(after.scene,state.scene)
  assert.equal(after.focus,state.focus)
  assert.equal(after.transcript.length,1)
  assert(!done.interviewQuestion&&done.presentation.text&&done.replySyntax)
  const afterDigest=digest(after.scene)
  assert.equal(afterDigest,step.effect)
  const [exchange]=after.transcript
  assert(exchange.request.length&&exchange.reply.length)
  t.result={...reading,scene:state.scene,focus:state.focus,expectedStart,calls,reply:done.presentation.text,
    replySyntax:done.replySyntax,afterDigest,exchange:digest(exchange)}
  t.verified=true
}

export async function audit(active,read,plan,say){
  validatePlan(plan)
  const {id,family:parent,key:program,kind,operation,orderCell,fold}=plan
  const r={id,parent,program,kind,operation,orderCell,fold,say,whole:{},verified:{whole:false,mentions:false,delivered:false}}
  let phase='message'
  try{
    const prompt=r.prompt=message(plan,say)
    if(prompt.spans.absent.length)throw Error('Missing assigned phrase in request')
    phase='reading'
    const reading=r.reading={say:prompt.text,...await read(prompt.text)}
    assert(reading.sourceOrder.length&&reading.syntax)
    r.mentions=coordinates(plan,reading,prompt)
    r.verified.mentions=r.mentions.complete
    r.verified.delivered=r.mentions.delivered
    const state=trainingSession(plan.scene,plan.focus)
    phase='fingerprint'
    const {enc}=request(active,state,sentences(reading.syntax,reading.sourceOrder))
    r.input=fingerprint(active.lib.config,enc)
    phase='execution'
    if(kind==='edit')await teach(active,state,plan.trail[0],reading,r.whole)
    else await acknowledge(active,state,plan.trail[0],reading,r.whole)
    assert.equal(r.whole.result.afterDigest,plan.trail[0].effect)
    assert(r.whole.verified)
    r.verified.whole=true
  }catch(e){
    if(phase==='fingerprint')throw e
    r.phase=phase
    r.error=r.whole.error=errorText(e)
  }
  return r
}
