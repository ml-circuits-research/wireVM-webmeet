import test from 'node:test'
import assert from 'node:assert/strict'
import {swapped} from './swap.mjs'

const input={
  split:'train',history:[],isFinal:true,kind:'whole',goals:1,
  scene:{objects:[{id:'s',kind:'node'},{id:'d',kind:'node'}]},
  calls:[
    {type:'tool.draw-find',args:{query:'literal.end'}},
    {type:'tool.draw-find',args:{query:'literal.start'}},
    {type:'tool.draw-arrow',args:{from:'s',to:'d'}}
  ],
  targets:[[10,26,13,-1],[13,26,11,-1],[16,9,14,15],[23,0,-1,-1]]
}

test('change the two query addresses while retaining fixed directed board IDs',()=>{
  const original=structuredClone(input)
  const changed=swapped(input)
  assert.deepEqual(input,original)
  assert.deepEqual(changed.calls,[input.calls[1],input.calls[0],input.calls[2]])
  assert.deepEqual(changed.targets,[[10,26,11,-1],[13,26,13,-1],[16,9,14,15],[23,0,-1,-1]])
})

test('reject unmatched programs and all cases outside the chosen training scope',()=>{
  for(const patch of [{split:'development'},{goals:2},{history:[{}]},{isFinal:false},
    {calls:input.calls.slice(1)},{calls:[input.calls[0],input.calls[0],input.calls[2]]},
    {scene:{objects:[{id:'s',kind:'node'}]}}]){
    assert.throws(()=>swapped({...input,...patch}))
  }
  const self=structuredClone(input)
  self.calls[2].args.to='s'
  assert.throws(()=>swapped(self))
})
