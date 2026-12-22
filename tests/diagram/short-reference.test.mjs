import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../common/fixture.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'
import {lookupObjects} from '../../wireVMTools/diagram/lookup.mjs'

test('a selected short reference needs a remembered target and preserves label ambiguity',()=>{
  const host={...runtime.host,discussionFocus:true}
  for(const q of ['Same one','same node']){
    const scene=initial([['Launch','red'],['Station','yellow']])
    assert.deepEqual(lookupObjects(host,scene,q,'obj2').objects,['obj2'])
    assert.notEqual(lookupObjects(host,scene,q,'').status,'found')
    const collision=initial([[q,'red'],['Station','yellow']])
    assert.equal(lookupObjects(host,collision,q,'obj2').status,'ambiguous')
  }
})
