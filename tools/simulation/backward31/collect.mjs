// Read logged generations, report structural failures, retain twin identifiers.
import {load,put,render,digest} from './core.mjs'
import assert from 'node:assert/strict'
const [kind='final']=process.argv.slice(2)
export function entries(task){
 const stem='jobs/'+task+'-a'
 const rows=load(stem+'.outputs.jsonl'),prompts=load(stem+'.inputs.jsonl')
 const byId=new Map()
 for(const r of rows){
   assert.equal(digest(prompts[r.i].body),r.request)
   assert.deepEqual(r.ids,prompts[r.i].ids)
   r.ids.forEach((id,j)=>{
     assert(!byId.has(id))
     byId.set(id,{job:r.id,index:r.i,...(r.output?.[j]??{error:r.error||'Missing output'})})
   })
 }
 if(kind!=='smoke')assert.equal(prompts.length,rows.length)
 return byId
}
const byId=new Map([...entries('opus'),...entries('qwen')])
const rows=[]
for(const g of load('goals.jsonl')){
 const w=byId.get(g.parent)
 if(kind==='smoke'&&!w)continue
 assert(w)
 for(const [branch,b] of g.branches.entries()){
   const say=w.say?.trim(),earlier=w.earlier?.[branch]?.trim()
   const error=w.error||(!say||!Array.isArray(w.earlier)||w.earlier.length!==(b.reply?2:0)||(b.reply&&!earlier)?'Incomplete user request':null)
   rows.push({id:g.parent+'-'+branch,parent:g.parent,writer:g.writer,size:g.size,job:w.job,index:w.index,branch,
     original:render(g.scene),earlier:earlier??null,reply:b.reply,say:say??null,error})
 }
}
if(kind==='smoke')put('smoke-requests.jsonl',rows.slice(0,12))
else{
 assert.equal(rows.length,1008)
 put('requests.jsonl',rows)
}
console.log({count:rows.length,errors:rows.filter(r=>r.error).length})
