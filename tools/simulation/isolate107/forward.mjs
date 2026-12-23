// Optional pworker integration check after network.patch. First intact,
// no-history training row in each available operation/ownership category.
// The editor never sees the expected calls, ownership or recorded effect.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {loadCandidate} from '../load.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import boundary92 from '../boundary92/project.mjs'
import {readGate,root,sha,pinned} from './load.mjs'
import {installPrior} from './prior.mjs'

const folder=join(root,'tests/lineage/simulation/isolate107/a')
const archive=join(root,'models/wireVSS/weights/candidates/mass38/wireVSS-mass38-blend86-731.zip')
const digest='acdc41676d8abe9d8d7cc6b1192d003e8c325727df5829ad7e1ca92201ab16a9'
pinned(archive,digest)
const {fitDir,meta,fit}=readGate(folder)
const verified=JSON.parse(readFileSync(join(fitDir,'verified.json')))
const catalog=JSON.parse(pinned(join(root,'runs/order106/coverage/manifest.json'),meta.registry))
const lines=bytes=>bytes.toString().trimEnd().split('\n')
const held=lines(gunzipSync(pinned(join(fitDir,'scope.jsonl.gz'),verified.raw))).map(JSON.parse)
const eligible=new Set(held.filter(x=>!x.projected).map(x=>x.serial+'/'+x.row))
const selected=new Map()
let serial,scene,index
for(const line of lines(gunzipSync(pinned(join(folder,'records.jsonl.gz'),meta.records)))){
  const r=JSON.parse(line)
  const key=r.type+'/'+r.status
  if(selected.has(key)||!eligible.has(r.serial+'/'+r.row))continue
  if(serial!==r.serial){
    serial=r.serial
    const source=catalog.sources[catalog.stages.blend86.sources[serial]]
    scene=lines(pinned(join(root,source.scene),source.accepted))
    index=lines(gunzipSync(pinned(join(root,'runs/order106/coverage',source.file),source.hash)))
  }
  const trace=JSON.parse(index[r.row]),p=JSON.parse(scene[trace.sceneLine])
  assert.equal(p.split,'train')
  assert.equal(trace.grade,r.grade)
  assert.equal(trace.traceLine,r.trace)
  assert.equal(sha(JSON.stringify(p.syntax)),trace.input)
  if(p.history?.length||p.initialQuestion||(p.opening&&p.opening!=='board'))continue
  selected.set(key,{serial,row:r.row,syntax:p.syntax,order:p.sourceOrder,scene:p.scene,focus:p.focus})
}
assert(selected.size)
const chosen=new Map()
const report={archive:digest,gate:fit.weights,version:verified.version,split:'train',steps:0,values:0,negative:0,
  equalZero:0,maxLogitError:0,checks:[],script:sha(readFileSync(import.meta.filename))}
for(const mode of ['plain','zero','prior']){
  let trace,events
  const {model,runtime}=await loadCandidate('wireVSS',archive,undefined,
    x=>trace.push(x),{reusePrefix:false,circuits:false})
  try{
    assert.equal(model.literalPriorVersion,1)
    runtime.host.parameterRules.lookup=true
    const project=mode==='plain'?boundary92:installPrior(model,{mode,folder,observe:e=>events.push(e)}).projector
    installCircuits(model,project)
    for(const [category,sample] of selected){
      const {serial,row,syntax,order,scene,focus}=sample
      const before={...start(structuredClone(scene)),focus}
      trace=[]
      events=[]
      const result=await model.run(runtime,before,sentences(syntax,order))
      assert.equal(trace.length,result.decisions)
      assert(trace.length>0&&!result.circuits)
      const output={calls:result.calls,error:result.error,receipts:result.receipts,
        response:result.response,scene:result.session.scene,focus:result.session.focus}
      if(mode==='plain'){
        chosen.set(category,{output,trace})
        continue
      }
      assert.equal(events.length,1)
      assert.equal(events[0].reason,'candidate')
      const beforePrior=chosen.get(category)
      const offsets=new Map(events[0].entries.map(([,id,,value])=>[id,value]))
      if(mode==='zero'){
        assert.deepEqual(output,beforePrior.output)
        assert.deepEqual(trace.map(({beforePrior,...rest})=>rest),beforePrior.trace)
        for(const t of trace)assert.deepEqual(t.beforePrior,t.scores)
        report.equalZero++
        continue
      }
      // Operation logits are comparable before the first pointer decision.
      // Later decisions can see different receipts and are no longer paired.
      assert.deepEqual(trace[0].logits,beforePrior.trace[0].logits)
      if(trace[0].scores.length)assert.deepEqual(trace[0].beforePrior[0],beforePrior.trace[0].scores[0])
      for(const t of trace){
        report.steps++
        assert.equal(t.beforePrior.length,t.scores.length)
        for(const [k,scored] of t.scores.entries()){
          assert.deepEqual(Object.keys(scored),Object.keys(t.beforePrior[k]))
          for(const [id,current] of Object.entries(scored)){
            const initial=t.beforePrior[k][id],offset=offsets.get(id)??0
            report.values++
            if(!offset)assert.equal(current,initial)
            else{
              assert(offset<0&&current<=initial)
              report.negative++
              report.maxLogitError=Math.max(report.maxLogitError,Math.abs(current-(initial+offset)))
            }
          }
        }
      }
      report.checks.push({serial,row,category,firstOperationUnchanged:true,sameCalls:
        JSON.stringify(output.calls)===JSON.stringify(beforePrior.output.calls)})
    }
  }finally{await runtime.lib.close?.()}
}
assert.equal(report.equalZero,selected.size)
assert(report.negative>0)
await (await import('../contrasts74/reader.mjs')).close()
console.log(JSON.stringify(report))
