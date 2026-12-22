// If changing just one slot is insufficient, enumerate coupled changes.
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {load,put,mk,render,nodes,execute,digest,shuffled,rng} from '../backward31/core.mjs'
const {runtime}=await openModel('wireVSS',{weights:false})
const base=load('subscription/stories/accepted.jsonl')
const book=new Map(load('subscription/stories/boards.jsonl').map(t=>[t.id,t.context]))
const folder='subscription/linked/'
mk(folder)
const rejected=[],items=[],packets=[],random=rng('linked35')
try{
 for(const r of base){
   const [a,b]=r.calls.slice(-2)
   if(!a||!b)continue
   const calls=structuredClone(r.calls)
   const last=calls.at(-1)
   let key
   if(a.type==='tool.draw-scale'&&b.type===a.type){
     last.args={...a.args}
     if(items.length%2===0)for(const c of calls.slice(-2))c.args.direction='p.shrink'
     key='scale twice'
   }else if(!r.history.length&&r.calls.length===5&&a.type==='tool.draw-arrow'&&b.type===a.type){
     last.args={from:b.args.to,to:items.length%2?a.args.from:a.args.to}
     key='reverse the dependency'
   }else continue
   let result
   try{result=execute(runtime,r.scene,calls,nodes(r.after).map(o=>o.label))}catch(e){rejected.push({id:r.id,error:e.message});continue}
   assert(!result.session.pending)
   const after=result.session.scene
   assert.notEqual(digest(render(after)),digest(render(r.scene)))
   items.push({id:r.id+'-linked',original:r.id,parent:r.parent,key,calls,after})
 }
 const instructions=load('subscription/gaps/inputs.jsonl')[0].body.system+' For size changes, the scale is tiny, small, medium, large, larger. Specify the number of size steps. When wiring three stages be precise about direction and name each stage in display order.'
 const index=new Map(base.map(r=>[r.id,r]))
 const pending=shuffled(items,random)
 while(pending.length){
   const used=new Set(),batch=[]
   for(let j=pending.length-1;j>=0&&batch.length<6;j--){
     if(used.has(pending[j].parent))continue
     used.add(pending[j].parent)
     batch.push(pending.splice(j,1)[0])
   }
   const rows=batch.map((t,key)=>{
    const r=index.get(t.original)
    return {key,context:book.get(t.parent),past:r.history.map(q=>[q.say,q.reply]),before:render(r.scene),after:render(t.after)}
   })
   packets.push({i:packets.length,ids:batch.map(q=>q.id),body:{system:instructions,messages:[{role:'user',content:JSON.stringify(rows)}]}})
 }
 for(const [k,v] of [["rejected.json",[rejected]],["alternatives.jsonl",items],['inputs.jsonl',packets]]){
  if(process.argv.includes('--check'))assert.deepEqual(load(folder+k),v)
  else put(folder+k,v)
 }
 console.log(items.length,packets.length)
}finally{await runtime.lib.close()}
