// Offline joint supervision only. The transaction and its committed reply
// follow circuit91/replay.mjs. No reference scene is fed into a later turn.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {editorExecution} from '../../../models/common/editor-execution.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {SOPWorldInstance} from '../../../wireVMTools/common/sop-world-instance.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {withInitialQuestion} from '../connections86/context.mjs'

const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const previous=new WeakMap()
const rules=editorExecution()
const observed=new Set(['draw.result','draw.view','draw.outcome','draw.focus'])

function declaredSteps(result){
  return result.receipts.map(t=>{
    const own=new Set(t.rows)
    return result.observations.filter(w=>own.has(w.id)&&observed.has(w.type))
      .map(w=>[w.type,w.slots.filter(([k])=>k!=='by'&&k!=='revision')])
  })
}

// Only the immediately preceding, already executed prefix may be continued.
// SOP worlds have private, immutable stores. Copy all mutable state into a
// private snapshot, including the transcript and both board history stacks.
function snapshot(session){
  const {current,interview,...data}=session
  assert(current instanceof SOPWorldInstance&&interview instanceof SOPWorldInstance)
  return {...structuredClone(data),current,interview}
}

function stepKey(step){
  return hash([step.id,step.unit,step.scene,step.sceneDigest,step.focus,step.expectedStart,
    step.syntax,step.sourceOrder,step.calls,step.indices,step.targetsDigest,step.eventsDigest,
    step.afterDigest,step.afterFocus,step.reply,step.replySyntax])
}

function checkLineage(row){
  assert(row.split==='train'&&row.writer&&row.parent&&row.episode&&row.origin?.id)
  assert.equal(row.history.length,row.unit)
  let index=0
  for(const [unit,t] of [...row.history,row].entries()){
    assert.equal(t.id,row.episode+'.'+unit)
    assert.equal(t.unit,unit)
    assert.equal(!!t.scene,unit===0)
    assert(t.sourceOrder.length&&t.syntax&&t.calls.length&&t.reply&&t.replySyntax)
    assert.equal(t.calls.length,t.indices.length)
    for(const k of t.indices)assert.equal(k,index++)
    if(unit){
      const prior=row.history[unit-1]
      assert.equal(t.focus,prior.afterFocus)
      assert.equal(t.sceneDigest,prior.afterDigest)
    }else assert.equal(hash(t.scene),t.sceneDigest)
  }
}

async function execute(active,state,step){
  const {calls,id}=step
  assert.equal(hash(state.scene),step.sceneDigest,id+' before')
  assert.equal(state.focus,step.focus,id+' focus')
  const reading=sentences(step.syntax,step.sourceOrder)
  const tx=request(active,state,reading)
  const {enc}=tx
  assert.equal(hash([enc.features,enc.handles]),step.expectedStart,id+' input')
  assert.equal(enc.context.condition,'input4')
  const roles=(state.transcript??[]).flatMap(t=>[...(t.request.length?['user']:[]),
    ...(t.reply.length?['assistant']:[])])
  if(state.transcript)assert.deepEqual(enc.context.turns,roles,id+' transcript roles')
  const targets=[]
  let i=0
  const result=await tx.predict({begin:()=>current=>{
    const call=calls[i++]??null
    targets.push(wireTarget(active.lib.config,current,call))
    return call
  }})
  assert(!result.error&&!result.partial&&!result.interrupted&&!result.session.pending,
    id+' incomplete transaction '+(result.error??result.interrupted??''))
  assert.equal(i,calls.length+1,id+' STOP')
  assert.equal(result.decisions,i,id+' decisions')
  assert.equal(result.receipts.length,calls.length,id+' receipts')
  assert.deepEqual(result.calls,calls,id+' calls')
  assert.equal(hash(targets),step.targetsDigest,id+' targets')
  const committed=await active.remember(result)
  assert.equal(hash(declaredSteps(result)),step.eventsDigest,id+' events')
  assert.equal(hash(state.scene),step.sceneDigest,id+' input was mutated')
  const {session}=committed
  assert.equal(hash(session.scene),step.afterDigest,id+' after')
  assert.equal(session.focus,step.afterFocus,id+' final focus')
  assert.equal(committed.presentation.text,step.reply,id+' reply')
  assert.equal(committed.replySyntax,step.replySyntax,id+' reply syntax')
  assert.equal(session.transcript.length,(state.transcript?.length??0)+1,id+' exchange')
  const last=session.transcript.at(-1)
  assert(last.request.length&&last.reply.length,id+' missing exchange')
  return {...committed,enc,targets}
}

// The caller sets the original question order before this branch and adds
// audit.query using fit31's shared queryDigest(enc, targets[0][0]).
export async function encodeUnit(active,row){
  const prior=previous.get(active)
  previous.delete(active)
  checkLineage(row)
  const {host}=active
  assert(host.nominalSpans&&host.sourceOrder&&host.discussionFocus&&host.partialResults)
  assert.deepEqual(host.parameterRules,rules.parameterRules)
  const episode=hash([row.episode,row.parent,row.writer,row.origin,row.opening,row.openingAxis,
    row.initialQuestion,row.composeKnowledge,active.lib.config.dataset])
  const history=row.history.map(stepKey)
  let state
  if(prior&&prior.episode===episode&&prior.prefix===hash(history)){
    state=prior.state
  }else{
    const first=row.history[0]??row
    state={...start(first.scene),focus:first.focus}
    if(row.initialQuestion)state=withInitialQuestion(active,state,row.initialQuestion)
    for(const step of row.history)state=(await execute(active,state,step)).session
  }
  const result=await execute(active,state,row)
  const {targets,enc}=result
  const action=targets.at(-2)
  assert.equal(active.lib.config.ops[action[1]],row.calls.at(-1).type)
  const audit={id:row.id,parent:row.parent,writer:row.writer,turns:row.history.length,
    input:hash(row.syntax),before:row.sceneDigest,after:row.afterDigest,labels:hash(row.calls),
    context:enc.context,step:action[0],operation:action[1],prefix:row.calls.length-1,
    candidates:[],excluded:[],circuit91:{episode:row.episode,unit:row.unit,indices:row.indices,
      receipt:row.origin.receipt,targets:row.targetsDigest,events:row.eventsDigest,
      reply:hash(row.reply),replySyntax:hash(row.replySyntax)}}
  previous.set(active,{episode,prefix:hash([...history,stepKey(row)]),state:snapshot(result.session)})
  return {...result,audit}
}

