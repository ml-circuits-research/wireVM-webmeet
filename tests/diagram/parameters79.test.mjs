// Executor tests use explicit operations. Only free decoding on the
// development boards is counted as an end-to-end policy decision.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {initial,start,dimensions,round} from '../../wireVMTools/diagram/scene.mjs'
import {wire,str} from '../../wireVMTools/common/wires.mjs'
import {literal} from '../../tools/simulation/backward31/core.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.host.partialResults=true
const active=await policy(runtime,'frozen')
after(()=>runtime.lib.close())
function scope(...segments){
  const rows=[],parts=[]
  for(const segment of segments){
    for(const [index,value] of segment.entries()){
      const id='a'+rows.length
      parts.push({first:rows.length,last:rows.length,value,wires:[id],boundary:!index&&!!rows.length})
      rows.push(wire(id,'syntax.nominal',str('head',value)))
    }
  }
  rows.sourceOrder=parts
  return [rows]
}
const scale=(direction='grow',target='obj1')=>({type:'tool.draw-scale',args:{target,direction:'p.'+direction}})
const named=value=>({type:'tool.draw-set',args:{target:'obj1',property:'p.size',value:literal(value)}})
const base=(size='medium')=>{
  const scene=initial([['Pier','blue'],['Cafe','orange']])
  scene.objects[0].size=size
  return start(scene)
}
async function run(state,segments,calls,rules={size:true}){
  active.host.parameterRules=rules
  const original=structuredClone(calls)
  let next=0
  const r=await request(active,state,scope(...segments)).predict({begin:()=>()=>calls[next++]??null})
  assert.deepEqual(r.calls,original)
  return r
}
test('the same bare comparative increases even a huge node, but an explicit preset is fixed',async()=>{
  const state=base('huge'),words=[['Make','Pier','larger']]
  const [w,h]=dimensions(active.host,state.scene.objects[0])
  const previous=await run(state,words,[named('larger')],{})
  assert.equal(previous.session.scene.objects[0].size,'larger')
  const now=await run(state,words,[named('larger')])
  assert.deepEqual(dimensions(active.host,now.session.scene.objects[0]).slice(0,2),[round(1.25*w),round(1.25*h)])
  assert.equal(now.receipts[0].resolution.decision,'rule')
  assert.equal(now.receipts[0].resolution.hint.value,'larger')
  assert.equal(now.receipts[0].resolution.resolved.direction,'grow')
  const fixed=await run(state,[['Pier','preset','larger']],[named('larger')])
  assert.equal(fixed.session.scene.objects[0].size,'larger')
  assert.equal(fixed.receipts[0].resolution.decision,'both')
})
test('the target binds the measure to its section, independently of call order',async()=>{
  const r=await run(base(),[['Pier','bigger'],['Cafe','smaller']],[scale('shrink','obj2'),scale()])
  assert.deepEqual(r.session.scene.objects.map(n=>n.size),['large','small'])
  assert.deepEqual(r.receipts.map(q=>q.resolution.used),[['smaller'],['bigger']])
})
test('opposing cues, a negation and a conflicting typed direction require clarification',async()=>{
  for(const s of [['Pier','bigger','smaller'],['Pier','not','bigger'],['Pier','smaller']]){
    const current=base()
    const r=await run(current,[s],[scale()])
    assert.deepEqual(r.session.scene,current.scene)
    assert.equal(r.receipts[0].resolution.decision,'ask')
    assert.equal(r.response,'What size would you like for Pier?')
  }
})
test('a question is for a contradiction: a state with a direction and a direction towards a named size are none',async()=>{
  // "Pier is too small, grow it": the node is small, the hint grows it one step.
  const stated=await run(base('small'),[['Pier','small','grow']],[scale()])
  assert.equal(stated.session.scene.objects[0].size,'medium')
  assert.equal(stated.receipts[0].resolution.decision,'hint')
  // "Shrink Pier to tiny" with a direction hint: the text says where to stop.
  const stop=await run(base('large'),[['Pier','shrink','tiny']],[scale('shrink')])
  assert.equal(stop.receipts[0].resolution.decision,'hint')
  // "Grow Pier to tiny" contradicts itself.
  const current=base('large')
  const against=await run(current,[['Pier','grow','tiny']],[scale()])
  assert.deepEqual(against.session.scene,current.scene)
  assert.equal(against.receipts[0].resolution.decision,'ask')
})
test('relative and exact dimensions obey equal-side and range checks',async()=>{
  const s=base()
  const [w,h]=dimensions(active.host,s.scene.objects[0])
  const wide=await run(s,[['Pier','20','pixels','wider']],[scale()])
  assert.deepEqual(dimensions(active.host,wide.session.scene.objects[0]).slice(0,2),[w+20,h])
  const reduced=await run(s,[['Pier','25','percent','smaller']],[scale('shrink')])
  assert.deepEqual(dimensions(active.host,reduced.session.scene.objects[0]).slice(0,2),[round(.75*w),round(.75*h)])
  const args={target:'obj1',width:literal('220'),height:literal('80')}
  const rect=await run(s,[['Pier','220','by','80']],[{type:'tool.draw-dimensions',args}])
  assert.deepEqual(dimensions(active.host,rect.session.scene.objects[0]).slice(0,2),[220,80])
  const equal=base()
  equal.scene.objects[0].shape='circle'
  const wrong=await run(equal,[['Pier','220','by','80']],[{type:'tool.draw-dimensions',args}])
  assert.deepEqual(wrong.session.scene,equal.scene)
  assert.match(wrong.response,/Equal sides/)
})
test('an unrelated action and an empty decision sequence never resize a node',async()=>{
  const s=base()
  const q=await run(s,[['Pier','larger']],[{type:'tool.draw-inspect',args:{target:'obj1'}}])
  assert.deepEqual(q.session.scene,s.scene)
  assert.equal(q.receipts[0].resolution,undefined)
  const no=await run(s,[['Pier','larger']],[])
  assert.deepEqual(no.session.scene,s.scene)
})
