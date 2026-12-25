// Messages between linked wires, and the marks of an archive whose calls send nothing back (models/common/propagation.mjs).
import test from 'node:test'
import assert from 'node:assert/strict'
import {messages,marks} from '../../models/common/propagation.mjs'

const W=4
const roles=new Map([['query',1],['by',2]])
const weight=k=>Float32Array.from({length:W},(_,l)=>(k+1)*(l+1)/10)
const wire=(x,edges=[])=>({x:Float32Array.from(x),edges})
// Three wires of the request, then a call that points at the second and a result that points at the call.
const input=()=>[wire([1,0,0,0]),wire([0,1,0,0]),wire([0,0,1,0],[[0,'query']]),wire([1,1,0,0],[[1,'query']]),wire([0,1,1,0],[[3,'by']])]

test('without a limit every link sends both ways, as before',()=>{
  const all=messages(input(),roles,weight,2)
  assert.deepEqual([...all.keys()].sort(),[0,1,2,3,4])
})

test('a call and a result send nothing back to the wires before them',()=>{
  const cut=messages(input(),roles,weight,2,3),all=messages(input(),roles,weight,2)
  // The second wire is pointed at by the call only: it gets no message now.
  assert.equal(cut.has(1),false)
  // The first wire is pointed at by a wire of the request: its message stays as it was.
  assert.deepEqual([...cut.get(0)],[...all.get(0)])
  // The call still reads what it points at; it no longer hears the result that points at it.
  assert.ok(cut.has(3)&&cut.has(4))
  assert.notDeepEqual([...cut.get(3)],[...all.get(3)])
})

test('the wires before the calls are the same with and without the calls',()=>{
  const prefix=messages(input().slice(0,3),roles,weight,2),cut=messages(input(),roles,weight,2,3)
  for(const i of [0,1,2])assert.deepEqual(cut.get(i)&&[...cut.get(i)],prefix.get(i)&&[...prefix.get(i)])
})

test('what a call or a result points at is marked, through the inverse map of the role',()=>{
  const wires=input(),delta=messages(wires,roles,weight,2,3),mark=marks(wires,roles,weight,delta,3)
  assert.deepEqual([...mark.keys()].sort(),[1,3])
  const call=wires[3].x.map((v,l)=>Math.fround(v+delta.get(3)[l]))
  assert.deepEqual([...mark.get(1)],[...call.map((v,l)=>Math.fround(v*weight(2*1+1)[l]))])
})
