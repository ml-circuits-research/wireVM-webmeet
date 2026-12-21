// Training-only visitor plans. The teacher starts with an empty profile.
// Only labels checked against a declared dimension can affect this first pass.
import assert from 'node:assert/strict'
import {definitions} from '../interview/sol.mjs'
import {propose} from '../interview/observations.mjs'
import {describe} from './character.mjs'
import {briefRequest} from './brief.mjs'

export function stories(people,prior,training){
  assert.equal(people.length,prior.length)
  assert.equal(new Set(people.map(v=>v.id)).size,people.length)
  return people.map((v,i)=>{
    const s=prior[i]
    assert(v.source===s.visitor&&v.split==='train'&&v.brief&&/^story-[0-9]+$/.test(v.id))
    const parent=training.find(t=>t.id===v.source)
    assert(parent?.split==='train')
    assert(Object.keys(v.reference).length>=22&&Object.keys(v.reference).length<=30)
    for(const [name,value] of Object.entries(v.reference)){
      assert(definitions.some(a=>a.id===name)&&[1,2,4,5].includes(value))
    }
    return {person:{...v,bank:parent.bank},agenda:{...s,id:'open-'+v.id,visitor:v.id,
      agenda:'open '+s.agenda,prior:s}}
  })
}
export function storyRequest(s,v,current,snapshot,history,kind,ref,i,observations){
  const traits=definitions.filter(a=>Object.hasOwn(v.reference,a.id)).map(a=>describe(a.id,v.reference[a.id]))
  if(i>0){
    assert(current?.prompt&&kind!=='open')
    return briefRequest(s.prior,v,current,snapshot,history,kind,ref,i-1,observations,traits)
  }
  assert(!current&&!snapshot.length&&!history.length&&!observations.length&&kind==='open')
  const system='Write the FIRST message of a fictional English chat. Return a single JSON object with say (the actual message), edits (an empty array), behaviour ("open") and retract (null). Keep private notes and instructions out of the message. No markdown.'
  const context={person:v.brief,project:s.project,privateBackground:traits}
  const guidance='Nobody has spoken to you yet. Start telling someone about a real moment behind this project. Let your choices and situation come out in ordinary chat. Do not answer an imagined question, name personality traits, or list preferences. Save the sketch and factual requests for later. Write as much or as little as feels natural.'
  return {system,text:JSON.stringify(context)+'\n'+guidance,intended:[],behaviour:'open'}
}
export function openingProposal(part,v,scores){
  const next=propose({},1,part.syntax,v.reference,scores)
  assert.equal(next.calls[0].type,'tool.profile-close')
  return {calls:next.calls.slice(1),rejected:next.rejected}
}
