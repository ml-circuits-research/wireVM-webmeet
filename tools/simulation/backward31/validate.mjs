// Blind comparison after authors, independent interpreter and reader have finished.
// No changes to a checker interpretation are permitted here.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as equal} from 'node:util'
import {readFileSync} from 'node:fs'
import {openModel} from '../../../models/common/release.mjs'
import {load,put,digest,nodes,replay,render,file,supplement} from './core.mjs'
const bench=new URL('../../../../nlu-demo/benchmarks/webmeet/cases/context/',import.meta.url)
const held=new Set()
const key=s=>s.normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase()
const labels=p=>readFileSync(new URL(p,bench),'utf8').trimEnd().split('\n').map(JSON.parse)
for(const r of labels('clutter/requests.jsonl'))held.add(key(r.say))
for(const r of labels('references31/pairs.jsonl'))
 for(const s of [r.last,r.detour,...r.branches.map(b=>b.request)])if(s)held.add(key(s))
const goals=new Map(load('goals.jsonl').map(t=>[t.parent,t]))
const requests=load('requests.jsonl')
const lines=p=>{const s=readFileSync(file(p),'utf8').trim();return s?s.split('\n').map(JSON.parse):[]}
const usable=new Map(lines('reachable.jsonl').map(r=>[r.id,r]))
const unreachable=new Map(lines('unreachable.jsonl').map(r=>[r.id,r.error]))
assert.equal(usable.size+unreachable.size,requests.length)
const readings=new Map(load('readings.jsonl').map(t=>[t.input,t]))
const proposals=new Map()
const inputs=load('jobs/sol-a.inputs.jsonl'),outputs=load('jobs/sol-a.outputs.jsonl')
assert.equal(inputs.length,outputs.length)
for(const row of outputs){
 const expected=inputs[row.i]
 assert.equal(row.request,digest(expected.body))
 assert.deepEqual(row.ids,expected.ids)
 const prompts=JSON.parse(expected.body.messages.at(-1).content)
 row.ids.forEach((id,j)=>{
   assert(!proposals.has(id))
   proposals.set(id,{job:row.id,i:row.i,prompt:prompts[j],response:row.output?.[j]??{error:row.error??'Missing result'}})
 })
}
assert.equal(proposals.size,requests.filter(t=>!t.error).length)
const {runtime}=await openModel('wireVSS',{weights:false})
const results=[],groups=new Map()
try{
 for(const r of requests){
   const {id,writer,parent,size,branch}=r
   const g=goals.get(parent)
   const b=g.branches[branch]
   const report={id,writer,parent,size,branch,how:g.how,operations:b.calls.map(c=>c.type),
    authored:!r.error,matched:false,reachable:usable.has(id),overlap:false,shape:readings.get(digest(r.say??''))?.shape,
    readerError:unreachable.get(id),status:'pending'}
   results.push(report)
   if(!groups.has(parent))groups.set(parent,[])
   groups.get(parent).push(report)
   if(r.error){report.status='generation';report.reason=r.error;continue}
   report.overlap=[r.say,r.earlier].filter(Boolean).some(t=>held.has(key(t)))
   const {job,i,prompt,response}=proposals.get(id)
   assert.deepEqual(prompt.original,render(g.scene))
   assert.equal(prompt.request,r.say)
   assert.equal(prompt.previousUser??null,r.earlier)
   assert.equal(prompt.editorReply??null,r.reply)
   assert.deepEqual(Object.keys(prompt).sort(),(r.earlier?['editorReply','key','original','previousUser','request']:['key','original','request']))
   Object.assign(report,{job,index:i})
   if(response.manner)report.manner=response.manner
   if(response.error){report.status='checkerError';report.reason=response.error;continue}
   if(response.status!=='clear'){report.status=response.status;continue}
   if(response.inspected!==(b.referent??'')){report.status='priorMismatch';continue}
   const scene=g.scene
   const find=label=>{
     const index=nodes(scene).findIndex(o=>o.label===label)
     if(index<0)throw Error('No exact original node')
     return index
   }
   try{
     const changes=response.changes.map(({field,target,value})=>{
       if(field==='add'&&target!=='')throw Error('New node cannot have a target')
       return [field==='add'?-1:find(target),field,field==='arrow'?find(value):value]
     })
     const {session}=replay(runtime,scene,changes)
     report.checkerAfter=digest(session.scene)
     report.goal=digest(b.goal)
     report.matched=equal(session.scene,b.goal)&&!session.pending
     report.status=report.matched?'matched':'differentScene'
   }catch(e){report.status='invalidPlan';report.reason=e.message.slice(0,180)}
 }
}finally{await runtime.lib.close()}
const accepted=[]
const scored=rows=>rows.every(t=>t.matched&&t.reachable&&!t.overlap&&(!t.manner||t.manner===t.how))
if(['control','balanced'].includes(supplement)){
 for(const r of results)if(r.matched)assert(r.manner)
}
for(const [parent,rows] of groups){
 assert.equal(rows.length,goals.get(parent).branches.length)
 const sibling=goals.get(parent).sibling
 const eligible=scored(rows)&&(!sibling||scored(groups.get(sibling)))
 for(const t of rows){
   t.accepted=eligible
   if(!eligible){
     if(t.matched)t.status=t.overlap?'overlap':!t.reachable?'unreachable':t.manner&&t.manner!==t.how?'wrongManner':'otherBranch'
     continue
   }
   const r=usable.get(t.id)
   assert.equal(r.split,'train')
   assert.equal(r.parent,parent)
   if(rows.length===2){
     const other=usable.get(rows[1-t.branch].id)
     assert.deepEqual(r.scene,other.scene)
     assert.equal(r.focus,other.focus)
     assert.equal(r.say,other.say)
     if(supplement==='control')assert.deepEqual(r.after,other.after)
     else assert.notDeepEqual(r.after,other.after)
     assert.notEqual(r.history[0].say,other.history[0].say)
   }
   accepted.push(r)
 }
}
assert.equal(results.length,[...goals.values()].reduce((n,r)=>n+r.branches.length,0))
const records=[['verification.jsonl',results],['accepted.jsonl',accepted]]
for(const [f,data] of records){
 if(process.argv.includes('--check'))assert.deepEqual(load(f),JSON.parse(JSON.stringify(data)))
 else put(f,data)
}
console.log('Total',results.length,'match',results.filter(r=>r.matched).length,'accepted',accepted.length)
