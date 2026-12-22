// Freeze the verified training plans before dispatch. Only the explicitly
// projected visitor brief goes into a writer's message.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {file,load,mk,put,digest} from '../backward31/core.mjs'
import {validateAssignments} from '../contrasts74/dispatch.mjs'

const top='../interleave88/'
const [report]=load(top+'allocation.json')
const raw=gunzipSync(readFileSync(file(top+'plans.jsonl.gz'))).toString()
assert.equal(digest(raw),report.sha256)
const plans=raw.trimEnd().split('\n').map(JSON.parse)
assert.equal(plans.length,report.count)
assert(plans.length>0&&plans.length%100===0)
const writers=['opus','sonnet','haiku'].map(v=>v+'interleave88')
const packets=Object.fromEntries(writers.map(c=>[c,[]]))
const registry=[],order=[]

const system=`Write one fresh English chat message per visitor. Return only {"messages":[{"key":0,"say":"..."}]} with each supplied key once, in order. Each say is a single visitor turn. Weave the steps into that turn in the listed order, each exactly once. Never write the assistant's words.
The previous question is context. For a reply step, use the personal incident in the sample to answer that question in fresh words. Keep the person's attitude and concrete experience. Ignore EVERY task, question, diagram detail and label inside the sample. Do not quote the sample or repeat the previous question. If unanswered is true, leave that question open and say nothing about yourself.
An ask step gives a term and the fact sought. Ask for that fact without supplying or guessing the answer. Preserve the exact term. For two asks include both questions.
For board changes keep every name, reference and value exactly as given, including case and punctuation. You may quote names. Arrow goes from the first reference to the second. Rename changes the first reference to the new label. Node adds a node. Colour, shape and size set the given value. Scale grows or shrinks one step. If mentionFirst is given, change only the order of mention within the arrow or rename, never its meaning. Keep pronouns and position descriptions as supplied.
Do only the listed steps. Let the setting suggest a reason to write. Mix quick, messy, clipped or emphatic messages with longer, thoughtful ones. Vary openings, rhythm and transitions. A natural change of topic is fine. No lists, speaker tags, scores, headings or commentary.`

function text(value){
  assert(typeof value==='string'&&value.trim())
  return value
}
function publicBrief(p,key){
  assert.equal(p.split,'train')
  assert.equal(p.verified,true,p.id)
  assert(p.id&&p.key&&p.family&&Array.isArray(p.order)&&p.order.length)
  const input={key},steps=new Map()
  if(p.board){
    const {changes,guide}=p.board
    if(guide.setting)input.setting=text(guide.setting)
    if(guide.order)input.mentionFirst=text(guide.order)
    for(const [i,change] of changes.entries()){
      assert(['arrow','rename','node','colour','shape','size','scale'].includes(change[0]))
      assert.equal(change.length,change[0]==='node'?2:3)
      steps.set('draw'+i,change.map(text))
    }
  }
  if(p.fact2)assert(p.fact&&p.fact.id!==p.fact2.id)
  for(const token of ['fact','fact2']){
    const fact=p[token]
    if(!fact)continue
    const {entity,topic}=fact.guide
    assert.equal(entity,fact.entity)
    steps.set(token,['ask',text(entity),text(topic)])
  }
  const question=p.profile?.question??p.context?.q?.question
  if(question)input.previousQuestion=text(question)
  if(p.order.includes('profile')){
    assert.equal(p.profile.guide.question,input.previousQuestion)
    steps.set('profile',['reply',text(p.profile.guide.earlierMessage)])
  }else if(question)input.unanswered=true
  // A permutation check catches repeated slots and omitted goals, including
  // two questions about distinct facts or several changes of the same kind.
  assert.deepEqual([...p.order].sort(),[...steps.keys()].sort(),p.id)
  input.steps=p.order.map(token=>steps.get(token))
  return input
}

for(let i=0;i<plans.length;i+=100){
  const campaign=writers[order.length%writers.length]
  const part=packets[campaign].length
  const group=plans.slice(i,i+100)
  assert.equal(group.length,100)
  const tasks=group.map(publicBrief)
  for(const {id,key,family} of group)registry.push({campaign,part,id,key,family})
  const messages=[{role:'user',content:JSON.stringify(tasks)}]
  const packet={i:part,ids:group.map(p=>p.id),body:{system,messages}}
  packets[campaign].push(packet)
  order.push({campaign,part,request:digest(packet)})
}
assert.equal(validateAssignments(packets,registry),report.count)

// Source families can reappear in joint training. A whole plan must have one owner.
const keys=new Set(registry.map(r=>r.key)),ids=new Set(registry.map(r=>r.id))
for(const prior of ['connections86','renames86','twins88']){
  const path='../'+prior+'/assignments.jsonl'
  if(existsSync(file(path)))for(const r of load(path)){
    assert(!keys.has(r.key)&&!ids.has(r.id),'Existing assignment in '+prior+' for '+r.id)
  }
}
const outputs=new Map([[top+'assignments.jsonl',registry],[top+'order.jsonl',order]])
for(const campaign of writers){
  const dest='subscription/'+campaign+'/'
  const batch=packets[campaign]
  if(!batch.length)continue
  outputs.set(dest+'inputs.jsonl',batch)
  outputs.set(dest+'allocation.json',[{campaign,writer:campaign.split('interleave')[0],split:'train',
    inputs:digest(batch),plans:report.sha256,index:digest(registry),order:digest(order),n:batch.length*100}])
}
// Check all prior manifests before writing any missing file. A second invocation
// can complete an interrupted allocation but cannot change a previous assignment.
for(const [name,rows] of outputs)if(existsSync(file(name)))assert.deepEqual(load(name),rows,name)
for(const [name,rows] of outputs){
  if(!existsSync(file(name))){
    mk(name.slice(0,name.lastIndexOf('/')))
    put(name,rows)
  }
  assert.deepEqual(load(name),rows,name)
}
for(const campaign of writers)console.log(campaign,packets[campaign].length)
