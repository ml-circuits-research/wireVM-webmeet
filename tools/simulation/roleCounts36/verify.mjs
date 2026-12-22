// Cross-check all counted inputs against causal JavaScript prefixes.
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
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

const [mode]=process.argv.slice(2)
const key=mode+'-roleCounts36-full'
const base=new URL('../../../runs/roleCounts36/',import.meta.url)
const get=path=>readFile(new URL(path,base))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const lines=async path=>(await get(path)).toString('utf8').trimEnd().split('\n').map(JSON.parse)
const report=JSON.parse(await get('coverage.json'))
assert(report.pass)
const data=JSON.parse(await get(key+'.json'))
const bytes=await get(key+'.zip')
const parent=await get('../../models/'+mode+'/weights/candidates/exchanges-v1/'+mode+'-input4-'+
  (mode==='wireVSS'?'copied':'sum')+'.zip')
assert.equal(sha(bytes),data.sha256)
assert.equal(sha(parent),data.params.source)
assert.equal(data.params.source,data.params.backbone)
assert.equal(data.params.countCoverage,sha(await get('coverage.json')))
assert.equal(data.params.pool,sha(await get('../storyPointer35/pool.json')))
assert.equal(report.counts,sha(await get('counts.jsonl')))
assert.equal(report.pairsSHA,data.log.pairsSHA)
assert.equal(data.params.roleData,sha(await get('../stories35/scene.jsonl')))
const original=(await unpack(Uint8Array.from(parent).buffer)).get('weights')
const files=await unpack(Uint8Array.from(bytes).buffer)
const manifest=files.get('manifest.json')
const all=new Uint8Array(files.get('weights'))
assert.deepEqual(all.slice(0,original.byteLength),new Uint8Array(original))
assert.equal(Buffer.from(all.slice(original.byteLength)).toString('base64'),data.binding.float32le)
assert.deepEqual(manifest.binding,data.binding.coordinates)
assert.equal(manifest.argumentOrder,'counted')
assert.deepEqual(manifest.simulation,data.params)
const requests=await lines('../stories35/scene.jsonl')
const records=await lines('../storyPointer35/slots.jsonl')
const counts=await lines('counts.jsonl')
const order=JSON.parse(await get('../storyPointer35/schedules.json')).full
const pairs=order.flatMap(i=>records[i].peers.map(bad=>({i,bad})))
const probes=new Map()
for(const sample of data.parity){
  const {i,bad}=pairs[sample.index]
  assert.equal(i,sample.source)
  assert.equal(bad,sample.bad)
  if(!probes.has(i))probes.set(i,[])
  probes.get(i).push(sample)
}
const {runtime}=await openModel(mode,{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const checks=[]
let maxError=0
try{
  const active=await policy(runtime,'frozen')
  const cfg=active.lib.config
  assert.equal(cfg.dataset,data.params.menu)
  const project=argumentProjection(files,cfg)
  assert(project.ordered)
  const initial=constantFeatures(cfg)
  const convert=space(cfg)
  let index=0
  const states=new Map()
  const prefixKey=(parent,history)=>sha(JSON.stringify([parent,history.map(({focus,syntax,calls,reply})=>[focus,syntax,calls,reply])]))
  for(const [t,q] of requests.entries()){
    assert.equal(q.split,'train')
    const state=q.history.length?states.get(prefixKey(q.parent,q.history)):{...start(q.scene),focus:q.focus??''}
    assert.deepEqual(state.scene,q.scene)
    assert.equal(state.focus,q.focus??'')
    const tx=request(active,state,sentences(q.syntax))
    const {enc}=tx
    const first=initial.length+enc.worldCount
    const end=enc.handles.length-1
    const input=initial.concat(enc.features).map(convert)
    const values=initial.concat(enc.features).map(valueRoles)
    const query=inputRoles(values,input,first,end)
    const positions=orderedPositions(values,input,initial.length,first,end)
    const score=project(query,positions)
    const completed=[]
    const count=address=>Array.from({length:report.width},(_,j)=>completed.filter(args=>args[j]===address).length)
    for(const [action,call] of q.calls.entries()){
      const [step,op,...raw]=wireTarget(cfg,enc,call)
      const args=raw.slice(0,cfg.slots[op].length)
      for(const [slot,good] of args.entries()){
        if(!object({type:cfg.classes[enc.types[good]]}))continue
        const c=records[index]
        const peers=enc.types.flatMap((type,j)=>j!==good&&j<initial.length+step&&cfg.domain[op][slot][type]?[j]:[])
        assert.equal(c.id,q.id)
        assert.deepEqual([t,action,step,op,slot,good,peers],[c.t,c.action,c.step,c.op,c.slot,c.good,c.peers])
        assert.deepEqual([good,...peers].map(count),counts[index])
        for(const p of probes.get(index)??[]){
          const prior=completed.at(-1)??[]
          const current=args.slice(0,slot)
          assert.deepEqual(query,p.query)
          assert.deepEqual(positions,p.order)
          assert.deepEqual(current,p.current)
          assert.deepEqual(prior,p.prior)
          assert.deepEqual(count(good),p.chosenCounts)
          assert.deepEqual(count(p.bad),p.rivalCounts)
          const candidates=initial.concat(enc.features).map(valueRoles)
          assert.deepEqual(candidates[good],p.a)
          assert.deepEqual(candidates[p.bad],p.b)
          const actual=score(op,slot,p.a,good,current,prior)-score(op,slot,p.b,p.bad,current,prior)
          const error=Math.abs(actual-p.gap)
          assert(error<1e-8)
          maxError=Math.max(maxError,error)
          checks.push({source:index,id:q.id,index:p.index,emitted:good>=end})
        }
        index++
      }
      await tx.step(call)
      completed.push(args)
      score.record(args)
    }
    const result=await active.remember({...tx.finish(),observations:tx.observations,calls:q.calls})
    assert.deepEqual(result.session.scene,q.after)
    assert.equal(result.presentation.text,q.reply)
    assert.equal(result.replySyntax,q.replySyntax)
    states.set(prefixKey(q.parent,[...q.history,q]),result.session)
  }
  assert.equal(index,records.length)
  assert.equal(index,counts.length)
  assert.equal(checks.length,data.parity.length)
}finally{
  await closeReader()
  await runtime.lib.close()
}
const parity=[{name:key,sha256:data.sha256,probes:checks.length,maxError}]
await writeFile(new URL(key+'.cross.json',base),JSON.stringify(checks,null,2)+'\n',{flag:'wx'})
await writeFile(new URL(key+'.parity.json',base),JSON.stringify(parity,null,2)+'\n',{flag:'wx'})
console.log(parity)
