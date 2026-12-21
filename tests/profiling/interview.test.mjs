import test from 'node:test'
import assert from 'node:assert/strict'
import {config} from '../../models/profiling/interview/config.mjs'
import {interviewTools} from '../../wireVMTools/profiling/interview.mjs'
import {inspectReply,interviewContext} from '../../models/profiling/interview.mjs'
import {sentences} from '../../models/common/training/translate.mjs'
const tools=interviewTools(config)
const sources=i=>inspectReply(sentences('@w1 syntax.nominal head="sample"'),i).sources
const score=(n,axis='team',source)=>({type:source?'tool.profile-observe':'tool.profile-infer',
  args:{axis:'axis.'+axis,score:'score.'+n,...source?{source}:{} }})
const ask={type:'tool.profile-ask',args:{action:'action.continue'}}
const close=id=>({type:'tool.profile-close',args:{question:id,status:'status.answered'}})
const retract=id=>({type:'tool.profile-retract',args:{observation:id}})

test('a stated score needs current evidence, an inference has no quotation, malformed transactions roll back',()=>{
  const original=tools.initial.toSOP()
  const observed=score(4,'team',sources(1)[0].id)
  assert.throws(()=>tools.execute(tools.initial,1,[],[observed]))
  assert.throws(()=>tools.execute(tools.initial,1,sources(1),[observed,score(3)]))
  assert.throws(()=>tools.execute(tools.initial,1,[],[score(6)]))
  assert.throws(()=>tools.execute(tools.initial,1,[],[score(3,'invalid')]))
  assert.equal(original,tools.initial.toSOP())
  const {world}=tools.execute(tools.initial,1,sources(1),[observed,score(1,'craft')])
  const view=tools.snapshot(world)
  assert.equal(view.observations[0].source,'u0.w1')
  assert.equal(view.observations[1].source,null)
  assert.throws(()=>tools.execute(world,2,sources(2),[observed]))
  assert.throws(()=>tools.execute(world,1,sources(1),[score(3)]))
})
test('all 54 scores fit in a turn, independent of the editor sequence length',()=>{
  const {world}=tools.execute(tools.initial,1,[],config.bank.map(({id})=>score(2,id)))
  assert.equal(Object.keys(tools.snapshot(world).axes).length,54)
  const {world:changed}=tools.execute(world,2,[],[score(5)])
  assert.equal(tools.snapshot(changed).axes.team,3.5)
  const call=retract(tools.snapshot(changed).observations.at(-1).id)
  const {world:corrected}=tools.execute(changed,3,[],[call])
  assert.equal(tools.snapshot(corrected).axes.team,2)
  assert.throws(()=>tools.execute(corrected,4,[],[call]))
})
test('a detour preserves the question, later scores attach to its answer and influence the next state',()=>{
  const {world,question}=tools.execute(tools.initial,1,[],[ask])
  const unchanged=tools.execute(world,2,[],[]).world
  const {active,values}=interviewContext(config.bank,tools.snapshot(unchanged))
  assert.equal(active.prompt,question)
  assert.equal(values[config.bank.findIndex(a=>a.id===active.axis)],1)
  const next=tools.execute(unchanged,3,[],[close(active.id),score(4),ask])
  const view=tools.snapshot(next.world)
  assert.notEqual(question,next.question)
  assert.equal(view.questions[0].status,'answered')
  assert.equal(next.world.get(view.observations[0].answer).type,'profile.answer')
  assert.throws(()=>tools.execute(next.world,4,[],[close(active.id)]))
  assert.equal(view.questions[1].status,null)
})
