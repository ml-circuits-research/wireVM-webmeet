// Offline visitor authoring and independent supervision. Nothing here runs a VSS policy.
import assert from 'node:assert/strict'
import {digest} from '../../interview/sol.mjs'
import {propose as evidence} from '../../interview/observations.mjs'
import {briefRequest,briefProposal} from '../brief.mjs'
import {describe} from '../character.mjs'
import {judgments} from './judgments.mjs'
export {open} from './judgments.mjs'

export const sources=['live6/index.mjs','live6/judgments.mjs']
const sameSide=(a,b)=>(a-3)*(b-3)>0

// Choose the incident before writing. Prefer another topic and an earlier answer.
// Break ties independently of text and scores, including in long interviews.
function target(key,active,observations){
  const latest=Math.max(...observations.map(o=>o.turn))
  const rank=o=>Number(o.axis===active)*2+Number(o.turn===latest)
  const mix=o=>digest('731/'+key+'/'+o.id)
  return [...observations].sort((a,b)=>rank(a)-rank(b)||mix(a).localeCompare(mix(b),'en'))[0]
}

export function request(s,v,current,board,history,kind,ref,i,view){
  assert.equal(v.split,'train')
  assert.deepEqual(view.questions.at(-1),current)
  assert.equal(current.status,null)
  assert.equal(history.length,i)
  const {observations,axes}=view
  const q=briefRequest(s,v,current,board,history,kind,ref,i,observations)
  const [first,...rules]=q.text.split('\n')
  const {privateBackground,...context}=JSON.parse(first)
  delete context.tentativeImpressions
  const profile={axes,observations:observations.map(({turn,id,axis,score,basis})=>{
    assert(turn>0&&turn<=i)
    return {id,turn,axis,score,basis,impression:describe(axis,score)}
  })}
  const prompt={privateBackground,...context,profile}
  rules.push('Your private background is fixed. Stay true to every entry, including incidental details. The current profile is the interviewer’s tentative reading of earlier turns. It can be wrong. Do not repeat its wording or scores.')
  if(['answer','resume','correct'].includes(q.behaviour)){
    prompt.askedPreference=describe(current.axis,v.reference[current.axis])
    rules.push('Answer the actual open question in line with askedPreference. Show what you normally do through a concrete choice. If the prompt assumes the other tendency, show what you do instead. Avoid a story about the opposite choice with a last-minute qualification. For little or no experience, say what you have actually handled or who normally does it.')
  }
  if(q.behaviour==='correct'){
    const old=target(s.id+'/'+(i+1),current.axis,observations)
    q.correction={id:old.id,axis:old.axis,turn:old.turn,
      older:old.turn<Math.max(...observations.map(o=>o.turn)),offTopic:old.axis!==current.axis}
    prompt.correction={id:old.id,earlierMessage:history[old.turn-1].visitor,
      actualPreference:describe(old.axis,v.reference[old.axis])}
    rules.push('For the one impression, choose exactly correction.id. In addition to answering the open question, identify that earlier incident in your own words. Tell the interviewer to take back that particular reading, then give a clear new account of what you usually do. Correct the scope or strength if necessary, without reversing your real preference. The new account must match actualPreference. Keep numbers, identifiers and the old chart description out of the message.')
  }
  return {...q,text:JSON.stringify(prompt)+'\n'+rules.join('\n')}
}

export function checkTarget(part,q,attempt){
  if(!q.correction)return
  if(q.correction.id!==part.retract){
    attempt.rejected=[{id:part.retract,reason:'authorTargetMismatch',expected:q.correction.id}]
    throw Error('The author changed the scheduled correction target')
  }
}

// Both judgments are independent of the open annotation. Keep the latter as
// an audit record even when the proposed replacement has stronger evidence.
export async function propose({state,n,part,reference,rating,attempt,corrections,history}){
  const {observations,questions}=state.interviewView
  const current=questions.at(-1)
  assert.equal(rating.input,digest(part.say))
  assert.equal(rating.question,digest(current.prompt))
  attempt.scores=rating.scores
  if(part.behaviour!=='correct')return briefProposal(state,n,part,reference,rating.scores)
  const old=observations.find(o=>o.id===part.retract)
  assert(old&&old.turn<n)
  const {axis}=old
  const onAxis=rating.scores.filter(([id])=>id===axis)
  const others=rating.scores.filter(([id])=>id!==axis)
  const result=briefProposal(state,n,part,reference,others)
  attempt.rejected=result.rejected
  const audit=attempt.correction={target:old.id,axis,priorScore:old.score,reference:reference[axis],
    originalTurn:old.turn,openQuestion:current.axis,openReading:onAxis,accepted:false}
  const reject=reason=>{
    audit.reason=reason
    attempt.rejected.push({id:axis,reason,score:audit.replacement?.[1]??null})
    audit.discardedScores=rating.scores
    throw Error('Correction rejected: '+reason)
  }
  const tasks=judgments(current.prompt,part.say,axis,observations,history)
  const outcome=await corrections.read(tasks)
  audit.reads=outcome
  audit.replacement=outcome.replacement.value
  const score=audit.replacement?.[1]
  if(outcome.withdrawal.error||outcome.replacement.error)return reject('incompleteReading')
  if(score!==null&&!sameSide(reference[axis],score))return reject('replacementDisagreesWithSheet')
  if(outcome.withdrawal.value!==old.id)return reject('withdrawalUnconfirmed')
  if(score===null)return reject('replacementUnknown')
  if(onAxis.length>1)return reject('duplicateOriginalReading')
  if(onAxis.some(([,value])=>!sameSide(score,value)))return reject('conflictingReplacement')
  const replacement=evidence(current,n,part.syntax,reference,[audit.replacement])
  if(replacement.rejected.length)return reject(replacement.rejected[0].reason)
  assert.equal(replacement.calls.length,3)
  const call=replacement.calls[1]
  assert.equal(call.args.axis,'axis.'+axis)
  result.calls.splice(-1,0,call)
  audit.accepted=true
  return result
}
