// Check the guard against the existing, unchanged, free-running partial execution trace.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {loadCandidate} from '../load.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {closeReader} from '../exchanges/reader.mjs'
const root=new URL('../../../tests/lineage/simulation/',import.meta.url)
const archive=new URL('../../../models/wireVSS/weights/candidates/mass38/wireVSS-mass38-align66-731.zip',import.meta.url)
const dest=new URL('recovery73/',root)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const data=(folder,key='wireVSS-align66-transfer')=>{
  const name=folder+'/'+key
  const trace=gunzipSync(readFileSync(new URL(name+'.jsonl.gz',root)))
  const stamp=JSON.parse(readFileSync(new URL(name+'.json',root)))
  assert.equal(sha(trace),stamp.raw)
  assert.equal(sha(readFileSync(archive)),stamp.archive??stamp.weights)
  return {stamp,rows:trace.toString().trimEnd().split('\n').map(JSON.parse)}
}
const atomic=data('lookup41'),partial=data('partial68')
const raw=readFileSync(new URL('lookup41/transfer.jsonl',root))
assert.equal(atomic.stamp.fixtures,sha(raw))
const requests=raw.toString().trimEnd().split('\n').map(JSON.parse)
const {model,runtime}=await loadCandidate('wireVSS',archive,undefined,undefined,{reusePrefix:false,acknowledgement:true,partialResults:true})
const log=[]
try{
  for(const [i,{id,objects}] of requests.entries()){
    const {syntax,base}=atomic.rows[i]
    const prev=partial.rows[i]
    assert.equal(prev.id,id)
    assert.equal(atomic.rows[i].id,id)
    const scene=initial(objects.map(o=>[o.label,o.colour]))
    scene.layout.manual=true
    for(const [j,o] of objects.entries())Object.assign(scene.objects[j],o)
    const tx=request(runtime,start(scene),sentences(syntax))
    assert.equal(sha(JSON.stringify([tx.enc.features,tx.enc.handles])),base.input)
    const t=performance.now()
    const r=await tx.predict(model)
    const ms=performance.now()-t
    const stop=r.repeatedRejection
    if(stop){
      assert.equal(r.decisions,stop)
      assert(r.interrupted&&r.partial)
      assert.equal(r.calls.length,stop)
      assert.equal(r.receipts.at(-1).status,'skipped')
      assert(r.receipts.at(-2).issue)
      assert.deepEqual(r.calls.at(-1),r.calls.at(-2))
      assert(r.response.includes(r.interrupted))
      assert(!prev.pass)
    }
    assert.deepEqual(JSON.parse(JSON.stringify(r.calls)),prev.calls.slice(0,stop))
    assert.deepEqual(JSON.parse(JSON.stringify(r.session.scene)),prev.after)
    log.push({id,previous:prev.calls.length,decisions:r.decisions,ms,calls:r.calls.length,
      interrupted:r.interrupted,repeatedRejection:stop,partial:r.partial,error:r.error,
      ...stop?{receipt:r.receipts,reply:r.response}:{}})
  }
}finally{await runtime.lib.close();await closeReader()}
const body=log.map(r=>JSON.stringify(r)+'\n').join('')
const report={archive:partial.stamp.archive,previous:partial.stamp.raw,inputs:atomic.stamp.raw,
  raw:sha(body),rows:log.length,identicalScenes:log.length,interrupted:log.filter(r=>r.interrupted).length,
  repeated:log.filter(r=>r.repeatedRejection).length,partial:log.filter(r=>r.partial).length,
  errors:log.filter(r=>r.error).length}
mkdirSync(dest,{recursive:true})
writeFileSync(new URL('repetition.jsonl.gz',dest),gzipSync(body),{flag:'wx'})
writeFileSync(new URL('repetition.json',dest),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log(report)
