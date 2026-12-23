import test from 'node:test'
import assert from 'node:assert/strict'
import {hasher,seed} from '../../../models/common/encoder.mjs'
import {handle,perception} from '../../../wireVMTools/common/wires.mjs'
import {align} from './align.mjs'
import {literalSpans,tokenCoordinates} from './literals.mjs'

function sentence(order){
  const sentence=order.map((p,i)=>({id:'s'+i,type:'syntax.nominal',slots:[['head','str',p.value]]}))
  sentence.sourceOrder=order.map((p,i)=>({first:i,last:i,wires:['s'+i],...p}))
  return sentence
}

test('field bits include both sentence termini, including a single-entry sentence',()=>{
  const a=sentence([{value:'Bay',literal:true},{value:'+',symbol:true,boundary:true}])
  const b=sentence([{value:'Término'}])
  assert.deepEqual(tokenCoordinates([a,b]),{
    length:3,flags:[12,19,24],tokens:['Bay','+','Término'].map(s=>seed('v'+s))
  })
  assert.deepEqual(tokenCoordinates([a,{}]),{length:0,tokens:[],flags:[]})
})

test('the training bridge agrees with browser coordinates on every actual perception literal',()=>{
  const a=sentence([{value:'Čaj'},{value:'Red Bay',literal:true},{value:'+' ,symbol:true},
    {value:'Čaj'},{value:'Red'},{value:'Bay'}])
  const host={copyGroup:{type:'syntax.nominal',parts:'part',head:'head'},
    book:{issue:{}},sourceOrder:true,valueProjection:'nominal-v1'}
  const literals=perception(host,[a],0).map((w,j)=>[j+53,w]).filter(([,w])=>w.type==='vm.value')
  const live=literalSpans([a],new Set(literals.map(([,w])=>w.id)))
  const pair=hasher(16384)
  const keys=literals.map(([address,w])=>[address,...pair('value',w.slots[0][2]).slice(1)])
  const {data,counts}=align(16384,{order:a.sourceOrder,keys})
  assert.deepEqual(data,{...tokenCoordinates([a]),spans:literals.map(([j,w])=>[j,live.spans.get(w.id)])})
  assert.deepEqual(live.spans.get('literal.'+handle('Red Bay')),[[1,2],[4,6]])
  assert.ok(Object.values(counts).every(v=>v===0))
})

test('an ambiguous or inconsistent packed signature yields no coordinate',()=>{
  const order=[{value:'Q'},{value:'x'}], pair=hasher(16384)
  const q=pair('value','Q').slice(1), x=pair('value','x').slice(1)
  const keys=[[6,...q],[7,...q],[8,x[0],0],[9,...pair('value','missing').slice(1)]]
  const {data,counts}=align(16384,{order,keys})
  assert.deepEqual(data.spans,[])
  assert.deepEqual(counts,{duplicateKey:2,bucketMismatch:1,noCoordinate:1,ambiguous:0})
})
