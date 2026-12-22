// Confirm feature extraction on both labelled pools, then prove JS score parity.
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
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'

const [mode]=process.argv.slice(2)
const key=mode+'-balancedPointer34-linked'
const base=new URL('../../../runs/balancedPointer34/',import.meta.url)
const get=path=>readFile(new URL(path,base))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const lines=async path=>(await get(path)).toString('utf8').trimEnd().split('\n').map(JSON.parse)
const data=JSON.parse(await get(key+'.json'))
const bytes=await get(key+'.zip')
const parent=await get('../../models/'+mode+'/weights/candidates/exchanges-v1/'+mode+'-input1-'+
  (mode==='wireVSS'?'copied':'sum')+'.zip')
assert.equal(sha(bytes),data.sha256)
assert.equal(sha(parent),data.params.source)
assert.equal(data.params.source,data.params.backbone)
assert.equal(data.params.pool,sha(await get('pool.json')))
const original=(await unpack(Uint8Array.from(parent).buffer)).get('weights')
const files=await unpack(Uint8Array.from(bytes).buffer)
const manifest=files.get('manifest.json')
const all=new Uint8Array(files.get('weights'))
assert.deepEqual(all.slice(0,original.byteLength),new Uint8Array(original))
assert.equal(Buffer.from(all.slice(original.byteLength)).toString('base64'),data.binding.float32le)
assert.deepEqual(manifest.binding,data.binding.coordinates)
assert.equal(manifest.argumentOrder,'linked')
assert.deepEqual(manifest.simulation,data.params)
const requests=[
  ...await lines('../roles32/expanded/train.jsonl'),
  ...await lines('../../../sop-llm-dataset/datasets/common/simulation/batches/backward31/subscription/balanced/accepted.jsonl')]
const byId=new Map(requests.map(q=>[q.id,q]))
assert.equal(byId.size,requests.length)
const slots=[
  ...await lines('../../tests/lineage/simulation/roles32/expanded/toolVSS-expanded-731.slots.jsonl'),
  ...await lines('supplement.slots.jsonl')]
const indices=slots.flatMap(c=>c.peers.map(bad=>({c,bad})))
assert.equal(indices.length,data.log.pairs)
const {runtime}=await openModel(mode,{weights:false,observer:'typed'})
runtime.inputCondition='input1'
const checks=[]
let maxError=0
try{
  const active=await policy(runtime,'frozen')
  const cfg=active.lib.config
  assert.equal(cfg.dataset,data.params.menu)
  const score=argumentProjection(files,cfg)
  assert(score.ordered)
  const initial=constantFeatures(cfg)
  const convert=space(cfg)
  for(const p of data.parity){
    const {c,bad}=indices[p.index]
    assert.equal(c.good,p.good)
    assert.equal(bad,p.bad)
    const q=byId.get(c.id)
    const tx=request(active,{...start(q.scene),focus:q.focus??''},sentences(q.syntax))
    const {enc}=tx
    const first=initial.length+enc.worldCount
    const end=initial.length+enc.features.length-1
    const input=initial.concat(enc.features).map(convert)
    const values=initial.concat(enc.features).map(valueRoles)
    const query=inputRoles(values,input,first,end)
    const order=orderedPositions(values,input,initial.length,first,end)
    assert.deepEqual(query,p.query)
    assert.deepEqual(order,p.order)
    for(const call of q.calls.slice(0,c.action))await tx.step(call)
    const actions=initial.concat(enc.features).map(valueRoles)
    assert.deepEqual(actions[p.good],p.a)
    assert.deepEqual(actions[p.bad],p.b)
    const addresses=(op,call)=>cfg.slots[op].map(k=>enc.handles.indexOf(call.args[k]))
    const current=addresses(c.op,q.calls[c.action])
    assert.deepEqual(current.slice(0,c.slot),p.current)
    assert.equal(current[c.slot],p.good)
    const previous=q.calls[c.action-1]
    assert.deepEqual(previous?addresses(cfg.ops.indexOf(previous.type),previous):[],p.prior)
    const project=score(query,order)
    const diff=project(p.op,p.slot,p.a,p.good,p.current,p.prior)-project(p.op,p.slot,p.b,p.bad,p.current,p.prior)
    const error=Math.abs(diff-p.gap)
    assert(error<1e-8)
    maxError=Math.max(maxError,error)
    checks.push({id:q.id,index:p.index,supplement:p.supplement})
  }
  assert(checks.some(c=>c.supplement)&&checks.some(c=>!c.supplement))
}finally{
  await closeReader()
  await runtime.lib.close()
}
const parity=[{name:key,sha256:data.sha256,probes:data.parity.length,maxError}]
await writeFile(new URL(key+'.cross.json',base),JSON.stringify(checks,null,2)+'\n',{flag:'wx'})
await writeFile(new URL(key+'.parity.json',base),JSON.stringify(parity,null,2)+'\n',{flag:'wx'})
console.log(parity)
