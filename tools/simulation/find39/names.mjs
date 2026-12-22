// Alternate training plans only. Every reference comes from an annotated
// target and the original board. No visitor wording is inspected.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {isDeepStrictEqual as eq} from 'node:util'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {literal,digest} from '../backward31/core.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'
import {publish,lines,text} from '../drawPlans38/pool.mjs'

const out=new URL('../../../runs/find39/',import.meta.url)
const audit=new URL('../../../tests/lineage/simulation/find39/',import.meta.url)
const read=p=>JSON.parse(readFileSync(new URL(p,audit),'utf8'))
const split=read('split.json'),arrow=read('arrow-replay.json')
const previous={
  balanced:['names.jsonl','f52668a5c2ce6b94cbefeb0f5a918ede6d8e7ffbb1681fef0e65a29855c00e18'],
  fresh:['fresh-both.jsonl','c022d10f0c8f81157c7d1b70acff4364665cb71ae3e6f9d2f7531aa7f970e025']
}
function stream(file,sha){
  const raw=readFileSync(new URL(file,out),'utf8')
  assert.equal(digest(raw),sha)
  return lines(raw)
}
const [study]=process.argv.slice(2)
assert(Object.hasOwn(previous,study))
const {file,sha,total,path:control,output:controlSha}=arrow.sources[study]
const [prior,priorSha]=previous[study]
const original=stream(file,sha),verified=stream(prior,priorSha),baseline=stream(control,controlSha)
assert.equal(original.length,total)
assert.equal(verified.length,total)
assert.equal(baseline.length,total)
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const cfg=active.lib.config
assert.equal(cfg.dataset,arrow.menu)
const isFind=c=>c.type==='tool.draw-find'
const edits=r=>r.calls.filter(c=>!isFind(c))
const refs=(r,operations)=>{
  const items=[]
  if(!['property','name'].includes(r.how))return items
  for(const [step,op] of operations.entries()){
    if(op.type==='tool.draw-node')continue
    const arrow=op.type==='tool.draw-arrow'
    for(const slot of arrow?['from','to']:['target']){
      const id=op.args[slot],node=r.scene.objects.find(o=>o.id===id)
      assert.equal(node.kind,'node')
      const how=r.how==='property'&&step===0&&(!arrow||slot===(r.slot??'from'))?'colour':'name'
      const value=how==='colour'?node.colour:node.label
      items.push({step,slot,id,how,value,query:literal(value)})
    }
  }
  return items
}
function classification(ops){
  if(ops.at(-1).type==='tool.draw-arrow')return ops.length===1?'arrow':'editArrow'
  if(ops[0].type==='tool.draw-node')return 'creation'
  return ops.length===1?'single':'double'
}
async function execute(r,tx,calls,planned,log){
  const targets=[],hits=[]
  for(const c of calls){
    targets.push(wireTarget(cfg,tx.enc,c))
    const start=tx.observations.length
    await tx.step(c)
    if(!isFind(c))continue
    const observed=tx.observations.slice(start).filter(w=>w.type==='draw.outcome')
    assert.equal(observed.length,1)
    const [wire]=observed
    const hit={status:get(wire,'status'),objects:all(wire,'object'),wire:wire.id,query:c.args.query}
    const ref=planned[hits.length]
    assert.equal(ref.query,hit.query)
    hits.push(hit)
    if(hit.status!=='found'||!eq(hit.objects,[ref.id])){
      log.attempt=hits
      throw Error('Lookup did not uniquely retrieve assigned object')
    }
  }
  assert.equal(hits.length,planned.length)
  targets.push(wireTarget(cfg,tx.enc,null))
  const finished=tx.finish()
  assert(!finished.session.pending)
  assert.deepEqual(finished.session.scene,r.after)
  assert.equal(finished.response,r.reply)
  return {calls,targets,hits,finished}
}
const output=[],logs=[]
try{
  for(const [index,r] of original.entries()){
    const prior=verified[index],current=baseline[index],ops=edits(r)
    for(const v of [prior,current]){
      assert.deepEqual(edits(v),ops)
      for(const key of ['id','split','parent','scene','after','say','syntax','reply','history','focus'])assert.deepEqual(v[key],r[key])
    }
    assert.equal(r.split,'train')
    assert(!split.development.includes(r.parent))
    if(study==='fresh')assert(split.train.includes(r.parent))
    assert(!r.history.length&&!r.focus)
    const syntax=sentences(r.syntax),begin=()=>request(active,start(r.scene),syntax)
    const tx=begin()
    const handles=new Set(tx.inputWires.filter(w=>w.type==='vm.value').map(w=>w.id))
    const references=refs(r,ops)
    for(const ref of references){
      ref.whole=handles.has(ref.query)
      ref.parts=ref.value.split(' ').map(word=>handles.has(literal(word)))
    }
    const log={id:r.id,parent:r.parent,how:r.how,kind:classification(ops),references}
    const proposal=ops.flatMap((op,i)=>[...references.filter(a=>a.step===i)
      .map(a=>({type:'tool.draw-find',args:{query:a.query}})),op])
    if(ops.length===1&&prior.calls.some(isFind)&&log.kind==='single')assert.deepEqual(proposal,prior.calls)
    const originalFinds=current.calls.filter(isFind)
    const oldReferences=references.filter(e=>log.kind!=='editArrow'||e.slot!=='target')
    let result
    if(references.length){
      if(references.some(x=>!x.whole))log.failure='Missing exact current literal'
      else try{
        result=await execute(r,tx,proposal,references,log)
      }catch(error){
        if(error.code==='ERR_ASSERTION')throw error
        log.failure=error.message
      }
    }
    if(!result){
      const remaining=originalFinds.length?oldReferences:[]
      result=await execute(r,begin(),current.calls,remaining,log)
    }
    const {calls,targets,hits,finished}=result
    assert.deepEqual(calls.filter(c=>!isFind(c)),ops)
    let row=current
    if(!eq(current.calls,calls)){
      const committed=await active.remember({...finished,observations:tx.observations,calls})
      assert.equal(committed.presentation.text,r.reply)
      assert(committed.replySyntax)
      if(prior.replySyntax)assert.equal(committed.replySyntax,prior.replySyntax)
      row={...r,calls,targets,replySyntax:committed.replySyntax}
      if(eq(prior.calls,calls))assert.deepEqual(row,prior)
      log.changed=true
      log.replacement={calls,targets,replySyntax:row.replySyntax}
    }
    if(row.targets)assert.deepEqual(row.targets,targets)
    assert.equal(targets.length,calls.length+1)
    log.hits=hits
    log.after=digest(finished.session.scene)
    log.stop=targets.at(-1)
    output.push(row)
    logs.push(log)
    if(logs.length%300===0)console.log(study,logs.length,'RSS',Math.ceil(process.memoryUsage().rss/1048576))
  }
  const path='name-'+study+'.jsonl',body=text(output)
  publish(path,body,out)
  const raw=text(logs),name='name-'+study+'.jsonl.gz',dest=new URL(name,audit)
  if(!existsSync(dest))writeFileSync(dest,gzipSync(raw,{level:9}),{flag:'wx'})
  assert.equal(digest(gunzipSync(readFileSync(dest)).toString()),digest(raw))
  const summary={file,sha,total,path,output:digest(body),prior,priorSha,control,controlSha,raw:digest(raw),ledger:name,
    order:digest(output.map(r=>[r.id,r.parent]))}
  publish('name-'+study+'.json',JSON.stringify(summary,null,2)+'\n',audit)
  console.log(summary)
}finally{await closeReader();await runtime.lib.close()}
