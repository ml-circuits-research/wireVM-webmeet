// Offline supervised history only. Commit the same receipts used when the
// teacher recorded this exchange, including every successful operation.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'

const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')

export async function recorded(active,state,past){
  const {id,calls}=past
  const config=active.lib.config
  const prefix=structuredClone(state.transcript??[])
  const before=digest(state.scene)
  assert(id&&calls.length&&past.expectedStart&&past.reply&&past.syntax&&past.sourceOrder?.length)
  assert(past.scene||past.sceneDigest)
  assert(past.after||past.afterDigest)
  if(past.scene)assert.deepEqual(state.scene,past.scene,id+' before')
  if(past.sceneDigest)assert.equal(before,past.sceneDigest,id+' before digest')
  assert.equal(state.focus,past.focus??'',id+' focus')
  const tx=request(active,state,sentences(past.syntax,past.sourceOrder))
  const {enc}=tx
  assert.equal(digest([enc.features,enc.handles]),past.expectedStart,id+' input')
  const targets=[]
  const result=await tx.predict({begin:()=>current=>{
    assert(targets.length<=calls.length,id+' extra decision')
    const call=calls[targets.length]??null
    const target=wireTarget(config,current,call)
    const op=target[1]
    assert.equal(config.ops[op],call?.type??null,id+' operation')
    for(const [slot,key] of config.slots[op].entries())
      assert.equal(current.handles[target[slot+2]],call.args[key],id+' '+key)
    targets.push(target)
    return structuredClone(call)
  }})
  assert(!result.error&&!result.partial&&!result.interrupted&&!result.session.pending,id+' incomplete')
  assert.deepEqual(result.calls,calls,id+' calls')
  assert.equal(targets.length,calls.length+1,id+' decisions')
  assert.equal(targets.at(-1)[1],0,id+' STOP')
  assert.equal(result.decisions,targets.length,id+' decisions')
  if(past.targets)assert.deepEqual(targets,past.targets,id+' target vectors')
  if(past.targetsDigest)assert.equal(digest(targets),past.targetsDigest,id+' targets digest')
  assert.equal(result.receipts.length,calls.length,id+' receipts')
  for(const [i,r] of result.receipts.entries()){
    assert(!r.issue&&r.position===i+1&&r.type===calls[i].type,id+' receipt '+i)
  }
  if(past.receipts)assert.deepEqual(result.receipts,past.receipts,id+' receipts')
  const done=await active.remember(result)
  const {session}=done
  assert.equal(digest(state.scene),before,id+' input mutation')
  assert.deepEqual(state.transcript??[],prefix,id+' history mutation')
  if(past.after)assert.deepEqual(session.scene,past.after,id+' after')
  if(past.afterDigest)assert.equal(digest(session.scene),past.afterDigest,id+' after digest')
  if(past.afterFocus!==undefined)assert.equal(session.focus,past.afterFocus,id+' final focus')
  assert.equal(done.presentation.text,past.reply,id+' reply')
  if(past.replySyntax!==undefined)assert.equal(done.replySyntax,past.replySyntax,id+' reply syntax')
  assert.equal(session.transcript.length,prefix.length+1,id+' exchange count')
  assert.deepEqual(session.transcript.slice(0,-1),prefix,id+' prior exchanges')
  const exchange=session.transcript.at(-1)
  assert(exchange.request.length&&exchange.reply.length,id+' incomplete exchange')
  if(past.exchange!==undefined)assert.equal(digest(exchange),past.exchange,id+' exchange digest')
  return {...done,enc,targets}
}
