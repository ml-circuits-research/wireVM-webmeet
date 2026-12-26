// Executor contract only. All decisions in this file are fixtures and receive no policy credit.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request,evidence} from '../../wireVMTools/common/inference.mjs'
import {control} from '../../wireVMTools/common/vm.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {get,wire,str} from '../../wireVMTools/common/wires.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.host.partialResults=true
const active=await policy(runtime,'frozen')
after(()=>runtime.lib.close())
const reading=[['Ferry','Bluebell','green','missing'].map((v,i)=>wire('n'+i,'syntax.nominal',str('head',v)))]
const node=name=>({type:'tool.draw-node',args:{name:'literal.'+name}})
const arrow=(from,to)=>({type:'tool.draw-arrow',args:{from,to}})
const green=target=>({type:'tool.draw-set',args:{target,property:'p.colour',value:'literal.green'}})
const scene=()=>start(initial([['Pier','blue']]))
async function run(state,steps){
  const selected=[],history=[]
  const model={begin:()=>enc=>{
    history.push([...enc.handles])
    const choice=steps[selected.length]
    if(choice instanceof Error)throw choice
    if(choice)selected.push(choice)
    return choice??null
  }}
  const tx=request(active,state,reading)
  const result=await tx.predict(model)
  assert.deepEqual(result.calls,selected)
  return {...result,history}
}

test('a failed arrow preserves a new node and the next independent edit, one undo for the turn',async()=>{
  const before=scene()
  const r=await run(before,[node('Ferry'),arrow('obj2','obj90'),green('obj1')])
  assert.equal(r.error,undefined)
  assert.equal(r.decisions,4)
  assert.equal(r.partial,true)
  assert.deepEqual(r.receipts.map(q=>q.status),['changed','failed','changed'])
  assert.equal(r.session.index,before.index+2)
  assert.deepEqual(r.session.scene.objects.map(o=>o.label),['Pier','Ferry'])
  assert.equal(r.session.scene.objects[0].colour,'green')
  assert.equal(before.scene.objects[0].colour,'blue')
  assert.equal(r.session.back.length,1)
  // Undo restores the board. The serial and revision counters never go backwards.
  assert.deepEqual(control(r.session,'undo').scene,
    {...before.scene,serial:r.session.scene.serial,revision:r.session.scene.revision+1})
  assert.match(r.response,/Ferry/)
  // The receipt names the call; the visitor reads a sentence without it.
  assert.ok(r.receipts.some(q=>q.type==='tool.draw-arrow'&&q.issue))
  assert.doesNotMatch(r.response,/Could not arrow/)
  assert.match(r.response,/obj90/)
  assert.match(r.response,/Pier/)
  assert(evidence(r).some(x=>x.includes('Rejected')&&x.includes('arrow')))
  assert(!r.history[1].includes('t2'))
  assert(r.history[2].includes('t2'))
  assert(r.history[3].includes('t3'))
  const failure=r.observations.find(w=>w.type==='host.rejection')
  assert.equal(get(failure,'operation'),'tool.draw-arrow')
  assert(!r.observations.some(w=>w.type==='tool.draw-arrow'))
  assert.equal(r.observations.filter(w=>w.type==='draw.result').length,2)
  assert.equal(r.session.scene.revision,before.scene.revision+2)
})

test('validation after a proposal leaves no provisional handle and skips only explicit dependencies',async()=>{
  const r=await run(scene(),[arrow('obj1','obj1'),green('t1'),node('Ferry'),arrow('obj1','obj2')])
  assert.equal(r.error,undefined)
  assert.deepEqual(r.receipts.map(q=>q.status),['failed','skipped','changed','changed'])
  assert.equal(r.session.scene.objects[2].start,'obj1')
  assert.equal(r.session.scene.objects[2].end,'obj2')
  assert.equal(r.session.scene.objects[0].colour,'blue')
  assert.deepEqual(r.observations.filter(w=>w.type==='host.rejection').map(w=>w.id),['t1','t2'])
  assert(r.response.includes('Two different nodes required'))
})

test('a failed lookup supplies no editable handle and cannot block unrelated calls',async()=>{
  const lookup={type:'tool.draw-find',args:{query:'literal.missing'}}
  const r=await run(scene(),[lookup,green('d1'),node('Ferry')])
  assert.equal(r.error,undefined)
  assert.deepEqual(r.receipts.map(q=>q.status),['missing','skipped','changed'])
  assert.equal(r.session.scene.objects[0].colour,'blue')
  assert.equal(r.session.scene.objects[1].label,'Ferry')
})

test('the policy can write a profile score, fail a drawing and still draw a node',async()=>{
  const score={type:'tool.profile-infer',args:{axis:'axis.lead',score:'score.4'}}
  const r=await run(scene(),[score,arrow('obj1','obj1'),score,node('Ferry')])
  assert.equal(r.error,undefined)
  assert.deepEqual(r.receipts.map(q=>q.status),['done','failed','failed','changed'])
  assert.equal(r.session.interviewView.observations.length,1)
  assert.equal(r.session.scene.objects[1].label,'Ferry')
})

test('no completed call leaves the session untouched',async()=>{
  const before=scene()
  const r=await run(before,[arrow('obj1','obj1')])
  assert.equal(r.session,before)
  assert(r.error.includes('Two different nodes required'))
  assert.equal(r.decisions,2)
})

test('a decoder without a valid argument reports the interruption and keeps the prefix without a fake STOP',async()=>{
  const fail=Object.assign(Error('Missing argument for to'),{attempt:{type:'tool.draw-arrow',args:{from:'obj2'},slot:'to'}})
  const r=await run(scene(),[node('Ferry'),fail])
  assert.equal(r.error,undefined)
  assert.equal(r.interrupted,fail.message)
  assert.equal(r.calls.length,1)
  assert.equal(r.decisions,2)
  assert.equal(r.receipts.at(-1).status,'incomplete')
  assert.match(r.response,/Missing argument for to/)
  assert.equal(r.session.scene.objects.length,2)
})
