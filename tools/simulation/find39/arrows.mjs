// Offline alternate training traces. Only annotation fields and the source
// board determine the candidate references. Existing readings are immutable.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {digest,literal} from '../backward31/core.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'
import {publish,lines,text} from '../drawPlans38/pool.mjs'

const out=new URL('../../../runs/find39/',import.meta.url)
const audit=new URL('../../../tests/lineage/simulation/find39/',import.meta.url)
const assignment=JSON.parse(readFileSync(new URL('split.json',audit),'utf8'))
const inputs=[
  ['balanced','scene.jsonl','693e1ef4229b3626619cb3488117db730284426bfaa1e5001e3770856ea0d339',3309,504],
  ['fresh','fresh-colour.jsonl','3222ed3c3b5276c322dfe8608357b66529ae06f9912daadb3780435dd78b6397',2195,440]
]
const logs=[],sources={},groups={},ids=new Set()
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const cfg=active.lib.config
function address(r,edit,role,assigned){
  const id=edit.args[role]
  const object=r.scene.objects.find(o=>o.id===id)
  assert.equal(object.kind,'node')
  const how=role===assigned?r.how:'name'
  if(how==='position')return {role,id,how,reason:'no rank argument'}
  assert(['name','property'].includes(how))
  const query=literal(how==='name'?object.label:object.colour)
  return {role,id,how,query}
}
async function apply(tx,call,targets){
  const index=tx.observations.length
  const target=wireTarget(cfg,tx.enc,call)
  if(targets)targets.push(target)
  await tx.step(call)
  return tx.observations.slice(index)
}
async function find(tx,reference,targets){
  if(!reference.query)return {success:false}
  if(!tx.inputWires.some(w=>w.id===reference.query&&w.type==='vm.value'))
    return {success:false,reason:'no exact current literal'}
  const call={type:'tool.draw-find',args:{query:reference.query}}
  const added=await apply(tx,call,targets)
  const outcomes=added.filter(w=>w.type==='draw.outcome')
  assert.equal(outcomes.length,1)
  const [wire]=outcomes
  const status=get(wire,'status'),objects=all(wire,'object')
  const success=status==='found'&&objects.length===1&&objects[0]===reference.id
  return {success,call,outcome:wire.id,status,objects}
}
async function derive(r,log){
  const edit=r.calls.at(-1)
  const prefix=r.calls.slice(0,-1).filter(c=>c.type!=='tool.draw-find')
  assert(prefix.every(c=>['tool.draw-set','tool.draw-scale'].includes(c.type)))
  assert.equal(r.history.length,0)
  assert(!r.focus)
  const role=r.slot??'from'
  assert(['from','to'].includes(role))
  const ends=['from','to'].map(slot=>address(r,edit,slot,role))
  assert.notEqual(ends[0].id,ends[1].id)
  const syntax=sentences(r.syntax)
  const begin=async targets=>{
    const tx=request(active,start(r.scene),syntax)
    for(const op of prefix)await apply(tx,op,targets)
    return tx
  }
  log.focus=role
  log.initial=r.calls
  log.ends=[]
  // Probe either role independently, even when the first cannot be queried.
  for(const ref of ends)log.ends.push({...ref,...await find(await begin(),ref)})
  if(!log.ends.every(e=>e.success))return r
  const targets=[],tx=await begin(targets)
  const calls=[...prefix]
  for(const ref of ends){
    const got=await find(tx,ref,targets)
    assert(got.success)
    calls.push(got.call)
  }
  await apply(tx,edit,targets)
  calls.push(edit)
  targets.push(wireTarget(cfg,tx.enc,null))
  const result=await active.remember({...tx.finish(),observations:tx.observations,calls})
  assert(!result.session.pending)
  assert.deepEqual(result.session.scene,r.after)
  assert.equal(result.presentation.text,r.reply)
  assert(result.replySyntax)
  if(r.replySyntax)assert.equal(result.replySyntax,r.replySyntax)
  const hits=tx.observations.filter(w=>w.type==='draw.outcome')
  assert.equal(hits.length,2)
  assert.deepEqual(hits.map(w=>all(w,'object')),[[edit.args.from],[edit.args.to]])
  log.applied={calls,targets,results:hits,after:digest(result.session.scene),replySyntax:result.replySyntax}
  return {...r,calls,targets,replySyntax:result.replySyntax}
}
function count(name,log){
  const stats=groups[name]??={arrows:0,source:0,destination:0,both:0,executed:0,issues:{}}
  stats.arrows++
  if(log.ends[0].success)stats.source++
  if(log.ends[1].success)stats.destination++
  if(log.ends.every(e=>e.success))stats.both++
  if(log.applied)stats.executed++
  for(const e of log.ends)if(!e.success){
    const reason=e.role+'/'+(e.reason??e.status)
    stats.issues[reason]=(stats.issues[reason]??0)+1
  }
}
try{
  for(const [study,file,sha,total,n] of inputs){
    const raw=readFileSync(new URL(file,out),'utf8')
    assert.equal(digest(raw),sha)
    const original=lines(raw),updates=[]
    assert.equal(original.length,total)
    for(const r of original){
      assert.equal(r.split,'train')
      assert(!ids.has(r.id))
      ids.add(r.id)
      assert(!assignment.development.includes(r.parent))
      if(study==='fresh')assert(assignment.train.includes(r.parent))
      const arrows=r.calls.filter(t=>t.type==='tool.draw-arrow')
      if(!arrows.length){updates.push(r);continue}
      assert.equal(arrows.length,1)
      assert.equal(arrows[0],r.calls.at(-1))
      const log={study,id:r.id,parent:r.parent,how:r.how}
      const updated=await derive(r,log)
      for(const key of ['id','parent','scene','syntax','say','history','after','reply'])assert.equal(updated[key],r[key])
      logs.push(log)
      updates.push(updated)
      for(const group of ['all',study,study+'/'+r.how+'/'+log.focus,'all/'+r.how])count(group,log)
      if(logs.length%100===0)console.log(study,logs.length,groups.all)
    }
    assert.equal(groups[study].arrows,n)
    const data=text(updates),path='arrow-'+study+'.jsonl'
    publish(path,data,out)
    sources[study]={file,sha,total,path,output:digest(data)}
  }
  const body=text(logs),path=new URL('arrow-replay.jsonl.gz',audit)
  if(!existsSync(path))writeFileSync(path,gzipSync(body,{level:9}),{flag:'wx'})
  assert.equal(digest(gunzipSync(readFileSync(path)).toString()),digest(body))
  const report={menu:cfg.dataset,sources,groups,raw:digest(body)}
  publish('arrow-replay.json',JSON.stringify(report,null,2)+'\n',audit)
  console.log(report)
}finally{await closeReader();await runtime.lib.close()}
