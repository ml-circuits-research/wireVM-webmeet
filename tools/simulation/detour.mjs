// Offline paired world preparation, independent of the visitor utterance.
// Use the original session targets including the unscored setup steps.
import assert from 'node:assert/strict'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {parseProgram} from '../../wireVMTools/common/vm.mjs'
import {start,initial} from '../../wireVMTools/diagram/scene.mjs'
import {dump} from '../../wireVMTools/common/state.mjs'
import {pair} from '../../models/common/training/translate.mjs'
import {ask} from '../interview/observations.mjs'
import {policy} from './arms.mjs'

export async function detour(runtime,base,convert,q,one){
  assert(q.session||q.editor)
  assert(Number.isInteger(q.question))
  const entry=policyConfig.bank[q.question]
  assert(entry)
  const active=await policy(runtime,'frozen',[entry])
  const tools=active.interview
  const {world,question}=tools.execute(tools.initial,0,[],[ask])
  assert.equal(question,entry.question)
  const rows=[]
  const steps=[]
  if(q.editor){
    const checked=pair(runtime.host,runtime.lib,convert,q.editor,({row,current,translated})=>{
      assert.equal(row.split,'train')
      steps.push({current,syntax:row.syntax,calls:translated,score:row.example!=='context'})
    })
    assert(!checked.failed,JSON.stringify(checked.failed))
  }else{
    for(const t of q.session){
      assert.equal(t.split,'train')
      steps.push({syntax:t.syntax,calls:parseProgram(t.calls),expected:t.expected,score:true})
    }
  }
  let plain=steps[0].current??start(initial([]))
  let pending={...plain,interview:world,interviewView:tools.snapshot(world)}
  for(const [index,step] of steps.entries()){
    if(step.current)assert.equal(dump(base.host,plain),dump(base.host,step.current))
    const ref=await one(base,plain,step.syntax,step.calls)
    const clone=await one(active,pending,step.syntax,step.calls)
    if(step.expected!==undefined)assert.equal(ref.response,step.expected)
    assert.equal(ref.response,clone.response)
    assert.equal(ref.svg,clone.svg)
    assert.equal(dump(base.host,ref.session),dump(active.host,clone.session))
    assert.equal(clone.session.interview.toSOP(),world.toSOP())
    assert.equal(clone.session.interviewHistory.length,index+1)
    assert.equal(clone.session.interviewView.questions.at(-1).status,null)
    if(step.score)rows.push(q.withQuestion?clone:ref)
    plain=ref.session
    pending=clone.session
  }
  return rows
}
