import test from 'node:test'
import assert from 'node:assert/strict'
import {addScaled} from '../../models/common/tensors.mjs'
import {argumentProjection,inputRoles,valueRoles} from '../../models/common/binding.mjs'
import {hasher} from '../../models/common/encoder.mjs'

test('Projected pointer input uses a signed argument gain, defaulting to the old sum',()=>{
  const a=Float32Array.of(1,2,3),b=Float32Array.of(8,4,6)
  assert.deepEqual([...addScaled(a.slice(),b)],[9,6,9])
  assert.deepEqual([...addScaled(a.slice(),b,0)],[1,2,3])
  assert.deepEqual([...addScaled(a.slice(),b,-.5)],[-3,0,0])
  assert.deepEqual([...b],[8,4,6])
})

test('Incoming role channels retain values only inside the current reading',()=>{
  const pair=hasher(16)
  const f=[pair('type','1'),pair('source','2'),pair('address','3'),pair('4','5'),pair('value','5')]
  const a=valueRoles(f)
  assert.deepEqual(a,[f[3].slice(0,2)])
  const values=[[[0,1]],a,[],[[2,3]]]
  const input=[{}, {edges:[]}, {edges:[[0,4],[1,5],[3,6]]},{}]
  assert.deepEqual(inputRoles(values,input,1,3),[a[0],[-5,f[3][1]]])
})

test('Numeric role projection adds shared and role-specific terms at the selected slot',()=>{
  const config={slots:[[],['a','b']],dim:1024}
  const meta={tensors:{}}
  const files=new Map([['manifest.json',meta],['weights',Float32Array.of(1,-3).buffer]])
  assert.equal(argumentProjection(files,config),undefined)
  meta.tensors['binding.weight']={shape:[2],offset:0}
  meta.binding=[[-1,-1,9,7],[1,0,9,7]]
  const score=argumentProjection(files,config)([[9,42]])
  assert.equal(score(1,0,[[7,42]]),-2)
  assert.equal(score(1,1,[[7,42]]),1)
  assert.equal(score(1,1,[[8,42]]),0)
  meta.binding[1]=meta.binding[0]
  assert.throws(()=>argumentProjection(files,config),/Repeated binding/)
})
