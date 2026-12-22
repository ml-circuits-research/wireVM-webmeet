// Verify the training probes in JS before scoring the preregistered contrast projection.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {openModel} from '../../../models/common/release.mjs'
import {unpack} from '../../../models/common/archive.mjs'
import {argumentProjection} from '../../../models/common/binding.mjs'
import {policy} from '../arms.mjs'
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const [mode,allocation,seed]=process.argv.slice(2)
assert(['toolVSS','wireVSS'].includes(mode)&&['repeat','explicit'].includes(allocation))
assert(['731','732','733'].includes(seed))
const root=new URL('../../../runs/references34/'+allocation+'/',import.meta.url)
const {runtime}=await openModel(mode,{weights:false,observer:'typed'})
runtime.inputCondition='input4'
try{
  const current=await policy(runtime,'frozen')
  const cfg=current.lib.config
  const source=await readFile(new URL('parents/'+[mode,'input4','references32','full',seed].join('-')+'.zip',root))
  const parent=await unpack(Uint8Array.from(source).buffer)
  const frozen=new Uint8Array(parent.get('weights'))
  const report=[]
  for(const treatment of ['random','contrast']){
    const name=[mode,'input4',treatment,seed].join('-')
    const record=JSON.parse(await readFile(new URL(name+'.json',root)))
    const bytes=await readFile(new URL(name+'.zip',root))
    assert.equal(sha(bytes),record.sha256)
    assert.equal(sha(source),record.params.source)
    const candidate=await unpack(Uint8Array.from(bytes).buffer)
    const weights=new Uint8Array(candidate.get('weights'))
    assert.deepEqual(weights.slice(0,frozen.length),frozen)
    const info=candidate.get('manifest.json')
    assert.equal(info.dataset,cfg.dataset)
    assert.equal(info.argumentOrder,undefined)
    assert.deepEqual(info.simulation,record.params)
    assert.equal(info.simulation.inputCondition,'input4')
    assert.equal(info.simulation.study,'references34')
    assert.equal(info.simulation.allocation,allocation)
    assert.equal(info.simulation.projection,treatment)
    assert.equal(info.simulation.seed,Number(seed))
    const project=argumentProjection(candidate,cfg)
    assert(!project.ordered)
    assert.equal(weights.length,frozen.length+info.binding.length*4)
    assert(record.parity.length)
    let maxError=0
    for(const {op,slot,query,a,b,gap} of record.parity){
      const score=project(query)
      const error=Math.abs(score(op,slot,a)-score(op,slot,b)-gap)
      assert(error<1e-8)
      maxError=Math.max(maxError,error)
    }
    report.push({name,allocation,weights:record.sha256,source:record.params.source,checked:record.parity.length,maxError})
  }
  await writeFile(new URL([mode,'input4',seed].join('-')+'.parity.json',root),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify(report))
}finally{await runtime.lib.close()}
