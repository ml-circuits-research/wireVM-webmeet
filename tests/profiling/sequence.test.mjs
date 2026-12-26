import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {dataset,openModel} from '../../models/common/release.mjs'
import {prepare} from '../../tools/interview/sequence.mjs'
import {sentences} from '../../models/common/training/translate.mjs'
import {interviewPolicy} from '../../wireVMTools/profiling/sequence.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {start,initial} from '../../wireVMTools/diagram/scene.mjs'
import {wireTarget} from '../../wireVMTools/common/policy-contract.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {get,serialize} from '../../wireVMTools/common/wires.mjs'

const example=async name=>JSON.parse(await readFile(join(dataset,'datasets/common/simulation/batches',name,'example.json')))
for(const name of ['profile-v1','mixed-v2'])test('The archived '+name+' conversation reproduces every visible decision and effect',async t=>{
  const {runtime}=await openModel('wireVSS',{weights:false})
  t.after(()=>runtime.lib.close())
  const row=await example(name)
  const {active,state:first}=await prepare(runtime,{bank:row.seed},4096)
  let state=first
  for(const [i,turn] of row.turns.entries()){
    const tx=request(active,state,sentences(turn.syntax))
    const config=active.lib.config
    assert.equal(tx.enc.features.length,turn.start)
    assert.deepEqual(tx.markers.map(serialize),turn.visible.markers)
    assert.equal(state.interviewView.questions.at(-1).id,turn.open.id)
    assert.ok(tx.markers.some(w=>w.type==='profile.open-reading'&&get(w,'question')===turn.open.id))
    for(const step of turn.steps){
      assert.equal(tx.enc.features.length,step.at)
      assert.deepEqual(wireTarget(config,tx.enc,step.call),step.target)
      const prior=tx.observations.length
      await tx.step(step.call)
      assert.deepEqual(tx.observations.slice(prior).map(serialize),step.outputs)
    }
    assert.deepEqual(wireTarget(config,tx.enc,null),turn.stop)
    const result=tx.finish()
    assert.equal(result.response,turn.response)
    if(!turn.steps.some(s=>s.call.type==='tool.profile-close')){
      assert.equal(result.session.interview.toSOP(),state.interview.toSOP())
      assert.equal(result.session.interviewView.questions.at(-1).id,turn.open.id)
    }
    state=result.session
    assert.equal(state.interviewHistory.length,i+1)
  }
  assert.equal(state.interview.toSOP(),row.final.profile)
})
test('A source from the previous reply cannot support a new statement',async t=>{
  const {runtime}=await openModel('wireVSS',{weights:false})
  t.after(()=>runtime.lib.close())
  const {turns,seed}=await example('profile-v1')
  const {active,state}=await prepare(runtime,{bank:seed},4096)
  const first=request(active,state,sentences(turns[0].syntax))
  for(const step of turns[0].steps)await first.step(step.call)
  const session=first.finish().session
  const before=session.interview.toSOP()
  const next=request(active,session,sentences(turns[1].syntax))
  await next.step(turns[1].steps[0].call)
  const observation=turns[0].steps.find(s=>s.call.type==='tool.profile-observe')
  await assert.rejects(async()=>next.step(observation.call))
  assert.equal(session.interview.toSOP(),before)
})
test('Scores that the tool adds on its own fill the profile and are not shown to the policy',async t=>{
  const {runtime}=await openModel('wireVSS',{weights:false})
  t.after(()=>runtime.lib.close())
  const [a,b,c]=policyConfig.bank.map(q=>q.id)
  const active=await interviewPolicy(runtime,{...policyConfig,links:{links:{[a]:[[b,.9],[c,-.8]]}}},{positions:4096})
  const {turns}=await example('profile-v1'),syntax=sentences(turns[0].syntax)
  const tx=request(active,start(initial([])),syntax)
  await tx.step({type:'tool.profile-infer',args:{axis:'axis.'+a,score:'score.5'}})
  const {session}=tx.finish()
  assert.deepEqual(session.interviewView.observations.map(o=>[o.axis,o.score]),[[a,5],[b,4],[c,2]])
  const next=request(active,session,syntax)
  assert.deepEqual(next.markers.filter(w=>w.type==='profile.observation').map(w=>get(w,'axis')),['axis.'+a])
})
