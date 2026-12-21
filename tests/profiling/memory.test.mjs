// Structural invariants, independent of any learned accuracy claim.
import test from 'node:test'
import assert from 'node:assert/strict'
import {sequence} from '../../models/wireVSS/inference.mjs'
import {encodeCircuit} from '../../models/common/encoder.mjs'

test('Adding observations never changes the memory boundary',()=>{
  const input=encodeCircuit({bins:32,public:[],classes:[]},[{id:'s',type:'state',slots:[]}],
    [{id:'a',type:'syntax',slots:[]}])
  assert.equal(input.worldCount,1)
  input.add([{id:'b',type:'effect',slots:[]}])
  assert.equal(input.worldCount,1)
  assert.equal(input.features.length,5)
})

function run(context,world){
  const positions=[]
  let evaluated=0
  const width=64
  const value=k=>Float32Array.from({length:width},(_,i)=>Math.sin((i+1)*k)/10)
  const first=world.map(value)
  const wires=[...first,value(10),value(11)]
  const tensors={width,layers:2,norm:(_,x)=>x,
    mat:(name,x)=>name.endsWith('attn')?new Float32Array([...x,...x,...x]):x.slice(),
    ff:(_,x)=>{evaluated++;return x.map(v=>v/10)},
    row:(key,step)=>{assert.equal(key,'pos');positions.push(step);return value(step+1)}}
  const next=sequence(tensors,{context})()
  let state
  for(const [i,x] of wires.entries())state=next(x,i,world.length)
  return {positions,evaluated,state,first}
}
test('Split memory has no causal or absolute world order and keeps work positions',()=>{
  const a=run('split',[5,7,13]),b=run('split',[13,5,7])
  assert.deepEqual(a.positions,[0,1])
  assert.equal(a.evaluated,4)
  assert.deepEqual(a.first[0],b.first[1])
  for(let i=0;i<a.state.length;i++)assert(Math.abs(a.state[i]-b.state[i])<1e-6)
  const c=run('relative',[5,7,13])
  assert.deepEqual(c.positions,[0,1])
  assert.equal(c.evaluated,10)
  assert.deepEqual(run('copied',[5,7,13]).positions,[0,1,2,3,4])
})
