// Offline label audit only. No model receives an author's profile or a judge's text.
import assert from 'node:assert/strict'
import {config} from '../../models/profiling/interview/config.mjs'
import {sentences} from '../../models/common/training/translate.mjs'
import {interviewContext,inspectReply} from '../../models/profiling/interview.mjs'
export const ask={type:'tool.profile-ask',args:{action:'action.continue'}}
export function propose(active,turn,syntax,reference,ratings){
  const {sources,syntax:wires}=inspectReply(sentences(syntax),turn)
  const calls=[{type:'tool.profile-close',args:{question:active.id,status:'status.answered'}}]
  const rejected=[]
  const axes=[]
  for(const [id,score,word,direct] of ratings){
    const k=config.bank.findIndex(a=>a.id===id)
    assert(k>=0&&[1,2,4,5].includes(score))
    const reject=reason=>rejected.push({id,score,reason})
    if(ratings.filter(r=>r[0]===id).length!==1){reject('duplicate');continue}
    if(!Object.hasOwn(reference,id)){reject('noReference');continue}
    if(Math.sign(reference[id]-3)!==Math.sign(score-3)){reject('disagree');continue}
    const j=wires.findIndex(w=>w.slots.some(([,kind,v])=>kind==='str'&&v.toLowerCase()===word.toLowerCase()))
    if(direct&&j<0){reject('missingExactWire');continue}
    const args={axis:'axis.'+id,score:'score.'+score}
    if(direct)args.source=sources[j].id
    calls.push({type:direct?'tool.profile-observe':'tool.profile-infer',args})
    axes.push([k,score-1,direct?0:1,direct?j:-1])
  }
  calls.push(ask)
  return {sources,wires,calls,rejected,axes}
}
export function record({tools,world,turn,reference,syntax,ratings,visitor,input,available=tools}){
  const before=tools.snapshot(world)
  const {active,values}=interviewContext(config.bank,before)
  const {sources,wires,calls,rejected,axes}=propose(active,turn,syntax,reference,ratings)
  const result=available.execute(world,turn,sources,calls)
  const after=tools.snapshot(result.world)
  assert.equal(after.observations.length-before.observations.length,axes.length)
  assert.equal(after.questions[turn-1].status,'answered')
  assert.equal(after.questions[turn].prompt,result.question)
  for(const [k,s,b,j] of axes){
    const obs=after.observations.find(o=>o.turn===turn&&o.axis===config.bank[k].id)
    assert.equal(obs.score,s+1)
    assert.equal(obs.basis,b?'inferred':'stated')
    if(!b)assert.equal(obs.source,wires[j].id)
  }
  return {world:result.world,question:result.question,trace:{prompt:active.prompt,axis:active.axis,input,calls,rejected},
    label:{visitor,input,split:'train',first:turn===1,count:wires.length,context:[...values],axes}}
}
export function distribution(labels){
  const counts=Object.fromEntries(config.bank.map(a=>[a.id,{low:0,high:0}]))
  let direct=0,inferred=0,empty=0
  for(const l of labels){
    if(!l.axes.length)empty++
    for(const [k,score,b] of l.axes){
      counts[config.bank[k].id][score<2?'low':'high']++
      if(b)inferred++;else direct++
    }
  }
  const missing=Object.entries(counts).filter(([,a])=>!a.low||!a.high).map(([k])=>k)
  return {replies:labels.length,direct,inferred,empty,perReply:(direct+inferred)/labels.length,missing,counts}
}
