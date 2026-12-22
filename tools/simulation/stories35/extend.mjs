// Only a verified sibling can replace an action at the end of a training prefix.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as equal} from 'node:util'
import {existsSync,readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {openModel} from '../../../models/common/release.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policy} from '../arms.mjs'
import {readReply,readerHash,closeReader} from '../exchanges/reader.mjs'
import {load,file,mk,put,digest,render} from '../backward31/core.mjs'
import {visible,interpret} from './check.mjs'
const [lane,width]=process.argv.slice(2).map(Number)
assert(Number.isInteger(lane)&&lane>=0&&lane<width)
const root='subscription/'
const held=new Set(['invariance35','stories35'].flatMap(k=>JSON.parse(readFileSync(new URL('../../../../nlu-demo/benchmarks/webmeet/cases/context/'+k+'/exclude.json',import.meta.url)))))
const original=new Map(load(root+'stories/accepted.jsonl').map(r=>[r.id,r]))
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const cfg=active.lib.config
const cache=new Map()
async function run(state,syntax,calls,goal){
 const tx=request(active,state,sentences(syntax))
 const targets=[]
 for(const c of calls){
  targets.push(wireTarget(cfg,tx.enc,c))
  await tx.step(c)
 }
 targets.push(wireTarget(cfg,tx.enc,null))
 const e=await active.remember({...tx.finish(),observations:tx.observations,calls})
 assert(!e.session.pending)
 assert.deepEqual(e.session.scene,goal)
 assert(e.presentation.text&&e.replySyntax)
 return {...e,targets:digest(targets)}
}
async function prefix(r){
 if(cache.has(r.id))return cache.get(r.id)
 let state=start(r.history[0]?.scene??r.scene)
 for(const q of r.history){
  assert.deepEqual(q.scene,state.scene)
  const e=await run(state,q.syntax,q.calls,q.after)
  assert.equal(e.presentation.text,q.reply)
  assert.equal(e.replySyntax,q.replySyntax)
  state=e.session
 }
 assert.equal(state.focus,r.focus)
 assert.deepEqual(state.scene,r.scene)
 cache.set(r.id,state)
 return state
}
try{
 for(const [writer,judge] of [['linked','proof'],['gaps','confirm']]){
  const base=root+writer+'/',audit=root+judge+'/'
  const alternatives=new Map(load(base+'alternatives.jsonl').map(q=>[q.id,q]))
  mk(base+'replay')
  for(const p of load(base+'inputs.jsonl')){
   const {i,ids}=p
   if(i%width!==lane)continue
   const dest=base+'replay/'+i+'.json'
   if(existsSync(file(dest))&&!process.argv.includes('--check'))continue
   const response=audit+'part-'+i+'.jsonl'
   while(!existsSync(file(response)))await wait(1200)
   const w=load(base+'part-'+i+'.jsonl')[0]
   const c=load(response)[0]
   const blind=load(audit+'input-'+i+'.json')[0]
   assert.equal(w.request,digest(p.body))
   assert.equal(c.request,digest(blind.body))
   assert.deepEqual(c.ids,ids)
   const prompts=JSON.parse(blind.body.messages[0].content)
   const results=[]
   for(const [key,id] of ids.entries()){
    const t=alternatives.get(id),r=original.get(t.original)
    const record={id,original:r.id,parent:r.parent,readerHash,matched:false,admitted:false}
    results.push(record)
    try{
      if(w.error||c.error)throw Error(w.error??c.error)
      const say=w.output[key].say
      assert(typeof say==='string'&&say.trim())
      assert(!held.has(digest(say.trim().replace(/\s+/gu,' ').toLowerCase())))
      assert.deepEqual(prompts[key],{key,board:render(r.scene),past:r.history.map(q=>[q.say,q.reply]),current:say})
      const out=interpret(runtime,r.scene,c.output[key].changes)
      record.exact=equal(out,t.after)
      assert(equal(visible(out),visible(t.after)),'Different board')
      record.matched=true
      const state=await prefix(r)
      const syntax=await readReply(say)
      const e=await run(state,syntax,t.calls,t.after)
      Object.assign(record,{say,syntax,reply:e.presentation.text,replySyntax:e.replySyntax,targets:e.targets,admitted:true})
    }catch(e){record.error=String(e.message).slice(0,180)}
   }
   if(process.argv.includes('--check'))assert.deepEqual(load(dest),results)
   else put(dest,results)
   console.log(writer,i,results.filter(q=>q.admitted).length,results.length,results.find(q=>q.error)?.error??'')
  }
 }
}finally{await closeReader();await runtime.lib.close()}
