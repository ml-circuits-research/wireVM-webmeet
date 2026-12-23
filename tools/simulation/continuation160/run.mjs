// Only signed readings, starting states and frozen model settings enter this process.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {close} from '../contrasts74/reader.mjs'
import {base,hash,json,packets,load,store,header,assertInput,own} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/sketch139/io.mjs'

const [name,first,stride]=process.argv.slice(2)
assert(['whole','witness'].includes(name))
const cache=join(base,'runs/sketch139/cache')
const ready=join(cache,'ready.json')
assert.equal(hash(ready),'8c9ad369ff059cc85b9544b171ecdafcfea0190409d781725f192e28ccb20536')
const control=join(base,'tests/lineage/simulation/continuation160/control.json')
assert.equal(hash(control),'13ae5919bf142547aa6ac99d644ac114ec859732f97eda12344fd48d39698c2f')
const p=json(control)
assert.deepEqual(own('run.mjs'),p.code)
for(const [key,pin] of Object.entries(p.sources))assert.equal(hash(join(base,key)),pin,key)
const stem=join(base,'models/wireVSS/weights/candidates/mass38/wireVSS-mass38-sketch127-731')
assert.equal(hash(stem+'.zip'),p.weights)
assert.equal(hash(stem+'.json'),p.sidecar)
const out=join(base,'runs/continuation160',name)
const inputs=json(ready).inputs
let observed=0,trace
const {model,runtime}=await loadCandidate('wireVSS',stem+'.zip',undefined,({logits})=>{
  observed++
  if(trace)trace.push(logits.map((score,i)=>[runtime.lib.config.ops[i]||'STOP',score]).sort((a,b)=>b[1]-a[1]))
},{reusePrefix:false,circuits:false})

try{
  const {project,description}=await configure(p.variant,model,runtime)
  assert.deepEqual(description,p.projection)
  assert.equal(p.condition,runtime.inputCondition)
  assert.equal(p.dataset,runtime.lib.config.dataset)
  assert.equal(model.mode,p.mode)
  assert(!model.circuitPolicy)
  assert.deepEqual(Object.keys(runtime.host.parameterRules).filter(k=>runtime.host.parameterRules[k]).sort(),p.rules)
  if(name==='witness')installCircuits(model,project)
  const code=hash(new URL(import.meta.url))
  for(const i of packets(first,stride,96)){
    const input=hash(header(cache,i,'input'))
    assert.equal(input,inputs[i])
    const rows=[]
    for(const q of load(cache,i,'input').rows){
      assertInput(q)
      const id=q.id
      if(name==='witness'&&id!=='sketch127-00335')continue
      observed=0
      trace=id==='sketch127-00335'?[]:null
      if(!q.whole?.syntax){
        rows.push({id,whole:{invoked:false,clean:false,reason:q.whole?'readingError':'unavailable',error:q.whole?.error}})
        continue
      }
      try{
        const initial={...start(structuredClone(q.scene)),focus:q.focus}
        const syntax=sentences(q.whole.syntax,structuredClone(q.whole.sourceOrder))
        const r=await model.run(runtime,initial,syntax)
        const active=r.error?initial:r.session
        const steps=(r.circuits??[r]).map(({calls,receipts,decisions,observations,partial,interrupted,error,response,interviewQuestion,turn})=>
          ({calls,receipts,decisions,observations,partial,interrupted,error,response,interviewQuestion,turn}))
        const complete=steps.length>0&&steps.every(s=>s.decisions>0)&&observed===steps.reduce((n,s)=>n+s.decisions,0)
        const clean=observed>0&&complete&&!r.cancelled&&[r,...steps].every(s=>!s.error&&!s.partial&&!s.interrupted)
        rows.push({id,whole:{entered:true,invoked:observed>0,observed,complete,clean,steps,
          scene:active.scene,focus:active.focus,profile:active.interviewView?.observations?.length??0,
          undo:active.back.length,turns:active.index/2,pending:!!active.pending,clarification:!!active.world?.clarification?.length,
          consent:r.consent,question:r.interviewQuestion,answer:r.presentation?.text,links:r.links,
          error:r.error,partial:r.partial,interrupted:r.interrupted,cancelled:r.cancelled},trace})
      }catch(e){rows.push({id,whole:{invoked:observed>0,observed,clean:false,failure:e.message},trace})}
    }
    if(rows.length){
      store(out,i,'actual',{input,control:hash(control),code,mode:name},rows)
      console.log(i,rows.length,rows.filter(x=>x.whole.failure).length)
    }
    if(name==='witness')break
  }
}finally{
  await model.close?.()
  await runtime.lib.close()
  await close()
}
