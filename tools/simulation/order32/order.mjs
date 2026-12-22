// Offline supervision only. The checker sees the original board and user message.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {openModel} from '../../../models/common/release.mjs'
import {root,nodes,replay,program,digest} from '../backward31/core.mjs'
const paired=process.argv.includes('--paired')
const study=paired?'order33':'order32'
const batch=paired?'timeline':'multiple'
const out=new URL('../../../runs/'+study+'/',import.meta.url)
mkdirSync(out,{recursive:true})
const load=path=>readFileSync(join(root,path),'utf8').trimEnd().split('\n').map(JSON.parse)
const save=(key,rows)=>{
 const data=rows.map(x=>JSON.stringify(x)).join('\n')+'\n'
 const path=new URL(key+'.jsonl',out)
 if(process.argv.includes('--check'))assert.equal(readFileSync(path,'utf8'),data)
 else writeFileSync(path,data,{flag:'wx'})
}
const base=paired?readFileSync(new URL('../order32/scene.jsonl',out),'utf8').trimEnd().split('\n').map(JSON.parse):[...load('accepted.jsonl'),...load('subscription/retry/accepted.jsonl')].filter(x=>!x.history.length)
const indexByParent=new Map(base.map((r,j)=>[r.parent,j]))
const prefix='subscription/'+batch+'/'
const ancestry=new Map(load(prefix+'goals.jsonl').map(g=>[g.parent,g.previous]))
const novel=load(prefix+'accepted.jsonl')
const approvals=new Map(load(prefix+'verification.jsonl').map(r=>[r.id,r]))
const labels=new Map()
for(const line of load(prefix+'jobs/sol-a.outputs.jsonl')){
 line.ids.forEach((id,k)=>{
   assert(!labels.has(id))
   labels.set(id,{id:line.id,i:line.i,reading:line.output?.[k]})
 })
}
const {runtime}=await openModel('wireVSS',{weights:false})
try{
 const seen=new Set(base.map(r=>digest([r.scene,r.say])))
 const scene=[...base],request=[...base],audit=[]
 for(const row of novel){
   const {scene:s,calls,id,after}=row
   assert(row.split==='train'&&!row.history.length&&[1,2].includes(calls.length))
   const goal=approvals.get(id)
   const l=labels.get(id)
   assert(goal.accepted&&goal.job===l.id&&goal.index===l.i&&l.reading.status==='clear')
   const report={id,job:l.id,batch:l.i,canonical:digest(calls),steps:calls.length}
   if(paired){
     report.original=indexByParent.get(ancestry.get(row.parent))
     const original=base[report.original]
     assert(original&&original.calls.length===2)
     assert.deepEqual(calls,original.calls)
     assert.deepEqual(row.scene,original.scene)
     assert.deepEqual(row.after,original.after)
     const normalize=t=>t.normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase()
     if(normalize(row.say)===normalize(original.say)){
       report.skip='same wording'
       audit.push(report)
       continue
     }
   }
   audit.push(report)
   const hash=digest([s,row.say])
   if(seen.has(hash)){report.skip='duplicate';continue}
   const index=name=>nodes(s).findIndex(o=>o.label===name)
   const edits=l.reading.changes.map(({field,target,value})=>[field==='add'?-1:index(target),field,field==='arrow'?index(value):value])
   const ordered=program(s,edits).calls
   if(!same(calls,ordered)&&!same(calls.slice().reverse(),ordered)){report.skip='different decomposition';continue}
   assert.deepEqual(replay(runtime,s,edits).session.scene,after)
   assert.deepEqual(replay(runtime,s,edits.slice().reverse()).session.scene,after)
   report.order=digest(ordered)
   report.swapped=!same(calls,ordered)
   seen.add(hash)
   if(paired)row.parent=ancestry.get(row.parent)
   scene.push(row)
   request.push({...row,calls:ordered})
 }
 assert.equal(new Set(scene.map(r=>r.parent)).size,paired?base.length:scene.length)
 assert.equal(new Set(scene.map(r=>r.id)).size,scene.length)
 save('scene',scene)
 save('request',request)
 save('order',audit)
 save('summary',[{base:base.length,extra:novel.length,added:scene.length-base.length,swapped:audit.filter(x=>x.swapped).length}])
 console.log(base.length,scene.length,audit.filter(x=>x.swapped).length)
}finally{await runtime.lib.close()}
