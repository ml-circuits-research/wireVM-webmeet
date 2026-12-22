// Only verified public hints leave the training store. Every situation is assigned once.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {file,load,mk,put,digest} from '../backward31/core.mjs'
import {validateAssignments} from '../contrasts74/dispatch.mjs'
import {system} from './briefs.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {openState,readState} from '../../../wireVMTools/common/state.mjs'
import {trainingSession} from '../live55/world.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const top='../twins88/'
const [report]=load(top+'allocation.json')
const raw=gunzipSync(readFileSync(file(top+'plans.jsonl.gz'))).toString()
assert.equal(digest(raw),report.sha256)
const plans=raw.trimEnd().split('\n').map(JSON.parse)
assert.equal(plans.length,report.count)
assert.equal(report.count,3000)
const writers=['opus','sonnet','haiku'].map(v=>v+'twins88')
const packets=Object.fromEntries(writers.map(c=>[c,[]]))
const registry=[],order=[]
function publicBrief(p,key){
  assert.equal(p.split,'train')
  assert.equal(p.trail.length,1)
  assert.deepEqual(p.trail[0].calls,p.calls)
  // Knowledge reads commit the scene reconstructed from the SOP graph.
  // The order of object properties can change while their values stay equal.
  const scene=categoryScene(p)
  assert.deepEqual(scene,p.scene)
  assert.equal(p.trail[0].effect,digest(scene))
  assert.equal(p.trail[0].focus,p.focus)
  const args=p.calls.map(c=>[c.type,Object.entries(c.args).sort()])
  assert.equal(p.key,digest([digest([p.scene,p.focus,args,p.openingAxis]),p.guide]))
  const {category,person,setting,tone,length,purpose,term,relation}=p.guide
  assert.equal(category,p.category)
  const input={category,person,setting,tone,length,purpose}
  if(category==='knowledge'){
    assert.equal(p.proof.subject,term)
    assert(p.proof.records.length&&p.proof.values.length&&p.proof.citations.length)
    Object.assign(input,{term,relation})
  }else{
    assert.equal(p.proof.question,p.reply)
    assert.equal(p.proof.axis,p.openingAxis)
  }
  assert.deepEqual(input,p.guide)
  assert(Object.values(input).every(value=>typeof value==='string'&&value.length))
  return {key,...input}
}
function categoryScene(p){
  if(p.category!=='knowledge')return p.scene
  return readState(runtime.host,openState(runtime.host,trainingSession(p.scene,p.focus))).scene
}
for(let i=0;i<plans.length;i+=100){
  const campaign=writers[order.length%writers.length]
  const part=packets[campaign].length
  const group=plans.slice(i,i+100)
  assert.equal(group.length,100)
  const tasks=group.map(publicBrief)
  assert.equal(new Set(group.map(p=>p.category+'/'+!!p.board)).size,6)
  for(const p of group)registry.push({campaign,part,id:p.id,key:p.key,family:p.family})
  const messages=[{role:'user',content:JSON.stringify(tasks)}]
  const packet={i:part,ids:group.map(p=>p.id),body:{system,messages}}
  packets[campaign].push(packet)
  order.push({campaign,part,request:digest(packet)})
}
assert.equal(validateAssignments(packets,registry),report.count)
await runtime.lib.close()
function write(name,rows){
  if(!existsSync(file(name)))put(name,rows)
  assert.deepEqual(load(name),rows)
}
write(top+'assignments.jsonl',registry)
write(top+'order.jsonl',order)
for(const campaign of writers){
  const dest='subscription/'+campaign+'/'
  mk(dest)
  const batch=packets[campaign]
  assert.equal(batch.length,10)
  write(dest+'inputs.jsonl',batch)
  write(dest+'allocation.json',[{campaign,writer:campaign.split('twins')[0],split:'train',
    inputs:digest(batch),plans:report.sha256,index:digest(registry),order:digest(order),n:batch.length*100}])
  console.log(campaign,batch.length)
}
