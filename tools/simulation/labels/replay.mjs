// Rebuild the training worlds after independent reannotation. Earlier scores
// change the next-question ranking, so the tool receives the original question
// schedule. No answer, reference score or future question enters a model input.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start,initial} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {serialize} from '../../../wireVMTools/common/wires.mjs'
import {dump} from '../../../wireVMTools/common/state.mjs'
import {ask,propose} from '../../interview/observations.mjs'
import {digest} from '../../interview/sol.mjs'
import {home} from '../record.mjs'
import {policy} from '../arms.mjs'

const hash=x=>digest(JSON.stringify(x))
const sop=arr=>arr.map(serialize)
const snapshot=(active,state)=>({editor:dump(active.host,state),profile:state.interview.toSOP(),
  history:(state.interviewHistory??[]).map(sop)})
export const bank=prompt=>{
  const found=policyConfig.bank.filter(a=>a.question===prompt)
  assert.equal(found.length,1,prompt)
  return found[0]
}
async function run(runtime,prior,labels){
  const available=[bank(prior.turns[0].open.prompt)]
  const active=await policy(runtime,'frozen',available)
  const {interview:tools,lib:{config}}=active
  const {world}=tools.execute(tools.initial,0,[],[ask])
  let state={...start(initial([])),interview:world,interviewView:tools.snapshot(world)}
  const s={visitor:prior.visitor,split:'train',source:prior.source,seed:prior.seed,
    policy:config.dataset,mode:runtime.lib.config.dataset,initial:snapshot(active,state),turns:[],accepted:false}
  assert.equal(s.initial.profile,prior.initial.profile)
  for(const [i,t] of prior.turns.entries()){
    const l=labels[i]
    assert.equal(l.visitor,s.visitor)
    assert.equal(l.index,i+1)
    assert.equal(l.key,hash([t.open.prompt,t.say]))
    const open=state.interviewView.questions.at(-1)
    assert(open.status===null&&open.prompt===t.open.prompt&&open.axis===t.open.axis)
    const row={index:i+1,open,say:t.say,syntax:t.syntax,complete:l.complete,label:l.key,steps:[],
      before:hash(snapshot(active,state))}
    const reference=Object.fromEntries(l.ratings.map(([axis,score])=>[axis,score]))
    const {calls,rejected}=propose(open,i+1,t.syntax,reference,l.ratings)
    assert.deepEqual(rejected,[])
    const tx=request(active,state,sentences(t.syntax))
    row.visible={state:sop(tx.stateWires),input:sop(tx.inputWires),markers:sop(tx.markers)}
    row.start=tx.enc.features.length
    for(const call of calls){
      const step={at:tx.enc.features.length,call,target:wireTarget(config,tx.enc,call)}
      const count=tx.observations.length
      // The external list is read by the real question tool only after
      // the teacher's decision has been encoded for this step.
      if(call.type===ask.type)available.splice(0,available.length,bank(t.response))
      await tx.step(call)
      step.outputs=sop(tx.observations.slice(count))
      assert.equal(step.at+step.outputs.length+1,tx.enc.features.length)
      row.steps.push(step)
    }
    row.stop=wireTarget(config,tx.enc,null)
    const result=tx.finish()
    state=result.session
    assert.equal(result.interviewQuestion,t.response)
    assert.equal(result.response,t.response)
    assert.equal(state.interviewView.questions.at(-2).status,'answered')
    assert.equal(state.interviewView.questions.at(-1).prompt,t.response)
    const added=state.interviewView.observations.filter(o=>o.turn===i+1)
    assert.deepEqual(added.map(o=>[o.axis,o.score,o.basis]),l.ratings.map(([axis,value,,direct])=>
      [axis,value,direct?'stated':'inferred']))
    assert(row.stop&&tx.enc.features.length<=4096)
    row.response=result.response
    row.after=hash(snapshot(active,state))
    s.turns.push(row)
  }
  s.final=snapshot(active,state)
  s.accepted=true
  return s
}
if(import.meta.main){
  const [op]=process.argv.slice(2)
  assert(['verify','write','preflight'].includes(op))
  const dir=join(home,'batches/profile-v1')
  const raw=gunzipSync(await readFile(join(dir,'records.jsonl.gz')))
  const meta=JSON.parse(await readFile(join(dir,'manifest.json')))
  assert.equal(digest(raw),meta.digest)
  const sessions=raw.toString().trim().split('\n').map(JSON.parse)
  assert.equal(sessions.length,102)
  for(const [i,s] of sessions.entries()){
    assert(s.accepted&&s.split==='train'&&s.turns.length===5&&meta.reports[i].hash===hash(s))
    for(const t of s.turns){bank(t.open.prompt);bank(t.response)}
  }
  if(op==='preflight'){
    console.log('Checked each original question and follow-up')
  }else{
    const ad=join(home,'annotations/profile-v1')
    const scores=await readFile(join(ad,'consensus.jsonl'))
    assert.equal(digest(scores),JSON.parse(await readFile(join(ad,'summary.json'))).records)
    const labels=scores.toString().trim().split('\n').map(JSON.parse)
    assert.equal(labels.length,510)
    const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
    try{
      const output=[],reports=[]
      for(const [i,v] of sessions.entries()){
        const s=await run(runtime,v,labels.slice(i*5,i*5+5))
        reports.push({visitor:s.visitor,accepted:true,hash:hash(s),turns:s.turns.length,
          complete:s.turns.filter(t=>t.complete).length,observations:s.turns.reduce((n,t)=>n+t.steps.length-2,0)})
        output.push(JSON.stringify(s)+'\n')
      }
      const body=output.join(''),target=join(home,'batches/consensus-v1')
      const report={source:'consensus',split:'train',policyDecisions:false,parent:meta.digest,
        labels:digest(scores),sha256:digest(body),reports}
      if(op==='write'){
        await mkdir(target)
        await writeFile(join(target,'records.jsonl.gz'),gzipSync(body),{flag:'wx'})
        await writeFile(join(target,'manifest.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
      }else{
        assert.deepEqual(JSON.parse(await readFile(join(target,'manifest.json'))),report)
        assert.equal(digest(gunzipSync(await readFile(join(target,'records.jsonl.gz')))),report.sha256)
      }
      console.log('Consensus replay',op,report.sha256,reports.length)
    }finally{await runtime.lib.close()}
  }
}
