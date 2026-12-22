// Replay accepted training trajectories in the public one-call-at-a-time transaction.
// Never import reference plans or intended scores into the policy or the tool.
import {readFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {interviewPolicy} from '../../wireVMTools/profiling/sequence.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../wireVMTools/common/policy-contract.mjs'
import {start,initial} from '../../wireVMTools/diagram/scene.mjs'
import {sentences} from '../../models/common/training/translate.mjs'
import {get,serialize} from '../../wireVMTools/common/wires.mjs'
import {home,digest} from './sol.mjs'
import {ask} from './observations.mjs'

export async function visitors(){
  const dir=join(home,'adaptive'),records=[]
  for(const name of (await readdir(dir)).sort().filter(n=>n.endsWith('.sessions.jsonl'))){
    const rows=(await readFile(join(dir,name),'utf8')).trim().split('\n').filter(Boolean).map(JSON.parse)
    for(const row of rows){
      assert.equal(row.split,'train')
      if(row.accepted)records.push(row)
    }
  }
  return records
}

export async function prepare(runtime,visitor,positions,conversation=true){
  const available=visitor.bank.map(id=>policyConfig.bank.find(a=>a.id===id))
  const active=await interviewPolicy(runtime,policyConfig,{available,positions,conversation})
  // Archived profile-v1 and mixed-v2 trajectories store absolute pointer indices.
  // Reconstruct the original nominal-only input vocabulary for this offline replay.
  active.host.valueProjection='nominal-v1'
  const tools=active.interview
  const first=tools.execute(tools.initial,0,[],[ask])
  return {active,state:{...start(initial([])),interview:first.world,interviewView:tools.snapshot(first.world)}}
}

export async function annotatedTurn(active,state,syntax,calls,trace=false){
  const config=active.lib.config
  const tx=request(active,state,sentences(syntax))
  const used=[tx.enc.features.length]
  const question=state.interviewView.questions.at(-1)
  assert.equal(question.status,null)
  if(active.conversation)assert(tx.markers.some(w=>w.type==='profile.open-reading'&&get(w,'question')===question.id))
  const targets=[],steps=[]
  for(const item of calls){
    const count=tx.observations.length
    const gold=wireTarget(config,tx.enc,item)
    targets.push(gold)
    await tx.step(item)
    const added=tx.observations.slice(count)
    assert.equal(added[0].type,item.type)
    assert.equal(added[0].id,'t'+targets.length)
    if(trace)steps.push({gold,added:added.map(serialize)})
    used.push(tx.enc.features.length)
    assert.equal(used.at(-1),used.at(-2)+added.length+1)
  }
  targets.push(wireTarget(config,tx.enc,null))
  const result=tx.finish()
  assert.equal(result.session.index,state.index+2)
  const answer=result.session.interviewView.questions.find(q=>q.id===question.id)
  assert.equal(answer.status,'answered')
  const observations=result.session.interview.select('profile.observation',{turn:String(state.index/2+1)})
  for(const w of observations)assert.equal(get(result.session.interview.get(get(w,'answer')),'question'),question.id)
  const detail=trace?{question,markers:tx.markers.map(serialize),steps,stop:targets.at(-1),next:result.response}:undefined
  return {result,enc:tx.enc,targets,used,detail}
}

if(import.meta.main){
  const [mode,which]=process.argv.slice(2)
  const {runtime}=await openModel(mode,{weights:false})
  const rows=[]
  try{
    for(const v of await visitors()){
      if(which&&v.id!==which)continue
      const {active,state:initialState}=await prepare(runtime,v,4096)
      let state=initialState
      const turns=[]
      for(const t of v.turns){
        assert.equal(state.interviewView.questions.at(-1).prompt,t.prompt)
        const {result,used,detail}=await annotatedTurn(active,state,t.syntax,t.trace.calls,!!which)
        state=result.session
        assert.equal(digest(state.interview.toSOP()),t.after)
        turns.push({input:t.input,turn:t.i+1,used,detail})
      }
      rows.push({id:v.id,dataset:active.lib.config.dataset,turns})
    }
    assert(rows.length>0)
    console.log(JSON.stringify({mode,weights:false,positions:4096,rows},null,2))
  }finally{await runtime.lib.close()}
}
