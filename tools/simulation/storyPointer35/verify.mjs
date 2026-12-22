// Replay the admitted training transcripts once per architecture. Verify every
// supervised address before its call, including objects produced in this turn.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {unpack} from '../../../models/common/archive.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {constantFeatures} from '../../../models/common/encoder.mjs'
import {argumentProjection,inputRoles,orderedPositions,valueRoles} from '../../../models/common/binding.mjs'
import {space} from '../../../models/common/space.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {object} from '../../../wireVMTools/common/wires.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'

const [mode,phase='scene']=process.argv.slice(2)
const trace=phase==='original'
assert(['original','scene'].includes(phase))
const root=new URL('../../../runs/storyPointer35/',import.meta.url)
const base=trace?new URL('original/',root):root
const get=path=>readFile(new URL(path,base))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const lines=async path=>(await get(path)).toString('utf8').trimEnd().split('\n').map(JSON.parse)
const pool=JSON.parse(await get('pool.json'))
const table=JSON.parse(await get('classes.json'))
const slots=await lines('slots.jsonl')
const schedules=JSON.parse(await get('schedules.json'))
const pack=new URL('../stories35/'+phase+'/',root)
const excluded=new Set(JSON.parse(await get(new URL('overlap.json',pack))).excludeParents)
const audit=await lines(new URL('input4.jsonl',pack))
const source=new URL('../../../'+pool.source,root)
assert.equal(sha(await get(source)),pool.roleData)
const requests=(await lines(source)).filter(q=>!excluded.has(q.parent))
assert.equal(requests.length,pool.roleRows)
const parent=trace?null:await get('../../models/'+mode+'/weights/candidates/exchanges-v1/'+mode+'-input4-'+
  (mode==='wireVSS'?'copied':'sum')+'.zip')
