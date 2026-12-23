import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../common/fixture.mjs'
import {findTarget,lookupObjects} from '../../wireVMTools/diagram/lookup.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'

const host={...runtime.host,discussionFocus:true}
const make=()=>initial([['Mill','green'],['Gate','red'],['Yard','grey'],['Dock','blue'],['West','blue']])
const both='fourth from the end to one before the last'

test('mixed or contradictory reverse ranks cannot determine a single target',()=>{
  const scene=make(),before=structuredClone(scene)
  for(const query of [both,'Arrow from '+both,'from '+both,'middle from the end','fourth penultimate']){
    const strict=findTarget(host,scene,query,'obj2')
    assert.equal(strict.status,'missing',query)
    assert.deepEqual(lookupObjects(host,scene,query,'obj2'),strict,query)
  }
  assert.deepEqual(scene,before)
})

test('compatible reverse positions remain resolvable and exact labels take priority',()=>{
  const scene=make()
  for(const [query,target] of [['fourth from the end','obj2'],['one before the last','obj4'],
      ['first from the end','obj5'],['second penultimate','obj4']]){
    const result=lookupObjects(host,scene,query)
    assert.deepEqual(result,{status:'found',objects:[target],basis:['ordinal reverse']},query)
  }
  scene.objects[0].label=both
  assert.deepEqual(lookupObjects(host,scene,both),{status:'found',objects:['obj1'],basis:['label']})
})
