// Prepare immutable real turn inputs. Only the history preceding the sampled
// turn is executed to construct it. The gold program runs on a separate request.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {isDeepStrictEqual as eq} from 'node:util'
import {openModel} from '../../../models/common/release.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {empty,digest} from '../backward31/core.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'
import {trainingSession} from '../live55/world.mjs'
import {capture,restoreSession,consequence} from './state.mjs'

const folder=process.argv[2],stage=process.argv[3]??'trunk59'
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
runtime.inputCondition='input4'
const bank=[...policyConfig.bank]
const active=await policy(runtime,'frozen',bank)
const run=async (session,syntax,calls)=>{
  const tx=request(active,session,sentences(syntax))
  const size=tx.enc.features.length-1
  const first=digest([tx.enc.features,tx.enc.handles])
  for(const item of calls)await tx.step(item)
  const {observations}=tx
  return {...tx.finish(),calls,observations,first,size,context:tx.enc.context,input:tx.inputWires}
}
function references(r){
  const values=new Map(r.input.map(w=>[w.id,get(w,'text')]))
  const labels=new Map(r.before.scene.objects.map(o=>[o.id,o.label.toLowerCase()]))
  const direct=r.calls.filter(t=>t.type.startsWith('tool.draw-')&&t.type!=='tool.draw-find')
  const objects=direct.map(c=>Object.values(c.args).filter(id=>labels.has(id)))
  const disjoint=objects.every(x=>x.length>0)&&objects.flat().length===new Set(objects.flat()).size
  const hints=r.calls.filter(t=>t.type==='tool.draw-find')
  if(!hints.length)return {disjoint,reference:objects.flat().length?'handle':'no existing target'}
  const found=r.observations.filter(w=>w.type==='draw.outcome')
  assert.equal(hints.length,found.length)
  const methods=hints.map(({args},i)=>{
    const w=found[i],target=get(w,'object')
    if(get(w,'status')!=='found')return get(w,'status')
    if(labels.get(target)===values.get(args.query)?.toLowerCase())return 'full label'
    return all(w,'basis').join(' ')||'other'
  })
  return {methods,disjoint,reference:new Set(methods).size===1?methods[0]:'mixed'}
}
// A switched interview used a specific bank order. Replay it to restore the
// exact *prior* question wires. The prediction process never reads this order.
const switches=new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/conversationPlans38/returns/records.jsonl.gz',import.meta.url)
const order=new Map(gunzipSync(readFileSync(switches)).toString().trimEnd().split('\n').map(line=>{
  const {id,bankOrder}=JSON.parse(line)
  return [id,bankOrder]
}))
const out=[],errors=[]
const source=readFileSync(join(folder,stage+'-scenes.jsonl'),'utf8').trimEnd().split('\n').map(JSON.parse)
try{
  for(const {sample,source:r} of source){
    try{
      const orderIds=order.get(sample.id.split('#')[0])
      if(orderIds){
        assert.deepEqual(orderIds.slice().sort(),policyConfig.bank.map(b=>b.id).sort())
        bank.splice(0,bank.length,...orderIds.map(id=>policyConfig.bank.find(b=>b.id===id)))
      }else bank.splice(0,bank.length,...policyConfig.bank.filter(b=>b.id===r.axis),...policyConfig.bank.filter(b=>b.id!==r.axis))
      const old=sample.source.includes('bound54-')||sample.source.includes('relabel54')
      active.host.valueProjection=old?'nominal-v1':undefined
      active.host.nominalSpans=r.kind==='live'||r.liveOpening||r.corrected||sample.source.includes('composition60-')||sample.source.includes('mixed72-')
      const init=r.history?.[0]??r
      let session
      if(r.kind==='exchange'){
        session=restoreSession(active,r)
        if(r.liveOpening)session={...session,...trainingSession(),current:undefined}
      }else if(r.kind==='conversation')session=start(r.initial.layout?initial([]):empty())
      else if(r.kind==='live')session=r.prior?trainingSession(r.initial,r.initialFocus):trainingSession(r.scene,r.focus)
      else session={...start(init.scene),focus:init.focus??''}
      for(const past of r.history??r.prior??[]){
        const turn=await active.remember(await run(session,past.syntax,past.calls))
        if(past.reply)assert(past.reply===turn.presentation.text||past.reply===turn.response)
        session=turn.session
      }
      const state=capture(active,session)
      const wanted=await run(session,r.syntax,r.plan)
      const restored=restoreSession(active,state)
      const probe=request(active,restored,sentences(r.syntax))
      assert.equal(digest([probe.enc.features,probe.enc.handles]),wanted.first,'state reconstruction')
      assert.equal(wanted.context.history,r.recordedContext.history)
      assert.equal(wanted.context.world,r.recordedContext.world)
      assert.deepEqual(wanted.context.turns,r.recordedContext.turns)
      const before=consequence(active,session),after=consequence(active,wanted.session)
      const label={calls:r.plan,after,reply:wanted.response,readOnly:eq(before,after)}
      const details=references({...wanted,before})
      out.push({uid:sample.uid,source:sample.source,id:sample.id,history:wanted.context.history,syntax:r.syntax,
        ...state,axis:r.axis,archivedStart:sample.start,rebuiltStart:wanted.size,initialDigest:wanted.first,
        projection:active.host.valueProjection,spans:active.host.nominalSpans,
        count:r.plan.filter(c=>c.type!=='tool.draw-find').length,...details,label})
    }catch(e){
      errors.push([sample.uid,e.message.slice(0,200)])
    }
  }
}finally{await active.lib.close();await closeReader()}
console.log('Prepared',out.length,'unresolved',errors.length,errors.slice(0,8))
if(errors.length)throw Error('Incomplete reconstruction of locked sample')
const delta=out.filter(r=>r.archivedStart!==r.rebuiltStart)
console.log('Length mismatch',delta.length,[...new Set(delta.map(r=>r.source))].slice(0,12))
const raw=out.map(r=>JSON.stringify(r)+'\n').join('')
const dest=new URL('../../../tests/lineage/simulation/train70/inputs-'+stage+'.jsonl.gz',import.meta.url)
const zipped=gzipSync(raw)
if(existsSync(dest))assert(readFileSync(dest).equals(zipped))
else writeFileSync(dest,zipped,{flag:'wx'})
console.log('Input digest',digest(raw))
