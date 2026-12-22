// One verified edit and one verified non-edit per scene. No example of
// wording or gold answer from a development set ever enters a prompt.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {file,load,mk,put,digest} from '../backward31/core.mjs'
import {validateAssignments} from '../contrasts74/dispatch.mjs'

const system=`Write realistic English messages from visitors discussing diagrams. For each of 50 situations write TWO distinct short messages, one per numbered key. The two people have the same board. The first wants exactly one change. The second is making a remark with NO request or question. Both should mention the same distinguishing details. These are alternative messages, not two turns of a conversation.
Return {"messages":[{"key":0,"say":"..."}, ...]} as valid JSON, 100 different numbered entries, keys 0 to 99, in order. No headings, scripts, speaker labels, explanations or tool language.
For editKey, use the setting, frame and order as writing directions. A colour changes the outline, background means the interior fill, size is a named size, and scale is one relative step. Arrow always runs from the reference marked from to the reference marked to. A rename gives the new label. Node creates one named node. Use only the specified target description, even when that means a pronoun or a position, so a descriptive reference never reveals the hidden name.
For remarkKey, describe or recall something naturally. Do not ask the app to do anything. Make it plausible even when it refers to a previous draft or an idea that was dropped. Avoid making every remark a refusal or negation. A statement about a past change, an anecdote, a thing someone tried, or a preference can sound very close to a request.
In both keys keep all spans verbatim with their case, numbers, spaces and punctuation, including the colour or new name when present. Punctuation around a span is fine. The order of mention may change. Vary the cadence and syntax, questions, fragments, imperatives, casual comments before or after an edit, professional shorthand, a reason for one change. No repeated sentence molds or fixed opening. Let names sound like part of a real conversation. Each message stands alone.`
const campaign='opuscontrasts96'
const top='../contrasts96/'
const [meta]=load(top+'allocation.json')
const raw=gunzipSync(readFileSync(file(top+'plans.jsonl.gz'))).toString()
assert.equal(digest(raw),meta.sha256)
const plans=new Map(raw.trimEnd().split('\n').map(line=>{
  const item=JSON.parse(line)
  assert.equal(item.split,'train')
  return [item.id,item]
}))
const tasks=load(top+'tasks.jsonl')
assert.equal(plans.size,meta.count)
assert.equal(tasks.length*2,plans.size)
assert.equal(plans.size%100,0)
const claim=[],packets=[],order=[]
for(let pos=0;pos<tasks.length;pos+=50){
  const part=packets.length
  const ids=[]
  const batch=tasks.slice(pos,pos+50).map((t,i)=>{
    const {family,ids:owners,keys,goal,guide}=t
    const [edit,remark]=owners.map(k=>plans.get(k))
    assert.equal(edit.twin,remark.id)
    assert.equal(remark.twin,edit.id)
    assert.equal(edit.kind,'edit')
    assert.equal(remark.kind,'remark')
    assert.deepEqual(remark.scene,edit.scene)
    assert.equal(remark.focus,edit.focus)
    assert.deepEqual([edit.key,remark.key],keys)
    for(const p of [edit,remark]){
      assert.equal(p.family,family)
      assert.deepEqual(p.goal,goal)
      ids.push(p.id)
      claim.push({id:p.id,family,key:p.key,campaign,part})
    }
    const {action,value,spans}=goal
    const references=goal.references.map(({role,phrase})=>[role,phrase])
    return {editKey:i*2,remarkKey:i*2+1,action,value,references,spans,...guide}
  })
  const item={i:part,ids,body:{system,messages:[{role:'user',content:JSON.stringify(batch)}]}}
  packets.push(item)
  order.push({campaign,part,request:digest(item)})
}
assert.equal(validateAssignments({[campaign]:packets},claim),plans.size)
const earlier=['connections86','renames86','twins88','interleave88']
const keys=new Set(claim.map(t=>t.key))
for(const name of earlier){
  for(const r of load('../'+name+'/assignments.jsonl')){
    assert(!keys.has(r.key)&&!plans.has(r.id),'Prior situation in '+name)
  }
}
const base='subscription/'+campaign+'/'
const outputs=new Map([[top+'assignments.jsonl',claim],[top+'order.jsonl',order],[base+'inputs.jsonl',packets],
  [base+'allocation.json',[{campaign,writer:'opus',split:'train',inputs:digest(packets),plans:meta.sha256,
    tasks:digest(tasks),index:digest(claim),order:digest(order),n:plans.size}]]])
for(const [path,rows] of outputs)if(existsSync(file(path)))assert.deepEqual(load(path),rows)
mk(base)
for(const [path,rows] of outputs){
  if(!existsSync(file(path)))put(path,rows)
  assert.deepEqual(load(path),rows)
}
console.log({campaign,plans:plans.size,packets:packets.length,index:digest(claim)})
