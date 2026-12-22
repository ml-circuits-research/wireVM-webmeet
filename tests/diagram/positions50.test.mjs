import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../common/fixture.mjs'
import {findObjects} from '../../wireVMTools/diagram/lookup.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'

function example(){
  const scene=initial([['Zephyr','teal'],['Mint Tea','blue'],['Granite','blue']])
  for(const [i,x] of [340,-320,0].entries())Object.assign(scene.objects[i],{x,y:0})
  return scene
}
test('node aliases and positional modifiers retain coordinate ordering',()=>{
  const scene=example()
  const before=structuredClone(scene)
  for(const [query,expected] of [
    ['the very first block','obj2'],
    ['the second tile in from the right','obj3'],
    ['the card all the way to the left','obj2'],
    ['the step over on the far right','obj1'],
    ['third block counting from the right','obj2'],
    ['second blue tile starting from the left','obj3'],
    ['the second card to the left of Zephyr','obj3']
  ]){
    const result=findObjects(runtime.host,scene,query)
    assert.equal(result.status,'found',query)
    assert.deepEqual(result.objects,[expected],query)
  }
  assert.deepEqual(scene,before)
})
test('unknown qualifiers, collisions and ties still prevent a unique selection',()=>{
  const scene=example()
  assert.equal(findObjects(runtime.host,scene,'very first submerged card').status,'missing')
  assert.equal(findObjects(runtime.host,scene,'very').status,'missing')
  scene.objects[2].x=-320
  assert.equal(findObjects(runtime.host,scene,'the very first card').status,'ambiguous')
  scene.objects[2].label='Block'
  assert.equal(findObjects(runtime.host,scene,'block').status,'ambiguous')
})
