// Offline supervision only. The checker sees the original board and user message.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {openModel} from '../../../models/common/release.mjs'
import {root,nodes,replay,program,digest} from '../backward31/core.mjs'
const out=new URL('../../../runs/order32/',import.meta.url)
mkdirSync(out,{recursive:true})
const load=path=>readFileSync(join(root,path),'utf8').trimEnd().split('\n').map(JSON.parse)
const save=(key,rows)=>{
 const data=rows.map(x=>JSON.stringify(x)).join('\n')+'\n'
 const path=new URL(key+'.jsonl',out)
 if(process.argv.includes('--check'))assert.equal(readFileSync(path,'utf8'),data)
 else writeFileSync(path,data,{flag:'wx'})
}
const base=[...load('accepted.jsonl'),...load('subscription/retry/accepted.jsonl')].filter(x=>!x.history.length)
const novel=load('subscription/multiple/accepted.jsonl')
const approvals=new Map(load('subscription/multiple/verification.jsonl').map(r=>[r.id,r]))
const labels=new Map()
for(const line of load('subscription/multiple/jobs/sol-a.outputs.jsonl')){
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
   scene.push(row)
   request.push({...row,calls:ordered})
 }
 assert.equal(new Set(scene.map(r=>r.parent)).size,scene.length)
 save('scene',scene)
 save('request',request)
 save('order',audit)
 save('summary',[{base:base.length,extra:novel.length,added:scene.length-base.length,swapped:audit.filter(x=>x.swapped).length}])
 console.log(base.length,scene.length,audit.filter(x=>x.swapped).length)
}finally{await runtime.lib.close()}
