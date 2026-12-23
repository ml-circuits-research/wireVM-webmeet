import test from 'node:test'
import assert from 'node:assert/strict'
import {encodeCircuit} from '../../../models/common/encoder.mjs'
import {handle} from '../../../wireVMTools/common/wires.mjs'
import {coordinates,observed,keyProjection} from './runtime.mjs'
import {geometry} from './geometry.mjs'

const literal=s=>'literal.'+handle(s)
const config={public:[{id:'always',type:'control'}],classes:['vm.value','draw.node'],bins:1024}
const constants=config.public.length
const input=s=>({id:literal(s),type:'vm.value',slots:[['text','str',s]]})
const node=(id,name)=>({id,type:'draw.node',slots:[['label','str',name]]})
const tokens=(...items)=>({sourceOrder:items.map(value=>typeof value==='string'?{value}:value)})
const rows=rep=>Array.from({length:rep.handles.length},()=>({edges:[]}))
const trial=()=>encodeCircuit(config,[node('n','A')],['A','Red Moss','Moss','absent'].map(input))

test('Every legal literal span from this part keeps its encoded address',()=>{
  const rep=trial()
  const order=coordinates([tokens('A','Red','Moss'),tokens('A')],rep,constants)
  assert.deepEqual(order.spans,[[2,[[0,1],[3,4]]],[3,[[1,3]]],[4,[[2,3]]]])
  assert.equal(order.length,4)
  assert.deepEqual(rep.handles.slice(2,6),['A','Red Moss','Moss','absent'].map(literal))
  rep.order133=order
  const before=observed(rows(rep),rep,constants)
  assert.deepEqual(before,geometry(order,[2]).snapshot())
  assert.deepEqual(before.map(v=>v.x[25]),[1,0,0])
  assert(before.every(({x,tokens})=>x.length===64&&tokens.length===8&&x.every(Number.isFinite)))
})

test('Quoted names keep one location and positions never bridge sentences',()=>{
  const rep=trial()
  const a=coordinates([tokens({value:'Red Moss',literal:true})],rep,constants)
  assert.deepEqual(a.spans,[[3,[[0,1]]]])
  const b=coordinates([tokens('Red'),tokens('Moss')],rep,constants)
  assert.deepEqual(b.spans,[[4,[[1,2]]]])
  const c=coordinates([tokens('Red',{value:'Moss',boundary:true})],rep,constants)
  assert.deepEqual(c.spans,b.spans)
})

test('Only the executed prefix contributes to the next call',()=>{
  const rep=trial()
  const order=rep.order133=coordinates([tokens('A','Red','Moss')],rep,constants)
  const old=observed(rows(rep),rep,constants)
  const at=rep.handles.length
  rep.add([{id:'call1',type:'tool.draw-node',slots:[['name','ref',literal('Red Moss')]]},node('new','Red Moss')])
  const events=rows(rep)
  events[at].edges=[[3,5]]
  const after=observed(events,rep,constants)
  const expected=geometry(order,[2])
  assert.deepEqual(old,expected.snapshot())
  expected.record({refs:[3],labels:[3]})
  assert.deepEqual(after,expected.snapshot())
  assert.deepEqual(after.map(v=>v.x.slice(0,48)),old.map(v=>v.x.slice(0,48)))
  assert.notDeepEqual(after,old)
  rep.add([])
  const longer=rows(rep)
  longer[at].edges=events[at].edges
  assert.deepEqual(observed(longer,rep,constants),after)
})

test('An unavailable reading contributes no locations or invented order',()=>{
  const rep=trial()
  rep.order133=coordinates([tokens('A'),{}],rep,constants)
  assert.deepEqual(observed(rows(rep),rep,constants),[])
  assert.throws(()=>keyProjection({version:'other'},{},constants,{width:192}),/position133/)
})
