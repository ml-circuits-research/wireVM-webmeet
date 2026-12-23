// CPU-only integration through the real editor and portable inference kernels.
// Load only original training inputs, not the training programs or desired effects.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {close} from '../contrasts74/reader.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'

const paths=process.argv.slice(2)
assert.equal(paths.length,5)
const digest=x=>createHash('sha256').update(x).digest('hex')
const cases=[],inputs={}
for(const key of ['paths100-whole-0','sketch127-0']){
  const header=JSON.parse(readFileSync('runs/mass38/'+key+'/input4.json'))
  const body=readFileSync('runs/'+key+'/scene.jsonl')
  inputs[key]=digest(body)
  assert.equal(inputs[key],header.accepted)
  for(const row of body.toString().split('\n').slice(0,3)){
    const {syntax,sourceOrder,split,turn,scene,focus}=JSON.parse(row)
    assert.equal(split,'train')
    cases.push({syntax,sourceOrder,scene,focus,turn})
  }
}
const sizes=[],all=[]
try{
  for(const path of paths){
    const records=[]
    const {model,runtime}=await loadCandidate('wireVSS',path,undefined,
        trace=>records.push(digest(JSON.stringify(trace))),{reusePrefix:false,circuits:false})
    try{
      const {project}=await configure('joint93',model,runtime)
      installCircuits(model,project)
      const results=[]
      for(const row of cases){
        const {scene,focus,syntax,sourceOrder}=structuredClone(row)
        const index=records.length
        const r=await model.run(runtime,{...start(scene),focus},sentences(syntax,sourceOrder))
        assert(!r.error||!String(r.error).includes('TypeError'))
        assert(records.length>index,'No model decisions recorded')
        results.push(digest(JSON.stringify([r.calls,r.receipts,r.error,r.session?.scene,records.slice(index)])))
      }
      sizes.push(records.length)
      all.push(results)
    }finally{
      await model.close?.()
      await runtime.lib.close()
    }
  }
}finally{await close()}
assert.deepEqual(all[0],all[1])
assert.deepEqual(all[0],all[3])
assert.notDeepEqual(all[0],all[2])
assert.notDeepEqual(all[0],all[4])
console.log(JSON.stringify({inputs,prefixes:sizes,zeroMatching:true,nonzeroContributes:true,
  purpose:'Integration only. Frozen training inputs. No accuracy claim.',digests:all.map(a=>digest(JSON.stringify(a)))}))