const original=trace?null:(await unpack(Uint8Array.from(parent).buffer)).get('weights')
const {runtime}=await openModel(mode,{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const results=[]
const probes=new Map()

async function open(arm,cfg){
  const key=mode+'-storyPointer35-'+arm
  const data=JSON.parse(await get(key+'.json'))
  const bytes=await get(key+'.zip')
  assert.equal(sha(bytes),data.sha256)
  assert.equal(sha(parent),data.params.source)
  assert.equal(data.params.source,data.params.backbone)
  assert.equal(data.params.pool,sha(await get('pool.json')))
  const files=await unpack(Uint8Array.from(bytes).buffer)
  const manifest=files.get('manifest.json')
  const all=new Uint8Array(files.get('weights'))
  assert.deepEqual(all.slice(0,original.byteLength),new Uint8Array(original))
  assert.equal(Buffer.from(all.slice(original.byteLength)).toString('base64'),data.binding.float32le)
  assert.deepEqual(manifest.binding,data.binding.coordinates)
  assert.equal(manifest.argumentOrder,'linked')
  assert.deepEqual(manifest.simulation,data.params)
  const score=argumentProjection(files,cfg)
  assert(score.ordered)
  const pairs=schedules[arm].flatMap(i=>slots[i].peers.map(bad=>({i,bad})))
  assert.equal(pairs.length,data.log.pairs)
  const result={key,data,checks:[],maxError:0}
  for(const p of data.parity){
    const {i,bad}=pairs[p.index]
    assert.equal(p.source,i)
    assert.equal(p.bad,bad)
    assert.equal(p.good,slots[i].good)
    if(!probes.has(i))probes.set(i,[])
    probes.get(i).push({p,score,result})
  }
  results.push(result)
}

try{
  const active=await policy(runtime,'frozen')
  const cfg=active.lib.config
  assert.equal(cfg.dataset,table.dataset)
  assert.deepEqual(cfg.classes,table.classes)
  if(!trace)for(const arm of ['full','repeat'])await open(arm,cfg)
  const constants=constantFeatures(cfg)
  const convert=space(cfg)
  let index=0
  const parents=new Set()
  const states=new Map()
  const prefixKey=(parent,history)=>sha(JSON.stringify([parent,history.map(({focus,syntax,calls,reply})=>[focus,syntax,calls,reply])]))
  for(const [t,q] of requests.entries()){
    assert.equal(q.split,'train')
    parents.add(q.parent)
    const state=q.history.length?states.get(prefixKey(q.parent,q.history)):{...start(q.scene),focus:q.focus??''}
    assert(state,'An admitted history must have a verified earlier prefix')
    assert.equal(state.transcript?.length??0,q.history.length)
    assert.deepEqual(state.scene,q.scene)
    assert.equal(state.focus,q.focus??'')
    const tx=request(active,state,sentences(q.syntax))
    const {enc}=tx
    const first=constants.length+enc.worldCount
    const end=enc.handles.length-1
    const input=constants.concat(enc.features).map(convert)
    const values=constants.concat(enc.features).map(valueRoles)
    const query=inputRoles(values,input,first,end)
    assert.equal(audit[t].id,q.id)
    assert.equal(sha(JSON.stringify(query)),audit[t].query)
    const order=orderedPositions(values,input,constants.length,first,end)
    const isObject=j=>object({type:cfg.classes[enc.types[j]]})
    let prior=[],previous=null
    for(const [action,call] of q.calls.entries()){
      const [step,op,...raw]=wireTarget(cfg,enc,call)
      const args=raw.slice(0,cfg.slots[op].length)
      for(const [slot,good] of args.entries()){
        if(!isObject(good))continue
        const choices=enc.types.flatMap((type,j)=>j<constants.length+step&&cfg.domain[op][slot][type]?[j]:[])
        assert(choices.includes(good))
        const current=args.slice(0,slot)
        const c=slots[index]
        assert.deepEqual(c,{t,id:q.id,action,step,op,slot,good,kind:enc.types[good],
          peers:choices.filter(j=>j!==good),kinds:choices.map(j=>enc.types[j]),objects:args.filter(isObject).length,previous,current,prior,
          eligible:choices.filter(j=>prior.includes(j)).length,new:choices.filter(j=>j>=end&&isObject(j))})
        for(const {p,score,result} of probes.get(index)??[]){
          assert.deepEqual(query,p.query)
          assert.deepEqual(order,p.order)
          const candidates=constants.concat(enc.features).map(valueRoles)
          assert.deepEqual(candidates[p.good],p.a)
          assert.deepEqual(candidates[p.bad],p.b)
          assert.deepEqual(current,p.current)
          assert.deepEqual(prior,p.prior)
          const project=score(query,order)
          const diff=project(op,slot,p.a,good,current,prior)-project(op,slot,p.b,p.bad,current,prior)
          const error=Math.abs(diff-p.gap)
          assert(error<1e-8)
          result.maxError=Math.max(result.maxError,error)
          result.checks.push({id:q.id,index:p.index,source:index,emitted:c.new.includes(good)})
        }
        index++
      }
      previous=op
      prior=args
      await tx.step(call)
    }
    const result=await active.remember({...tx.finish(),observations:tx.observations,calls:q.calls})
    assert.deepEqual(result.session.scene,q.after)
    assert.equal(result.presentation.text,q.reply)
    assert.equal(result.replySyntax,q.replySyntax)
    states.set(prefixKey(q.parent,[...q.history,q]),result.session)
  }
  assert.equal(index,slots.length)
  assert.equal(parents.size,pool.parents)
  if(trace){
    const record={mode,phase,pack:pool.roleTrace,slots:pool.slots,turns:requests.length,checked:index}
    await writeFile(new URL('address-check.json',base),JSON.stringify(record,null,2)+'\n',{flag:'wx'})
    console.log(record)
  }
}finally{
  await closeReader()
  await runtime.lib.close()
}
for(const {key,data,checks,maxError} of results){
  assert.equal(checks.length,data.parity.length)
  const parity=[{name:key,sha256:data.sha256,probes:checks.length,maxError}]
  await writeFile(new URL(key+'.cross.json',base),JSON.stringify(checks,null,2)+'\n',{flag:'wx'})
  await writeFile(new URL(key+'.parity.json',base),JSON.stringify(parity,null,2)+'\n',{flag:'wx'})
  console.log(parity)
}
