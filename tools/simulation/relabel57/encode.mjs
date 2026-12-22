import assert from 'node:assert/strict'
import {open} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {createInterface} from 'node:readline'
import {sentences} from '../../../models/common/training/translate.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {encoder} from '../../context/encode.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'

const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
runtime.inputCondition='input4'
runtime.host.nominalSpans=true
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

const codec=encoder(active)
const log=await open(process.argv[2],'wx')
const output=value=>console.log(JSON.stringify(value))
async function prepare(r){
  bank.splice(0,bank.length,...policyConfig.bank.filter(b=>b.id===r.axis),...policyConfig.bank.filter(b=>b.id!==r.axis))
  let state=r.prior?trainingSession(r.initial,r.initialFocus):trainingSession(r.scene,r.focus)
  for(const past of r.prior??[]){
    const turn=await active.remember(await run(state,past))
    if(past.reply)assert.equal(turn.presentation.text,past.reply)
    state=turn.session
  }
  if(r.scene){
    assert.equal(state.focus,r.focus??'')
    assert.deepEqual(state.scene.objects.map(o=>o.label),r.scene.objects.map(o=>o.label))
  }
  const expected=await run(state,r)
  const actual=r.origin==='opening'?expected:await run(state,{syntax:r.syntax,calls:r.plan})
  assert.deepEqual(actual.session.scene,expected.session.scene)
  assert.equal(actual.response,expected.response)
  assert.equal(actual.interviewQuestion,expected.interviewQuestion)
  assert.deepEqual(actual.session.pending,expected.session.pending)
  assert.equal(actual.session.focus,expected.session.focus)
  assert.equal(actual.session.interview?.toSOP(),expected.session.interview?.toSOP())
  const {enc}=actual
  const trace={id:r.id,key:r.key,i:r.i,origin:r.origin,input:sha(r.syntax),message:sha(r.say),
    originalLabels:sha(r.calls),labels:sha(r.plan),before:sha(state.scene),after:sha(actual.session.scene),
    context:enc.context,plan:r.plan,bindings:r.bindings}
  await log.writeFile(JSON.stringify(trace)+'\n')
  return {...codec.encode([actual]),memory:[enc.worldCount]}
}
try{
  output(codec.header)
  for await(const line of createInterface({input:process.stdin})){
    const r=JSON.parse(line)
    try{output(r.seeds?codec.atoms(r.seeds):await prepare(r))}
    catch(e){console.error(r.id,r.key,r.i);throw e}
  }
}finally{await log.close();await closeReader();await runtime.lib.close()}
