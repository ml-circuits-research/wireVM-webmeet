// Training-side postconditions for both a pre-author witness and an authored replay.
import assert from 'node:assert/strict'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {normalizeTerm} from '../../../wireVMTools/common/knowledge-context.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'

export function checkOpening(active,plan,done){
  assert(!done.error&&!done.partial&&!done.interrupted&&!done.cancelled)
  assert.deepEqual(done.session.scene,plan.scene)
  assert.equal(done.session.focus,plan.focus)
  assert(!done.session.pending)
  const {presentation,observations,session}=done
  assert.equal(presentation.text,plan.reply)
  const current=active.interview.snapshot(session.interview)
  assert.equal(current.observations.length,0)
  if(plan.category!=='knowledge'){
    assert(['greet','interview'].includes(plan.category))
    assert.equal(current.questions.length,1)
    const [q]=current.questions
    assert.equal(q.status,null)
    assert.equal(q.axis,plan.openingAxis)
    assert.equal(q.prompt,plan.reply)
    assert.equal(done.interviewQuestion,plan.reply)
    const reading=policyConfig.questions.readings.find(row=>row.id===q.axis)
    assert.equal(reading.prompt,q.prompt)
    assert(reading.syntax&&!presentation.knowledge)
    return {axis:q.axis,question:q.prompt,syntax:reading.syntax}
  }
  assert(!current.questions.length&&!done.interviewQuestion&&presentation.knowledge)
  const [find,lookup]=plan.calls
  const batch=observations.filter(w=>w.type==='knowledge.batch')
  const answers=observations.filter(w=>w.type==='knowledge.answer')
  assert.equal(batch.length,1)
  assert.equal(answers.length,1)
  const [b]=batch
  assert.equal(b.id,lookup.args.batch)
  assert.equal(get(b,'source'),find.args.source)
  const subject=decodeURIComponent(find.args.query.slice('literal.'.length).replaceAll('_','%'))
  assert.equal(normalizeTerm(get(b,'term')),normalizeTerm(subject))
  const ids=all(answers[0],'proof')
  assert(ids.length&&new Set(ids).size===ids.length)
  const inverse=lookup.args.direction==='direction.in'
  const records=observations.filter(w=>ids.includes(w.id)).map(w=>{
    assert.equal(w.type,'knowledge.fact')
    assert.equal(get(w,'batch'),b.id)
    assert.equal(get(w,'field'),lookup.args.field)
    const fact={record:get(w,'record'),source:all(w,'source'),subject:get(w,'subject'),values:all(w,'value')}
    assert(fact.record&&fact.source.length&&fact.subject&&fact.values.length)
    const candidates=inverse?fact.values:[fact.subject]
    assert(candidates.some(v=>normalizeTerm(v)===get(b,'matched')))
    return fact
  })
  assert.equal(records.length,ids.length)
  assert.deepEqual(presentation.citations.map(c=>c.title),
    records.map(f=>[f.record,...f.source].join(' · ')))
  const values=[...new Set(records.flatMap(f=>inverse?[f.subject]:f.values))]
  assert(values.length)
  return {subject,field:lookup.args.field,direction:lookup.args.direction,source:find.args.source,
    values,records,citations:presentation.citations}
}
