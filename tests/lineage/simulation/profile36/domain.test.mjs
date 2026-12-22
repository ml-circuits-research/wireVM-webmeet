import assert from 'node:assert/strict'
import {test} from 'node:test'
import {supported} from '../../../../tools/simulation/profile36/domain.mjs'

const one=[false,true,false]
const two=[false,false,true]
const zero=[true,false,false]
const menu={
  slots:[[],['a'],['a','b'],['x'],['a','b']],
  domain:[[],[one],[one,two],[zero],[one,one]]
}
const encoded=(...types)=>({types:[...types,0],handles:[...types.map((_,i)=>i),null]})

test('every required argument must have some candidate, including constants',()=>{
  assert.deepEqual(supported(menu,encoded()),[0])
  assert.deepEqual(supported(menu,encoded(1)),[0,1,4])
  assert.deepEqual(supported(menu,encoded(2,1)),[0,1,2,4])
  assert.deepEqual(supported(menu,encoded(0,2,1,2)),[0,1,2,3,4])
})
test('the choice marker cannot supply an argument',()=>{
  assert.deepEqual(supported(menu,encoded(2)),[0])
  assert.throws(()=>supported(menu,{types:[1],handles:['a']}))
  assert.throws(()=>supported(menu,{types:[1],handles:[1,null]}))
})
