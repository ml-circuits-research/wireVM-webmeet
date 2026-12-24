// Offline-only contexts. Never add opening calls to the action targets of an edit.
import assert from 'node:assert/strict'
import {ask} from '../../interview/observations.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {reading,turn} from '../../../wireVMTools/common/wires.mjs'
import {digest,rng,shuffled} from '../backward31/core.mjs'

// Balance the three starts within each action slot, without consulting author wording.
export function allocate(plans,questions){
  const contexts=new Map(),slots=new Map()
  for(const p of plans.values()){
    const slot=p.id.slice(p.family.length+1)
    if(!slots.has(slot))slots.set(slot,[])
    slots.get(slot).push(p.id)
  }
  const renames=plans.values().next().value.zone==='R'
  assert.equal(slots.size,renames?20:40)
  const cycle=shuffled(questions,rng('connections86/questions'))
  let index=0
  const position=s=>Number(renames?s.slice(1):s)
  for(const [slot,ids] of [...slots].sort(([a],[b])=>position(a)-position(b))){
    assert.equal(ids.length,300)
    const group=shuffled(ids.sort(),rng('connections86/context/'+slot))
    for(const [i,id] of group.entries()){
      contexts.set(id,{kind:['board','assistant','visitor'][i%3],q:i%3?cycle[index++%cycle.length]:null})
    }
  }
  assert.equal(contexts.size,plans.size)
  return contexts
}
export function withInitialQuestion(active,state,expected){
  assert(!state.transcript&&!state.interview)
  const tools=active.interview
  const {world}=tools.execute(tools.initial,0,[],[ask])
  const view=tools.snapshot(world)
  assert.equal(view.questions.length,1)
  assert.equal(view.questions[0].axis,expected.axis)
  assert.equal(view.questions[0].prompt,expected.prompt)
  assert.equal(view.questions[0].status,null)
  const source=policyConfig.questions.readings.find(v=>v.id===expected.axis)
  assert.equal(source.prompt,expected.prompt)
  assert.equal(source.syntax,expected.syntax)
  return {...state,interview:world,interviewView:view}
}

// The interview as the earlier messages of a conversation left it: their profile calls, turn by turn, carried out
// again on the state. A row records them, so that a row starts where the conversation stood, with the scores and
// the questions of before, and not with an empty interview. The fits of 24 December that started every row from an
// empty interview or from one fresh question read well and failed on the page, where the interview goes on.
export function withInterviewLog(active,state,log){
  if(!log?.length)return state
  assert(!state.transcript)
  const tools=active.interview
  let world=state.interview??tools.initial,last=state.interview?0:-1
  for(const [turn,calls] of log){
    assert(Number.isInteger(turn)&&turn>last&&calls.length&&calls.every(c=>c.type.startsWith('tool.profile-')))
    ;({world}=tools.execute(world,turn,[],calls))
    last=turn
  }
  return {...state,interview:world,interviewView:tools.snapshot(world),index:2*last}
}

export function initialLength(active,state){
  if(state.transcript||!state.interview)return 0
  const [q]=state.interviewView.questions
  const {syntax}=policyConfig.questions.readings.find(v=>v.id===q.axis)
  return syntax.split(' || ').reduce((n,s)=>n+turn(reading(active.parse,s),q.turn,'assistant').length,0)
}
export async function prime(active,bank,row,state,{kind,q},execute){
  row.opening=kind
  const axis=q?.id
  bank.splice(0,bank.length,...policyConfig.bank.filter(b=>b.id===axis),...policyConfig.bank.filter(b=>b.id!==axis))
  if(kind==='board')return state
  row.openingAxis=axis
  if(kind==='assistant'){
    const {syntax,prompt}=policyConfig.questions.readings.find(v=>v.id===axis)
    row.initialQuestion={axis,prompt,syntax}
    return withInitialQuestion(active,state,row.initialQuestion)
  }
  assert.equal(kind,'visitor')
  const initial=row.openingTurn={}
  const first=await execute(state,{intents:[],calls:q.opening.calls,effect:digest(state.scene)},q.opening.say,initial)
  assert.equal(first.interviewQuestion,q.question)
  assert.equal(initial.reply,q.opening.reply)
  assert.equal(initial.replySyntax,q.opening.replySyntax)
  const pending=active.interview.snapshot(first.session.interview).questions.filter(t=>!t.status)
  assert.equal(pending.length,1)
  assert.equal(pending[0].axis,axis)
  assert.equal(first.session.focus,state.focus)
  return first.session
}
