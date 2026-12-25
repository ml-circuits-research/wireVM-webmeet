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
  // Closing it again in a later message adds nothing: it is closed.
  const again=tools.execute(next.world,4,[],[close(active.id)])
  assert.deepEqual(again.added,[])
  assert.equal(again.world.select('profile.answer').length,1)
  assert.equal(view.questions[1].status,null)
})

test('one turn of the interview a message: a later part closes and asks what the first part closed and asked',()=>{
  const {world:asked,question:first}=tools.execute(tools.initial,1,[],[ask])
  const open=tools.snapshot(asked).questions[0].id
  // The message begins at turn 2 and is run in three parts.
  const one=tools.execute(asked,2,[],[close(open),score(4),ask])
  const two=tools.execute(one.world,3,[],[close(open),score(2,'craft'),ask],2)
  const three=tools.execute(two.world,4,[],[close(open),ask],2)
  const view=tools.snapshot(three.world)
  assert.deepEqual(view.questions.map(q=>q.status),['answered',null])
  assert.notEqual(one.question,first)
  assert.equal(two.question,one.question)
  assert.equal(three.question,one.question)
  // Nothing is made twice, and the scores of every part hang from the one answer.
  assert.deepEqual(two.added.map(w=>w.type),['profile.observation'])
  assert.deepEqual(three.added,[])
  assert.equal(new Set(view.observations.map(o=>o.answer)).size,1)
  assert.equal(three.world.select('profile.answer').length,1)
  // In a message of its own the same call adds nothing and no score hangs from the old answer: the question is closed.
  const later=tools.execute(one.world,3,[],[close(open),score(2,'craft')])
  assert.deepEqual(later.added.map(w=>w.type),['profile.observation'])
  assert.equal(tools.snapshot(later.world).observations.at(-1).answer,'')
  // The question that the message itself asked is not closed by it.
  const waiting=view.questions[1].id
  assert.throws(()=>tools.execute(two.world,4,[],[close(waiting)],2),/not yet asked/)
  assert.throws(()=>tools.execute(asked,2,[],[],3),/Invalid interview turn/)
})
