// Training-side control. Compare the recorded live decision with the earlier empty scene.
// Both predictions use the same checkpoint and saved reading. Neither is a training label.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {empty} from '../backward31/core.mjs'
import {loadCandidate} from '../load.mjs'
import {trainingSession} from './world.mjs'

const [mode]=process.argv.slice(2)
const pack='runs/mass38/'+mode+'-mass38-relabel54-731.zip'
const base='tests/lineage/simulation/'
const source=base+'reference51/'+mode+'-relabel54-entry'
const hash=b=>createHash('sha256').update(b).digest('hex')
const parse=b=>b.toString().trimEnd().split('\n').map(JSON.parse)
const info=JSON.parse(readFileSync(source+'.json'))
const rows=gunzipSync(readFileSync(source+'.jsonl.gz'))
assert.equal(hash(rows),info.raw)
assert.equal(hash(readFileSync(pack)),info.weights)
const live=trainingSession()
const {layout,...earlier}=live.scene
assert(layout)
assert.deepEqual(earlier,empty())
const readings=new Map()
for(const kind of ['response48/entry','conversationPlans38/knowledge']){
  const path='../sop-llm-dataset/datasets/common/simulation/batches/'+kind+'/records.jsonl.gz'
  for(const d of parse(gunzipSync(readFileSync(path))))if(d.accepted)
    readings.set(hash(d.turns[0].syntax),d.turns[0].syntax)
}
for(const d of parse(readFileSync('runs/stories35/scene.jsonl')))if(!d.history.length&&!d.scene.objects.length)
  readings.set(hash(d.syntax),d.syntax)

const {model,runtime}=await loadCandidate(mode,pack,undefined,undefined,{reusePrefix:false})
const records=[],panel={}
try{
  for(const r of parse(rows)){
    const syntax=readings.get(r.reading)
    assert.equal(hash(syntax),r.reading)
    const tx=request(runtime,start(empty()),sentences(syntax))
    assert.equal(tx.enc.context.world,r.context.world-1)
    assert.equal(tx.enc.context.history,0)
    const result=await tx.predict(model)
    const ask=!result.error&&!!result.interviewQuestion
    const c=panel[r.kind]??={neither:0,both:0,liveOnly:0,earlierOnly:0}
    c[ask?r.ask?'both':'earlierOnly':r.ask?'liveOnly':'neither']++
    records.push({id:r.id,kind:r.kind,reading:r.reading,liveAsk:r.ask,earlierAsk:ask,
      calls:result.calls,error:result.error,context:tx.enc.context})
  }
}finally{await runtime.lib.close()}
const output=base+'live55/'+mode+'-cross'
const raw=records.map(r=>JSON.stringify(r)+'\n').join('')
const summary={source,live:info.raw,weights:info.weights,raw:hash(raw),panel}
writeFileSync(output+'.jsonl.gz',gzipSync(raw),{flag:'wx'})
writeFileSync(output+'.json',JSON.stringify(summary,null,2)+'\n',{flag:'wx'})
console.log(mode,panel)
