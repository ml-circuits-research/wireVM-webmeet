// Shared by two independent replays of the same typed plan. The first
// receives explicit controls. The second uses only real writer readings.
import assert from 'node:assert/strict'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {trainingSession} from '../live55/world.mjs'
import {digest} from '../backward31/core.mjs'

export function start(p,bank){
  const axis=p.context.q?.id
  bank.splice(0,bank.length,...policyConfig.bank.filter(b=>b.id===axis),...policyConfig.bank.filter(b=>b.id!==axis))
  return trainingSession(p.scene,p.focus)
}
export function bindQuestion(p,state){
  const active=state.interviewView?.questions.filter(q=>q.status===null)??[]
  if(p.context.kind==='board')assert(!active.length)
  else{
    assert.equal(active.length,1)
    assert.equal(active[0].axis,p.context.q.id)
    assert.equal(active[0].prompt,p.context.q.question)
  }
  return p.calls.map(call=>call.args.question==='@question'?
    {...call,args:{...call.args,question:active[0].id}}:structuredClone(call))
}
export function verify(p,state,result){
  const {session,observations:rows}=result
  assert(!result.partial&&!result.error&&!result.pending&&!session.pending)
  assert.equal(session.index,state.index+2)
  const after=digest(session.scene)
  if(p.board){
    const wanted=p.board.trail[0]
    assert.equal(after,wanted.effect,'Wrong drawing')
    if('focus' in wanted)assert.equal(session.focus,wanted.focus,'Wrong focus')
    assert.equal(session.back.length,state.back.length+1)
  }else{
    assert.deepEqual(session.scene,state.scene)
    assert.equal(session.focus,state.focus)
    assert.equal(session.back.length,state.back.length)
  }
  const expected=p.board?.trail[0].intents.flatMap(e=>e.hints)??[]
  const found=rows.filter(w=>w.type==='draw.outcome')
  assert.equal(found.length,expected.length)
  found.forEach((r,i)=>{
    assert.equal(get(r,'status'),expected[i].status)
    assert.deepEqual(all(r,'object'),expected[i].objects)
  })
  const facts=p.order.filter(tag=>tag==='fact'||tag==='fact2').map(tag=>p[tag])
  const answers=rows.filter(w=>w.type==='knowledge.answer')
  const batches=rows.filter(w=>w.type==='knowledge.batch')
  assert.equal(answers.length,facts.length)
  assert.equal(batches.length,facts.length)
  const sources=[]
  for(const [i,fact] of facts.entries()){
    const a=answers[i]
    assert.equal(get(a,'text'),fact.answer,'Unexpected fact')
    assert(result.response.includes(fact.answer))
    const ids=all(a,'proof')
    assert.equal(ids.length,1)
    const record=rows.find(w=>w.id===ids[0])
    assert.equal(record.type,'knowledge.fact')
    assert.equal(get(record,'batch'),batches[i].id)
    assert.equal(get(record,'field'),fact.field)
    assert.equal(get(record,'record'),fact.citation.record)
    assert.deepEqual(all(record,'source'),fact.citation.sources)
    assert.deepEqual(all(record,'value'),fact.recordValues)
    sources.push(get(record,'record'))
  }
  const current=session.interviewView
  if(p.profile){
    const {axis,score}=p.profile
    assert.equal(current.questions.length,2)
    assert.equal(current.questions[0].status,'answered')
    assert.equal(current.questions[0].axis,axis)
    assert.equal(current.questions[1].status,null)
    assert.equal(current.questions[1].prompt,result.interviewQuestion)
    assert.equal(current.observations.length,1)
    const observation=current.observations[0]
    assert.equal(observation.axis,axis)
    assert.equal(observation.score,score)
    assert.equal(observation.basis,'inferred')
    assert.equal(get(session.interview.get(observation.answer),'question'),current.questions[0].id)
  }else{
    assert(!result.interviewQuestion)
    assert.deepEqual(current,state.interviewView??{questions:[],observations:[],axes:{}})
  }
  return {after,focus:session.focus,sources,profile:digest(current),changes:session.scene.revision-state.scene.revision}
}
