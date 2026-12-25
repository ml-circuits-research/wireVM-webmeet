// The loop of the virtual machine over a set of objects (wireVMTools/common/sets.mjs).
import test from 'node:test'
import assert from 'node:assert/strict'
import {over} from '../../wireVMTools/common/sets.mjs'

test('every member is edited, in the order of the set',()=>{
  const seen=[]
  const result=over(['a','b','c'],k=>seen.push(k))
  assert.deepEqual(seen,['a','b','c'])
  assert.deepEqual(result,{done:['a','b','c'],kept:[],said:[]})
})

test('a member that a rule keeps is left and what the rule says is reported once',()=>{
  const result=over(['a','b','c','d'],k=>{if(k==='b'||k==='d')throw Error('It stays.')})
  assert.deepEqual(result,{done:['a','c'],kept:['b','d'],said:['It stays.']})
})

test('where every member is kept the call fails with what the first rule said',()=>{
  assert.throws(()=>over(['a','b'],k=>{throw Error('Not '+k)}),/Not a/)
})

test('every member reads the wording as the set found it, and all the records are kept in order',()=>{
  const log=[{rule:'lookup'}]
  const before=[]
  over(['a','b','c'],k=>{
    before.push(log.length)
    log.push({rule:'property',target:k,consumed:[3]})
  },log)
  // No member sees what an earlier member took from the message.
  assert.deepEqual(before,[1,1,1])
  assert.deepEqual(log.map(r=>r.target??r.rule),['lookup','a','b','c'])
})

test('the record of a kept member stays in the log',()=>{
  const log=[]
  over(['a','b'],k=>{
    log.push({target:k})
    if(k==='a')throw Error('kept')
  },log)
  assert.deepEqual(log,[{target:'a'},{target:'b'}])
})
