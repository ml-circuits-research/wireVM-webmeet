// Independent reconstruction of the numeric query and pointer addresses from the JS training codec.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {openModel} from '../../../models/common/release.mjs'
import {constantFeatures} from '../../../models/common/encoder.mjs'
import {inputRoles,valueRoles,orderedPositions} from '../../../models/common/binding.mjs'
import {space} from '../../../models/common/space.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'

const [mode,tranche,seed]=process.argv.slice(2)
const root=new URL('../../../runs/roles32/',import.meta.url)
const lines=async path=>(await readFile(new URL(path,root),'utf8')).trimEnd().split('\n').map(JSON.parse)
const data=await lines(tranche==='base'?
  '../../../sop-llm-dataset/datasets/common/simulation/batches/backward31/accepted.jsonl':'expanded/train.jsonl')
const rows=new Map(data.map(q=>[q.id,q]))
const log=await lines([mode,tranche,seed].join('-')+'.slots.jsonl')
const file=[mode,'roles32',tranche,'linked',seed].join('-')
const model=JSON.parse(await readFile(new URL(file+'.json',root)))
const indices=log.flatMap(c=>c.peers.map(bad=>({c,bad})))
assert.equal(indices.length,model.log.pairs)
const {runtime}=await openModel(mode,{weights:false,observer:'typed'})
runtime.inputCondition='input1'
try {
  const active=await policy(runtime,'frozen')
  const cfg=active.lib.config
  const base=constantFeatures(cfg)
  const convert=space(cfg)
  const checks=[]
  for(const probe of model.parity){
    const {c,bad}=indices[probe.index]
    assert.equal(c.good,probe.good)
    assert.equal(bad,probe.bad)
    const q=rows.get(c.id)
    const tx=request(active,{...start(q.scene),focus:q.focus??''},sentences(q.syntax))
    const {enc}=tx
    const first=base.length+enc.worldCount
    const end=base.length+enc.features.length-1
    const input=base.concat(enc.features).map(convert)
    const values=base.concat(enc.features).map(valueRoles)
    assert.deepEqual(inputRoles(values,input,first,end),probe.query)
    assert.deepEqual(orderedPositions(values,input,base.length,first,end),probe.order)
    for(const call of q.calls.slice(0,c.action))await tx.step(call)
    const all=base.concat(enc.features).map(valueRoles)
    assert.deepEqual(all[probe.good],probe.a)
    assert.deepEqual(all[probe.bad],probe.b)
    const addresses=(op,call)=>cfg.slots[op].map(k=>enc.handles.indexOf(call.args[k]))
    const current=addresses(c.op,q.calls[c.action])
    assert.deepEqual(current.slice(0,c.slot),probe.current)
    assert.equal(current[c.slot],probe.good)
    const prior=q.calls[c.action-1]
    assert.deepEqual(prior?addresses(cfg.ops.indexOf(prior.type),prior):[],probe.prior)
    checks.push({id:c.id,index:probe.index})
  }
  await writeFile(new URL(file+'.cross.json',root),JSON.stringify(checks,null,2)+'\n',{flag:'wx'})
  console.log(file,checks.length)
} finally {
  await closeReader()
  await runtime.lib.close()
}
