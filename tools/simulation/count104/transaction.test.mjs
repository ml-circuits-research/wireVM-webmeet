// Structural checks using only the archived design controls. No reader or writer.
import test from 'node:test'
import assert from 'node:assert/strict'
import {encodeCircuit} from '../../../models/common/encoder.mjs'
import {atom,str,ref,wire,perception} from '../../../wireVMTools/common/wires.mjs'
import {fixtures} from '../quantity100/sources.mjs'
import {prepare} from '../quantity100/runtime.mjs'
import {registry} from './submitted.mjs'
import {digest} from '../backward31/core.mjs'
import {alignment,bind,witnessDigest} from './transaction.mjs'

const {plans}=registry()
const assets=await fixtures()
const {host,menu,catalog}=assets
const config={...menu,public:catalog}
const active={lib:{config},host:{quantity:{prepare:inputs=>prepare(host,inputs,assets)}}}

function fixture(plan,duplicate=false){
  const mentions=[...plan.context.mentions]
  if(duplicate)mentions.push(mentions.find(m=>m.role==='quantity'))
  const order=[]
  const nouns=mentions.map((m,i)=>{
    const id='n'+i
    const parts=m.parts.map((s,j)=>{
      const k=order.length
      order.push({value:s,wires:[id],first:k,last:k})
      return str(j===m.parts.length-1?'head':'dependent',s)
    })
    return wire(id,'syntax.nominal',...parts)
  })
  const head=wire('c','syntax.clause',atom('form','fragment'),...nouns.map(n=>ref('complement',n.id)))
  const ordinary=perception(host,[[head,...nouns]],0)
  const numbers=active.host.quantity.prepare(ordinary).added
  const inputWires=[...ordinary,...numbers]
  return {tx:{inputWires,enc:encodeCircuit(config,[],inputWires)},order}
}

test('typed pointer class and source remain exact across every preassigned role',()=>{
  const info={count:0,name:0,remark:0}
  for(const p of plans){
    const {tx,order}=fixture(p)
    const trace={}
    const calls=bind(active,tx,order,p,trace)
    assert(alignment(order,p.context.mentions).complete)
    assert.equal(calls.length,p.goals.length)
    assert.equal(trace.numbers.length,p.context.numbers.length)
    assert(trace.opportunity.both)
    for(const item of trace.bindings){
      const g=p.goals[item.goal]
      assert.equal(item.type,g.kind==='count'?'vm.num':'vm.value')
      assert.equal(item.pointer,tx.enc.handles[item.address])
      assert.equal(item.wire,tx.inputWires.find(w=>w.id===item.pointer))
    }
    info[p.context.kind]++
  }
  assert.deepEqual(info,{count:1200,name:1200,remark:600})
})

test('a repeated count, absent nominal link or a wrong physical address prevents admission',()=>{
  const p=plans.find(r=>r.context.kind==='count'&&r.context.numbers.length===1)
  const duplicate=fixture(p,true)
  assert.throws(()=>bind(active,duplicate.tx,duplicate.order,p,{}),/Repeated current count/)
  const {tx,order}=fixture(p)
  const bad=order.map(q=>({...q,wires:[]}))
  assert.throws(()=>bind(active,tx,bad,p,{}),/Unresolved numeral source span/)
  tx.enc.handles.splice(-2,1)
  assert.throws(()=>bind(active,tx,order,p,{}),/Current number positions/)
})

test('key order is immaterial while labels, extra fields and array order remain observable',()=>{
  const {scene}=plans.find(p=>p.context.kind==='remark')
  const clone=structuredClone(scene)
  clone.objects=clone.objects.map(o=>Object.fromEntries(Object.entries(o).reverse()))
  assert.equal(witnessDigest(clone,scene),digest(scene))
  clone.objects[0].label=clone.objects[1].label
  assert.notEqual(witnessDigest(clone,scene),digest(scene))
  clone.objects[0].extra=true
  assert.throws(()=>witnessDigest(clone,scene),/Unexpected state fields/)
  const swapped=structuredClone(scene)
  ;[swapped.objects[0],swapped.objects[1]]=[swapped.objects[1],swapped.objects[0]]
  assert.notEqual(witnessDigest(swapped,scene),digest(scene))
})
