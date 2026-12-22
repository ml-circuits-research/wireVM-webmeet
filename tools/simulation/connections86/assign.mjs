// First execute the typed plan. Then reserve each plan for one writer.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {file,load,mk,put,digest} from '../backward31/core.mjs'
import {validateAssignments} from '../contrasts74/dispatch.mjs'
const mode=process.argv[2]??'connections86'
assert(['connections86','renames86'].includes(mode))
const rename=mode==='renames86'
const top='../'+mode+'/'
const [report]=load(top+'allocation.json')
const raw=gunzipSync(readFileSync(file(top+'plans.jsonl.gz'))).toString()
assert.equal(digest(raw),report.sha256)
const cases=raw.trimEnd().split('\n').map(JSON.parse)
assert.equal(cases.length,report.count)
const writers=['opus','sonnet','haiku'].map(v=>v+(rename?'rename86':'contrast86'))
const packets=Object.fromEntries(writers.map(c=>[c,[]]))
const registry=[],order=[]
const system=rename?`Write varied, natural English chat messages from people editing a diagram. Each key is one new author and board. The setting is context. Return a JSON object {"messages":[{"key":0,"say":"..."}]} with one item per key, in order. A turn lists every operation to ask for in one user message. For multiple turns separate the user messages with ||| and never write the assistant's words.
Each rename instruction gives the current reference first and the intended NEW label last. Preserve the exact name, spelling, case, digits, spaces and hyphens. When order is new label first, mention the new label earlier in the sentence, while keeping the same direction. Only use the given reference, which may be a selected node, a position or a pronoun. Do not name the node when it is described by a position or selection. Inspect is an introductory question about that item. Additional colour, shape and scale instructions are about their own nodes. Keep every operation. Do not ask for extras. Mix direct and indirect requests with real justifications. Sometimes quote a label, sometimes leave it unquoted. A scale change means larger or smaller than now. Sound like a person working with this particular board. Use the style and approximate length without quoting them. No other text outside JSON.`:`Write real, varied English user messages for a diagram editor. Each entry below is a different visitor and situation. Return just {"messages":[{"key":0,"say":"..."}]} with one record for every key, in order. For several turns put only the visitor messages in say, separated by |||. Never invent any assistant reply.
A turn lists all the actions requested in ONE message, in the order they should happen. In ["arrow",A,B] the link must run FROM A TO B. If "destination first" is requested, say B before A in the wording but keep A as the origin. Named ends should use the exact label and casing. You can quote them. Descriptions of positions and the selected item, including pronouns like it, are the exact references to use. Do not reveal the name behind a description. An inspect turn asks about the given node; that item is now in focus in the next turn. Colour and shape are direct changes, keep the supplied values. A scale request asks to grow or shrink by a step relative to now, use whatever natural wording works. For several arrows make a coherent route, decision, fork, merge or set of links. You can reuse labels without repeating all of them in the wording. Do not add unrelated actions.
Take the setting as background, not as a script. The user is at work on this board, describing a real process, a concern, or a specific diagram change. Match the desired length roughly. Mix bare requests with loosely phrased instructions, rationale, notes between colleagues, incomplete sentences, polite requests, or a contrast with how things used to work. The style hints are optional if they clash with the setting. Let it sound like many different people. Avoid stock openings, decorative filler, self-reference, instructions to the writer, tool jargon or describing things the user is not asking to change. Use unambiguous direction even in longer remarks. Give just the requested one or two turns per visitor.`
for(let i=0;i<cases.length;i+=100){
  const campaign=writers[order.length%writers.length]
  const part=packets[campaign].length
  const group=cases.slice(i,i+100)
  assert.equal(group.length,100)
  for(const p of group){
    assert.equal(p.key,digest([p.scene,p.focus,p.trail.map(r=>r.calls)]))
    assert.equal(p.split,'train')
    registry.push({campaign,part,id:p.id,key:p.key,family:p.family})
  }
  const tasks=group.map(({trail,guide},key)=>({key,...guide,
    turns:trail.map(t=>t.intents.map(({intent,hints})=>[intent.action,...hints.map(h=>h.phrase),...intent.value?[intent.value]:[]]))}))
  const messages=[{role:'user',content:JSON.stringify(tasks)}]
  const packet={i:part,ids:group.map(p=>p.id),body:{system,messages}}
  packets[campaign].push(packet)
  order.push({campaign,part,request:digest(packet)})
}
assert.equal(validateAssignments(packets,registry),report.count)
function write(name,items){
  if(!existsSync(file(name)))put(name,items)
  assert.deepEqual(load(name),items)
}
write(top+'assignments.jsonl',registry)
write(top+'order.jsonl',order)
for(const campaign of writers){
  const dest='subscription/'+campaign+'/'
  mk(dest)
  const batch=packets[campaign]
  write(dest+'inputs.jsonl',batch)
  write(dest+'allocation.json',[{campaign,writer:campaign.split(rename?'rename':'contrast')[0],split:'train',
    inputs:digest(batch),plans:report.sha256,index:digest(registry),order:digest(order),n:batch.length*100}])
  console.log(campaign,batch.length)
}
