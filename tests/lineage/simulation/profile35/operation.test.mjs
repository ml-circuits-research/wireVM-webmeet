import assert from 'node:assert/strict'
import {test} from 'node:test'
import {presentClasses,worldOperations} from '../../../../models/common/world-operations.mjs'

const tensor={tensors:{'worldOps.weight':{shape:[3,4]}},worldOperationInput:'class-presence-v1'}
const table=[[1,2,3,4],[-2,4,1,3],[0,-1,5,-1]]
const row=(key,i)=>{
  assert.equal(key,'worldOps')
  return Float32Array.from(table[i])
}
test('presence ignores the menu, the reading, appended execution and repeated IDs',()=>{
  const project=worldOperations(tensor,2,3,4,row)
  const codes=[1,1,2,0,2,1]
  const before=codes.slice()
  assert.deepEqual(presentClasses(codes,2,3,3),[0,2])
  const all=Float32Array.from([1,1,8,3])
  assert.deepEqual(project(codes,3),all)
  assert.deepEqual(codes,before)
  assert.deepEqual(project([0,0,0,2,1,1,1],2),all)
  assert.deepEqual(project(codes.concat([1,0,1]),3),all)
  assert.deepEqual(project(codes,0),new Float32Array(4))
  assert.deepEqual(project(codes,4),Float32Array.from([-1,5,9,6]))
})
test('metadata must explicitly opt in with a matching class and output count',()=>{
  assert.throws(()=>worldOperations({tensors:tensor.tensors},2,3,4,row))
  assert.throws(()=>worldOperations({...tensor,tensors:{}},2,3,4,row))
  assert.throws(()=>worldOperations(tensor,2,4,4,row))
  assert.throws(()=>worldOperations(tensor,2,3,5,row))
  assert.throws(()=>worldOperations(tensor,2,3,4,()=>[0,1,2,NaN]))
  assert.throws(()=>presentClasses([2,1],0,1,2))
  assert.throws(()=>presentClasses([1],0,2,2))
})
