// First execute the typed plan. Then reserve each plan for one writer.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {file,load,mk,put,digest} from '../backward31/core.mjs'
import {validateAssignments} from '../contrasts74/dispatch.mjs'
const top='../connections86/'
const [report]=load(top+'allocation.json')
const raw=gunzipSync(readFileSync(file(top+'plans.jsonl.gz'))).toString()
assert.equal(digest(raw),report.sha256)
const cases=raw.trimEnd().split('\n').map(JSON.parse)
assert.equal(cases.length,report.count)
const writers=['opuscontrast86','sonnetcontrast86','haikucontrast86']
const packets=Object.fromEntries(writers.map(c=>[c,[]]))
const registry=[],order=[]
const system=`Write real, varied English user messages for a diagram editor. Each entry below is a different visitor and situation. Return just {"messages":[{"key":0,"say":"..."}]} with one record for every key, in order. For several turns put only the visitor messages in say, separated by |||. Never invent any assistant reply.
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
  write(dest+'allocation.json',[{campaign,writer:campaign.split('contrast')[0],split:'train',
    inputs:digest(batch),plans:report.sha256,index:digest(registry),order:digest(order),n:batch.length*100}])
  console.log(campaign,batch.length)
}
