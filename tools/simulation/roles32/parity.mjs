// Verify every projected probe before starting development inference.
import assert from 'node:assert/strict'
import {readFile, writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {unpack} from '../../../models/common/archive.mjs'
import {argumentProjection} from '../../../models/common/binding.mjs'
const [mode,tranche,seed]=process.argv.slice(2)
const root = new URL('../../../runs/',import.meta.url)
const get = path => readFile(new URL(path,root))
const sha = value => createHash('sha256').update(value).digest('hex')
const cfg=JSON.parse(await get('fit31/input1.json')).menu
const source=await get('web31/'+mode+'-web31-input1-backward-'+seed+'.zip')
const original=(await unpack(Uint8Array.from(source).buffer)).get('weights')
const checks=[]
for(const arm of ['all','order','linked']){
  const name=[mode,'roles32',tranche,arm,seed].join('-')
  const bytes=await get('roles32/'+name+'.zip')
  const data=JSON.parse(await get('roles32/'+name+'.json'))
  const files=await unpack(Uint8Array.from(bytes).buffer)
  assert.equal(sha(bytes),data.sha256)
  assert.equal(sha(source),data.params.continued)
  assert.deepEqual(new Uint8Array(files.get('weights')).slice(0,original.byteLength),new Uint8Array(original))
  assert.deepEqual(files.get('manifest.json').simulation,data.params)
  assert.equal(cfg.dataset,data.params.menu)
  const project=argumentProjection(files,cfg)
  assert.equal(project.ordered,arm!=='all')
  let maxError=0
  assert(data.parity.length)
  for(const {op,slot,query,order,a,b,good,bad,current,prior,gap} of data.parity){
    const score=project(query,order)
    const predicted=score(op,slot,a,good,current,prior)-score(op,slot,b,bad,current,prior)
    maxError=Math.max(maxError,Math.abs(predicted-gap))
    assert(Math.abs(predicted-gap)<1e-8)
  }
  checks.push({name,sha256:data.sha256,maxError,probes:data.parity.length})
}
await writeFile(new URL('roles32/'+[mode,tranche,seed].join('-')+'.parity.json',root),
    JSON.stringify(checks,null,2)+'\n',{flag:'wx'})
console.log(checks)
