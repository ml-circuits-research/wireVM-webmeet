// Offline counterfactuals. Only the argument of a typed training action changes.
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {load,put,mk,render,nodes,execute,digest,shuffled,rng} from '../backward31/core.mjs'
const {runtime}=await openModel('wireVSS',{weights:false})
const base=load('subscription/stories/accepted.jsonl')
const book=new Map(load('subscription/stories/boards.jsonl').map(t=>[t.id,t.context]))
const folder='subscription/gaps/'
mk(folder)
const candidates=[],counts={},seen=new Set()
const random=rng('alternate35')
const write=(k,r)=>process.argv.includes('--check')?assert.deepEqual(load(folder+k),JSON.parse(JSON.stringify(r))):put(folder+k,r)
const values=r=>nodes(r.after).flatMap(o=>[o.label,o.colour,o.shape])
const simple=o=>[o.label,o.colour,o.shape,o.size]
const same=(a,b)=>digest(render(a))===digest(render(b))
function attempt(r,calls){
 try{
  const result=execute(runtime,r.scene,calls,values(r))
  if(!result.session.pending)return result.session.scene
 }catch{}
}
try{
 for(const r of base){
  const original=r.calls
  for(let i=1;i<original.length;i++){
   const a=original[i-1],b=original[i]
   const previous=Object.values(a.args).filter(s=>s.startsWith('obj'))
   if(!previous.length)continue
   const before=attempt(r,original.slice(0,i))
   if(!before)continue
   const choices=nodes(before)
   for(const [slot,value] of Object.entries(b.args)){
    if(!choices.some(q=>q.id===value))continue
    const reuse=previous.includes(value)
    const key=[a.type,b.type,slot,choices.length,i].join('/')
    const totals=counts[key]??={same:0,different:0,sameAvailable:0,differentAvailable:0}
    totals[reuse?'same':'different']++
    for(const option of shuffled(choices,random)){
      if(previous.includes(option.id)===reuse)continue
      const c={type:b.type,args:{...b.args,[slot]:option.id}}
      const calls=[...original.slice(0,i),c]
      const after=attempt(r,calls)
      if(!after||same(before,after)||same(r.scene,after))continue
      const hash=digest([r.parent,r.scene,after])
      if(seen.has(hash))continue
      seen.add(hash)
      totals[reuse?'differentAvailable':'sameAvailable']++
      candidates.push({id:r.id+'-alt-'+i+'-'+slot,original:r.id,parent:r.parent,key,reuse:!reuse,calls,after})
      break
    }
   }
  }
 }
 const picked=candidates.filter(t=>!counts[t.key][t.reuse?'same':'different'])
 const index=new Map(base.map(r=>[r.id,r]))
 const instructions='Write the next English whiteboard message from the person in each case. You see the conversation so far and two snapshots before and after the changes the person wants. The row lists name/colour/shape/size. Arrows are [source,destination]. Describe ALL changes and nothing else. For an empty board explain the process first in natural sentences, introduce each stage name in row order, then describe the intended directed connections, including branches precisely. For later turns sound like a colleague continuing this conversation. Preserve exact spelling, casing and spaces in every requested label. Give the desired colours and shapes by name. Do not use a checklist or machine notation. Write a single human message per case. Return JSON {"messages":[{"key":0,"say":"..."}]}.'
 const packets=[]
 let pending=shuffled(picked,random)
 while(pending.length){
  const used=new Set(),batch=[]
  pending=pending.filter(t=>{
   if(used.has(t.parent)||batch.length>=6)return true
   used.add(t.parent)
   batch.push(t)
   return false
  })
  const rows=batch.map((t,key)=>{
   const r=index.get(t.original)
   return {key,context:book.get(t.parent),past:r.history.map(q=>[q.say,q.reply]),before:render(r.scene),after:render(t.after)}
  })
  packets.push({i:packets.length,ids:batch.map(q=>q.id),body:{system:instructions,messages:[{role:'user',content:JSON.stringify(rows)}]}})
 }
 write('counts.json',[counts])
 write('alternatives.jsonl',picked)
 write('inputs.jsonl',packets)
 console.log(Object.keys(counts).length,candidates.length,picked.length,packets.length)
}finally{await runtime.lib.close()}
