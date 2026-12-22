// Cross-language checks on numeric training examples, before any development run.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {unpack} from '../../models/common/archive.mjs'
import {argumentProjection} from '../../models/common/binding.mjs'
import {openModel} from '../../models/common/release.mjs'
import {policy} from './arms.mjs'
const [mode,base]=process.argv.slice(2)
const buf=Uint8Array.from(await readFile(base+'.zip')).buffer
const meta=JSON.parse(await readFile(base+'.json'))
assert.equal(createHash('sha256').update(new Uint8Array(buf)).digest('hex'),meta.sha256)
const files=await unpack(buf)
const {runtime}=await openModel(mode,{weights:false,observer:'typed'})
try{
  const active=await policy(runtime,'frozen')
  const config=active.lib.config
  assert.equal(config.dataset,files.get('manifest.json').dataset)
  const project=argumentProjection(files,config)
  const samples=JSON.parse(await readFile(base+'.checks.json'))
  assert(samples.length>0)
  let maxError=0
  for(const {op,slot,query,a,b,gap} of samples){
    const score=project(query)
    const error=Math.abs(score(op,slot,a)-score(op,slot,b)-gap)
    assert(error<1e-8)
    maxError=Math.max(maxError,error)
  }
  console.log(JSON.stringify({mode,weights:meta.sha256,checked:samples.length,maxError}))
}finally{
  await runtime.lib.close()
}
