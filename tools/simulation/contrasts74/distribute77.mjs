// Continue with only the unclaimed IDs. Include fixed claims in the global uniqueness check.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {file,load,mk,put,digest} from '../backward31/core.mjs'
import {validateAssignments} from './dispatch.mjs'
const top='../contrasts74/revision77/'
const [summary]=load(top+'allocation.json')
const text=gunzipSync(readFileSync(file(top+'plans.jsonl.gz'))).toString()
assert.equal(digest(text),summary.sha256)
const goals=new Map(text.trimEnd().split('\n').map(JSON.parse).map(g=>[g.id,g]))
const source='opuscontrast74'
const original=load('subscription/'+source+'/inputs.jsonl')
assert.equal(digest(original),summary.inputs)
const system=original[0].body.system+`
Important distinctions for this assignment:
- A size request uses an absolute named setting. Write the exact size supplied. A scale request means grow or shrink by ONE step relative to now. Use natural comparative language, without naming a size setting.
- Colour applies to the node itself. Background means explicitly changing its fill or background. For background include the word background and the exact colour.
- An aside is a visitor's short, natural comment on something else in their life. No names from the board, no questions, no instructions or changes. For a middle inspect, ask a fresh question on that node. The user's pronoun after it refers to the newly discussed node. A final explicit name always refers to that named node.
Use the exact written references even in a short reply, including articles and number words. Do not add explanatory stage directions.`
const voices=['sonnet','haiku','opus'].map(w=>w+'contrast77')
const batches={[source]:original.slice(0,summary.fixed),...Object.fromEntries(voices.map(c=>[c,[]]))}
const register=[],order=[]
for(const packet of original){
  const {i,ids}=packet
  const fixed=i<summary.fixed
  const campaign=fixed?source:voices[(i-summary.fixed)%voices.length]
  const section=ids.map(id=>goals.get(id))
  const part=fixed?i:batches[campaign].length
  for(const p of section){
    assert.equal(p.key,digest([p.scene,p.trail.map(t=>t.calls)]))
    register.push({id:p.id,key:p.key,campaign,part,group:i})
  }
  if(fixed){
    assert.equal(digest(load('subscription/'+source+'/part-'+i+'.jsonl')[0]),summary.receipts[i])
  }else{
    assert(!existsSync(file('subscription/'+source+'/sent-'+i+'.json')))
    const tasks=section.map(({trail,guide},key)=>({key,hint:guide,
      turns:trail.map(t=>t.intents.map(({intent,hints})=>[intent.action,...hints.map(h=>h.phrase),...intent.value?[intent.value]:[]]))}))
    const messages=[{role:'user',content:JSON.stringify(tasks)}]
    batches[campaign].push({i:part,ids,body:{system,messages}})
  }
  order.push({campaign,part,request:digest(batches[campaign][part])})
}
assert.equal(validateAssignments(batches,register),summary.count)
function persist(key,data){
  if(!existsSync(file(key)))put(key,data)
  assert.deepEqual(load(key),data)
}
persist(top+'assignments.jsonl',register)
persist(top+'order.jsonl',order)
for(const campaign of voices){
  const packets=batches[campaign],dest='subscription/'+campaign+'/'
  mk(dest)
  persist(dest+'inputs.jsonl',packets)
  const n=packets.reduce((total,p)=>total+p.ids.length,0)
  persist(dest+'allocation.json',[{campaign,writer:campaign.split('contrast')[0],split:'train',
    inputs:digest(packets),plans:summary.sha256,index:digest(register),order:digest(order),n}])
  console.log(campaign,n,packets.length)
}
