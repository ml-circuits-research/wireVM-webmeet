// The word library of soplang-nlu as the virtual machine holds it (wireVMTools/common/words, copied by tools/words.mjs).
import test from 'node:test'
import assert from 'node:assert/strict'
import {classesOf,numberOf,isFormOf,formAmong,auxiliaryOf} from '../../wireVMTools/common/words/index.mjs'

test('the copy answers as the library does',()=>{
  assert.deepEqual(classesOf('every'),['quantifier'])
  assert.deepEqual(numberOf('three'),{value:3,kind:'cardinal'})
  assert.ok(isFormOf('circles','circle')&&isFormOf('went','go'))
  assert.equal(formAmong('stays',['keep','stay']),'stay')
  assert.deepEqual(auxiliaryOf('were'),{verb:'be',modal:false})
})
