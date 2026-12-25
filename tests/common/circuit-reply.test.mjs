// What a visitor reads when no part of a message did anything (models/common/circuit-policy.mjs).
import test from 'node:test'
import assert from 'node:assert/strict'
import {assembleCircuits} from '../../models/common/circuit-policy.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'

const before=start(initial([]))
const failed=(error,more={})=>({session:before,decisions:1,error,response:'',calls:[],observations:[],...more})

test('where the decoder could not complete a decision and nothing else was done, the reply is a sentence',()=>{
  const r=assembleCircuits(before,[failed('Missing argument for question',{silent:true})])
  assert.equal(r.presentation.text,'I could not work out what to do with that.')
  assert.equal(r.changed,false)
})

test('a refusal in the words of a tool is said as it is',()=>{
  const r=assembleCircuits(before,[failed('The message does not ask to clear the drawing, so nothing was removed.')])
  assert.equal(r.presentation.text,'The message does not ask to clear the drawing, so nothing was removed.')
})
