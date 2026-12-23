// Training only. A writer may mark an aside. That delimiter is removed
// before the reader and has no representation in the model or the VM.
import assert from 'node:assert/strict'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {digest} from '../backward31/core.mjs'
import {alignment} from '../count104/transaction.mjs'
import {compareSpans} from '../pairs96/mentions.mjs'
import {teach} from '../clauses99/transaction.mjs'
import {validatePlan} from './verify.mjs'

const errorText=e=>String(e.message).split('\n')[0].slice(0,240)

export function message(plan,say){
  if(typeof say!=='string'||!say.trim())throw Error('Missing writer message')
  const parts=say.split('|||').map(x=>x.trim())
  if(parts.length>2||parts.some(x=>!x||x.includes('||')))throw Error('Malformed aside separator')
  const spans=compareSpans(parts.at(-1),plan.mention)
  const overlaps=parts.length>1?plan.mention.filter(x=>!compareSpans(parts[0],[x]).absent.length):[]
  return {text:parts.join(' '),aside:parts.length>1,spans,overlaps}
}

// Require the assigned phrases in the actual request. An unexpected order
// remains visible in the receipt. It cannot be silently called value-first.
export function coordinates(plan,reading,prompt){
  const {items,complete}=alignment(reading.sourceOrder,plan.mention.map((surface,i)=>({goal:0,role:
    plan.orderCell[0]==='V'?(i?'subject':'value'):(i?'value':'subject'),surface})))
  const unique=items.every(x=>x.matches.length===1)
  const first=items[0].matches[0],second=items[1].matches[0]
  const inverse=unique&&first.start>second.end
  const order=unique&&complete?plan.orderCell[0]:inverse?(plan.orderCell[0]==='V'?'O':'V'):'?'
  const assignedAside=plan.orderCell[1]==='1'
  return {items,unique,order,complete,aside:prompt.aside,assignedAside,
    delivered:order===plan.orderCell[0]&&assignedAside===prompt.aside&&!prompt.overlaps.length}
}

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
    phase='execution'
    if(kind==='edit')await teach(active,state,plan.trail[0],reading,r.whole)
    else await acknowledge(active,state,plan.trail[0],reading,r.whole)
    assert.equal(r.whole.result.afterDigest,plan.trail[0].effect)
    assert(r.whole.verified)
    r.verified.whole=true
  }catch(e){
    r.phase=phase
    r.error=r.whole.error=errorText(e)
  }
  return r
}
