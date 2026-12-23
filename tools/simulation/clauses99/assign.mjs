// Build frozen writer packets. Dispatch is a separate, owner-controlled job.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {validateAssignments} from '../contrasts74/dispatch.mjs'
import {file,digest,load,mk,put} from '../backward31/core.mjs'
import {checksum} from '../pairs96/verify.mjs'
import {inherited} from '../pairs96/roster.mjs'
import {actions,argumentKey} from './design.mjs'

export const campaign='opusclauses99'
const top='../clauses99/'
const base='subscription/'+campaign+'/'
export const system=`Write one original English chat message per numbered card. It is one visitor asking a colleague to change a diagram. Return only JSON {"messages":[{"key":0,"say":"..."}]} with 100 different entries, keys 0 to 99 in order. Never include a reply, list of tasks, heading, numbered clause, command syntax or explanation of your work.
Each card has one to four ordered goals. In say, place exactly one ||| between successive goals and nowhere else. One goal means no delimiter. Two goals require one delimiter. Three goals require two. Four goals require three. Each segment must contain the entire change for its goal including its references and any reason or commentary. Never put a delimiter inside a goal or around an aside. Trim segments and join them with a single space in your head. The result must read as ONE coherent visitor message. Keep the punctuation that makes this work. A delimiter is invisible to the visitor. For a single sentence spanning several goals, keep the linking words within the segments. For a single goal with several sentences, keep them all in one segment.
Use each target, from, to and value phrase verbatim in its own segment, preserving spelling, case, hyphens, spaces and digits. Punctuation and quotes around a phrase are fine. Do not replace a phrase with a pronoun or name. A pronoun at the start has a selection on the board. Later pronouns refer back to the earlier change. Follow the goal order exactly. Do not add edits or factual questions.
A node creates a new box named by value. Rename assigns the new name in value. An arrow always starts at from and points to to, even if you mention the destination first. Colour changes the outline, background changes the interior fill. Shape and size use the named value exactly. Scale instead asks for one relative step larger or smaller in the supplied direction, with no explicit final size.
Write as a real person, with a different rhythm for each card. One segment may need a reason, an aside or a short anecdote. Use the optional context idea only where it sounds natural, keeping it with the numbered goal indicated by contextAt (counting from 1). Use the topic as background, without repeating the setting automatically. Vary the sentence construction and word order. The order hint concerns which detail is mentioned first within that goal. Voice and sentence are stylistic guidance. Exact references and meaning take priority. Avoid repetitive openings and a mechanical string of imperatives.`

export function publicBrief(plan,key){
  assert(plan.split==='train'&&plan.zone==='clauses99'&&plan.trail.length===1)
  const [whole]=plan.trail
  assert.equal(plan.steps.length,plan.goals.length)
  assert.equal(plan.program,plan.key)
  assert.equal(plan.program,digest([plan.scene,plan.focus,[whole.calls]]))
  assert.equal(plan.arguments,argumentKey(whole.calls))
  assert.deepEqual(whole.calls,plan.steps.flatMap(step=>step.calls))
  assert.equal(whole.effect,plan.steps.at(-1).effect)
  assert.equal(whole.focus,plan.steps.at(-1).focus)
  const {setting,sentence,voice,reason,reasonAt,mention}=plan.guide
  const goals=plan.goals.map((g,i)=>{
    const {action,references,value,spans}=g
    const intent=whole.intents[i]
    assert(actions.includes(action))
    assert.deepEqual(plan.steps[i].intents,[intent])
    assert.deepEqual(plan.steps[i].calls,intent.calls)
    assert.equal(intent.intent.action,action)
    assert.equal(intent.intent.value,value)
    assert.deepEqual(intent.hints.map(h=>[h.phrase,h.objects]),references.map(r=>[r.phrase,[r.object]]))
    assert.deepEqual(references.map(r=>r.role),action==='node'?[]:action==='arrow'?['from','to']:['target'])
    const input={action,order:mention[i]}
    for(const {role,phrase} of references)input[role]=phrase
    if(action==='scale'){
      assert(['grow','shrink'].includes(value))
      input.direction=value==='grow'?'larger':'smaller'
    }else if(value!==undefined)input.value=value
    const required=[input.target,input.from,input.to,input.value].filter(x=>x!==undefined)
    assert.deepEqual(required,spans)
    assert(required.every(s=>s&&typeof s==='string'&&!s.includes('|||')))
    return input
  })
  return {key,topic:setting,sentence,voice,contextIdea:reason,contextAt:reasonAt+1,goals}
}

export function allocate(plans,eligible){
  assert.equal(plans.length,10000)
  const assignments=[],packets=[],order=[]
  const argumentsSeen=new Set()
  for(let first=0;first<plans.length;first+=100){
    const group=plans.slice(first,first+100)
    const part=packets.length
    assert.equal(new Set(group.map(p=>p.family)).size,100)
    for(const n of [1,2,3,4])assert.equal(group.filter(p=>p.goals.length===n).length,25)
    for(const item of group){
      const {id,key,family}=item
      assert(eligible.has(family))
      assert(!argumentsSeen.has(item.arguments))
      argumentsSeen.add(item.arguments)
      assignments.push({id,key,family,campaign,part})
    }
    const cards=group.map(publicBrief)
    const packet={i:part,ids:group.map(p=>p.id),body:{system,messages:[{role:'user',content:JSON.stringify(cards)}]}}
    packets.push(packet)
    order.push({campaign,part,request:digest(packet)})
  }
  assert.equal(validateAssignments({[campaign]:packets},assignments),10000)
  return {assignments,packets,order}
}

function main(){
  const [meta]=load(top+'allocation.json')
  const manifest=JSON.parse(readFileSync(file(top+'manifest.json')))
  assert(!meta.preview&&!manifest.preview&&meta.split==='train')
  for(const [path,pin] of Object.entries(manifest.files))assert.equal(checksum(readFileSync(file(top+path))),pin)
  for(const [name,pin] of Object.entries(manifest.own))assert.equal(checksum(readFileSync(new URL(name,import.meta.url))),pin)
  const roster=JSON.parse(readFileSync(file(top+'roster.json')))
  assert.deepEqual(roster.locks.excludedParents,inherited().excludedParents)
  const eligible=new Set(roster.eligible)
  assert.equal(eligible.size,299)
  assert(roster.locks.excludedParents.every(k=>!eligible.has(k)))
  const raw=gunzipSync(readFileSync(file(top+'plans.jsonl.gz'))).toString()
  assert.equal(digest(raw),meta.sha256)
  const plans=raw.trimEnd().split('\n').map(JSON.parse)
  assert.equal(plans.length,meta.count)
  const {assignments,packets,order}=allocate(plans,eligible)
  const proof={campaign,writer:'opus',split:'train',inputs:digest(packets),plans:meta.sha256,
    index:digest(assignments),order:digest(order),n:plans.length,script:checksum(readFileSync(import.meta.filename))}
  const output=new Map([[top+'assignments.jsonl',assignments],[top+'order.jsonl',order],
    [base+'inputs.jsonl',packets],[base+'allocation.json',[proof]]])
  for(const [name,rows] of output)if(existsSync(file(name)))assert.deepEqual(load(name),rows,name)
  mk(base)
  for(const [name,rows] of output){
    if(!existsSync(file(name)))put(name,rows)
    assert.deepEqual(load(name),rows,name)
  }
  console.log({campaign,packets:packets.length,...proof})
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)main()
