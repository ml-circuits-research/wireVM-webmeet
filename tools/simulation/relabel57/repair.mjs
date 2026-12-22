// Replay the typed reference action sequence and the repaired plan on the same
// live scene. Preserve the visitor's original reading and all non-search calls.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {sentences} from '../../../models/common/training/translate.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {relabel} from '../relabel54/plan.mjs'

const [folder,name,file='repairs.jsonl',lane='0',lanes='1']=process.argv.slice(2)
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const data=readFileSync(join(folder,file),'utf8').trimEnd().split('\n').map(JSON.parse)
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
runtime.host.nominalSpans=process.env.NOMINAL_SPANS==='1'
const bank=[...policyConfig.bank]
const active=await policy(runtime,'frozen',bank)
async function run(state,{syntax,calls}){
  const tx=request(active,state,sentences(syntax)),targets=[]
  verifyWorld(state,tx)
  for(const call of calls){
    targets.push(wireTarget(active.lib.config,tx.enc,call))
    await tx.step(call)
  }
  targets.push(wireTarget(active.lib.config,tx.enc,null))
  return {enc:tx.enc,targets,...tx.finish(),calls,observations:tx.observations}
}
async function repair(r){
  const {key,i,id,say,syntax,calls}=r
  const row={key,i,id,message:sha(say),input:sha(syntax),originalLabels:sha(calls)}
  try{
    let state
    if(r.prior){
      bank.splice(0,bank.length,...policyConfig.bank.filter(b=>b.id===r.axis),...policyConfig.bank.filter(b=>b.id!==r.axis))
      state=trainingSession()
      for(const step of r.prior)state=(await active.remember(await run(state,step))).session
      assert.equal(state.focus,r.focus)
      assert.deepEqual(state.scene.objects.map(o=>o.label),r.scene.objects.map(o=>o.label))
    }else state=trainingSession(r.scene,r.focus)
    const expected=await run(state,r)
    row.context=expected.enc.context
    const result=await relabel(active,state,sentences(syntax),calls,expected,say)
    if(result.audit.reason)return {...row,reason:result.audit.reason}
    const {plan,bindings}=result.audit
    assert.equal(result.audit.originalLabels,row.originalLabels)
    const actual=await run(state,{syntax,calls:plan})
    assert.deepEqual(actual.session.scene,expected.session.scene)
    assert.equal(actual.response,expected.response)
    assert.deepEqual(actual.session.pending,expected.session.pending)
    assert.equal(actual.session.focus,expected.session.focus)
    assert.equal(actual.session.interview?.toSOP(),expected.session.interview?.toSOP())
    Object.assign(row,{plan,bindings,labels:sha(plan),effect:sha(actual.session.scene)})
  }catch(e){row.reason=e.message.split('\n')[0]}
  return row
}
const rows=[]
try{
  for(const [index,r] of data.entries())if(index%Number(lanes)===Number(lane))rows.push(await repair(r))
}finally{await runtime.lib.close();await closeReader()}
const counts={}
for(const r of rows)counts[r.reason??'verified']=(counts[r.reason??'verified']??0)+1
writeFileSync(join(folder,name),rows.map(r=>JSON.stringify(r)+'\n').join(''),{flag:'wx'})
console.log(counts)
