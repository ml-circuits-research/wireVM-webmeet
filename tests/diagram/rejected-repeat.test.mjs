// Exercise the host with explicit decisions. No model receives prediction credit.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {failedLines} from '../../wireVMTools/common/receipts.mjs'
import {openModel} from '../../models/common/release.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {exchangeProjection} from '../../models/common/exchanges.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {wire,str} from '../../wireVMTools/common/wires.mjs'
import {withInitialQuestion} from '../../tools/simulation/connections86/context.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.host.partialResults=true
const active=await policy(runtime,'frozen')
after(()=>runtime.lib.close())
const reading=[['Ferry','Jetty','green'].map((v,i)=>wire('n'+i,'syntax.nominal',str('head',v)))]
const state=()=>start(initial([['Pier','blue']]))
const node={type:'tool.draw-node',args:{name:'literal.Ferry'}}
const edit={type:'tool.draw-set',args:{target:'obj1',property:'p.colour',value:'literal.green'}}
const fail={type:'tool.draw-arrow',args:{from:'obj1',to:'obj1'}}
const again={type:fail.type,args:{to:'obj1',from:'obj1'}}
const predict=(s,steps)=>request(active,s,reading).predict({begin:()=>()=>steps.shift()??null})

test('immediate identical refusal interrupts the live decoder and keeps successful edits',async()=>{
  const steps=[node,fail,again,edit]
  const r=await predict(state(),steps)
  assert.deepEqual(steps,[edit])
  assert.equal(r.decisions,3)
  assert.equal(r.repeatedRejection,3)
  assert.deepEqual(r.calls,[node,fail,again])
  assert.deepEqual(r.receipts.map(q=>q.status),['changed','failed','skipped'])
  assert.match(r.interrupted,/Stopped at request 3/)
  // The visitor reads the refusal once; the repeated call is in the receipts.
  assert.doesNotMatch(r.response,/Stopped at request 3/)
  // A sentence, without the name of the call and its number.
  assert.match(r.response,/I could not do that\. /)
  assert.doesNotMatch(r.response,/Could not arrow/)
  assert.equal(r.partial,true)
  assert.equal(r.session.scene.objects[1].label,'Ferry')
  assert.equal(r.session.scene.objects[0].colour,'blue')
})

test('two rejections and no success report the interrupted position without changing state',async()=>{
  const s=state()
  const r=await predict(s,[fail,again])
  assert.equal(r.session,s)
  assert.equal(r.decisions,2)
  assert.equal(r.repeatedRejection,2)
  assert.match(r.interrupted,/Stopped at request 2/)
  // The visitor reads the refusal once; the call that repeated it adds nothing to it.
  assert.match(r.response,/^I could not do that\. /)
  assert.equal(r.response.split('\n').length,1)
  assert.doesNotMatch(r.response,/Stopped at request 2/)
})

test('a call that gave back nothing but itself is not made again and again',async()=>{
  const {id,prompt,syntax}=policyConfig.questions.readings.find(v=>v.id===policyConfig.bank[0].id)
  const open=withInitialQuestion(active,state(),{axis:id,prompt,syntax})
  const close={type:'tool.profile-close',args:{question:'profile.question.0.0',status:'status.answered'}}
  const steps=[node,close,structuredClone(close),edit]
  // A question that an earlier message closed: closing it again is accepted and gives nothing back.
  const {session}=await predict(open,[close])
  const r=await predict(session,steps)
  assert.deepEqual(steps,[edit])
  assert.deepEqual(r.calls,[node,close])
  assert.equal(r.repeatedCall,3)
  assert.equal(r.interrupted,undefined)
  assert.equal(r.session.scene.objects[1].label,'Ferry')
})

test('the policy is shown the question that is open and none that was answered',async()=>{
  const shown={...active}
  exchangeProjection(shown,'input4')
  shown.host={...shown.host,inputView:{world:'rest',requests:false,replies:false}}
  const {id,prompt,syntax}=policyConfig.questions.readings.find(v=>v.id===policyConfig.bank[0].id)
  const open=withInitialQuestion(active,state(),{axis:id,prompt,syntax})
  const close={type:'tool.profile-close',args:{question:'profile.question.0.0',status:'status.answered'}}
  const score={type:'tool.profile-infer',args:{axis:'axis.'+policyConfig.bank[0].id,score:'score.4'}}
  const ask={type:'tool.profile-ask',args:{action:'action.continue'}}
  const seen=session=>request(shown,session,reading).enc.handles.filter(h=>/^profile\.(question|answer|observation)\./.test(h)).map(h=>h.split('.')[1])
  assert.deepEqual(seen(open).filter(k=>k!=='question'),[])
  const {session}=await predict(open,[close,score,ask])
  const world=[...session.interview].map(w=>w.type)
  assert.equal(world.filter(k=>k==='profile.question').length,2)
  assert.deepEqual(seen(session).filter(k=>k==='answer'),[])
  assert.equal(seen(session).filter(k=>k==='observation').length,1)
  const ids=request(shown,session,reading).enc.handles.filter(h=>/^profile\.question\.\d+\.\d+$/.test(h))
  assert.equal(ids.length,1)
  assert.notEqual(ids[0],'profile.question.0.0')
})

test('a call that changes something may be made twice',async()=>{
  const grow={type:'tool.draw-scale',args:{target:'obj1',step:'p.grow'}}
  const r=await predict(state(),[grow,structuredClone(grow)])
  assert.equal(r.calls.length,2)
  assert.equal(r.repeatedCall,undefined)
})

test('undo with nothing to go back to is said in words for a visitor',()=>{
  const row=(position,status,issue)=>({position,type:'tool.draw-undo',status,issue})
  assert.deepEqual(failedLines([row(1,'failed','Empty history'),row(2,'skipped','Stopped at request 2. It repeats the rejected request 1.')]),['There is nothing to undo.'])
  assert.deepEqual(failedLines([{...row(1,'failed','Empty history'),type:'tool.draw-redo'}]),['There is nothing to redo.'])
  assert.deepEqual(failedLines([{...row(1,'failed','Not enough nodes'),type:'tool.draw-all'},row(2,'skipped','Stopped at request 2. It repeats the rejected request 1.')]),['The drawing has fewer than two nodes, so there is nothing to arrange or connect.'])
})

test('different arguments, a real STOP, or an intervening success do not trigger interruption',async()=>{
  const other={type:fail.type,args:{from:'obj1',to:'obj99'}}
  for(const steps of [[fail,other,edit],[fail,edit,again],[fail]]){
    const n=steps.length
    const r=await predict(state(),steps)
    assert.equal(r.decisions,n+1)
    assert.equal(r.interrupted,undefined)
    assert.equal(r.repeatedRejection,undefined)
  }
})

test('a precomputed program keeps its independent suffix',async()=>{
  const text='@t1 tool.draw-arrow from=$obj1 to=$obj1 @t2 tool.draw-arrow to=$obj1 from=$obj1 @t3 tool.draw-node name=$literal.Ferry'
  const r=await request(active,state(),reading).predict({generate:async()=>text})
  assert.equal(r.decisions,1)
  assert.equal(r.interrupted,undefined)
  assert.equal(r.session.scene.objects[1].label,'Ferry')
  assert.deepEqual(r.receipts.map(q=>q.status),['failed','failed','changed'])
})
