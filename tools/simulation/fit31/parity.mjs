// Cross-language projection verification before any development case is opened.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {openModel} from '../../../models/common/release.mjs'
import {unpack} from '../../../models/common/archive.mjs'
import {argumentProjection} from '../../../models/common/binding.mjs'
import {policy} from '../arms.mjs'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const [folder,mode,condition] = process.argv.slice(2)
const {runtime} = await openModel(mode,{weights:false,observer:'typed'})
runtime.inputCondition = condition
try {
  const active = await policy(runtime,'frozen')
  const cfg = active.lib.config
  const suffix = mode === 'toolVSS' ? 'sum' : 'copied'
  const parentFile = new URL('../../../models/'+mode+'/weights/candidates/exchanges-v1/'+mode+'-'+condition+'-'+suffix+'.zip',import.meta.url)
  const parent = await readFile(parentFile)
  const frozen = (await unpack(Uint8Array.from(parent).buffer)).get('weights')
  const report = []
  for (const treatment of ['random','contrast']) {
    for (const seed of [731,732,733]) {
      const key = [mode,condition,treatment,seed].join('-')
      const base = join(folder,key)
      const data = JSON.parse(await readFile(base+'.json'))
      const bytes = await readFile(base+'.zip')
      assert.equal(sha(bytes),data.sha256)
      assert.equal(sha(parent),data.params.source)
      const files = await unpack(Uint8Array.from(bytes).buffer)
      const weights = files.get('weights')
      assert.deepEqual(new Uint8Array(weights).slice(0,frozen.byteLength),new Uint8Array(frozen))
      const info = files.get('manifest.json')
      assert.equal(info.dataset,cfg.dataset)
      assert.deepEqual(info.simulation,data.params)
      assert.equal(info.simulation.inputCondition,condition)
      assert.equal(info.simulation.projection,treatment)
      assert.equal(info.simulation.seed,seed)
      const project = argumentProjection(files,cfg)
      assert(data.parity.length)
      let maxError=0
      for (const {op,slot,query,a,b,gap} of data.parity) {
        const score = project(query)
        const error = Math.abs(score(op,slot,a)-score(op,slot,b)-gap)
        assert(error<1e-8)
        maxError=Math.max(maxError,error)
      }
      report.push({key,weights:data.sha256,source:data.params.source,checked:data.parity.length,maxError})
    }
  }
  await writeFile(join(folder,mode+'-'+condition+'.parity.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify(report))
} finally {
  await runtime.lib.close()
}
