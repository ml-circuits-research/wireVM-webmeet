import test from 'node:test'
import assert from 'node:assert/strict'
import {inputRoles,orderedPositions,argumentProjection} from '../../../../models/common/binding.mjs'

const channel=2**34
const config={slots:[[],['a','b']],dim:1024}
const values=[[[8,66]],[[7,9]],[[7,42]],[[6,42]],[],[[6,9]]]
const graph=[{}, {}, {}, {edges:[[1,19]]}, {edges:[[3,27],[5,21]]}, {edges:[]}]
const query=inputRoles(values,graph,3,6)
const order=orderedPositions(values,graph,1,3,6)

function setup(flag,coords,weights){
  const meta={argumentOrder:flag,binding:coords,tensors:{'binding.weight':{shape:[weights.length],offset:0}}}
  const files=new Map([['manifest.json',meta],['weights',new Float32Array(weights).buffer]])
  return argumentProjection(files,config)
}

test('Position rows align with numeric occurrences and references in both directions',()=>{
  assert.deepEqual(query,[[6,42],[6,9],[-27,42],[-21,9]])
  assert.deepEqual(order,{positions:[[0,0],[2,0],[0,-1],[2,1]],length:3,spans:[[7,[0,2]]]})
})

test('The trained weights alone set the direction of the relative order feature',()=>{
  const score=setup('order',[[1,0,3*channel,7],[1,1,3*channel,7]],[2,-3])(query,order)
  assert.equal(score(1,0,values[2],2,[],[]),-2)
  assert.equal(score(1,1,values[2],2,[2],[]),3)
  assert.equal(score(1,1,values[1],1,[2],[]),-3)
  const reverse=setup('order',[[1,0,3*channel,7]],[-2])(query,order)
  assert.equal(reverse(1,0,values[2],2,[],[]),2)
})

test('An opt-in learned link can reward or penalize address reuse and never masks a choice',()=>{
  const coefficients=[[1,1,0,1],[1,1,0,2]]
  const score=setup('linked',coefficients,[1,-2])(query,order)
  assert.equal(score(1,1,values[2],2,[2],[1]),1)
  assert.equal(score(1,1,values[1],1,[2],[1]),-2)
  assert.equal(score(1,1,values[2],2,[2],[2]),-1)
  const independent=setup('order',coefficients,[1,-2])(query,order)
  assert.equal(independent(1,1,values[2],2,[2],[2]),0)
  assert.throws(()=>setup('unknown',coefficients,[1,-2]),/Invalid argument order/)
})
