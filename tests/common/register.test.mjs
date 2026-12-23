// The register of the conversation: what the virtual machine records after a message and what it resolves from it.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mentioned,bound} from '../../wireVMTools/common/register.mjs'
const nodes=[{id:'obj1',label:'Billing'},{id:'obj2',label:'Audit'},{id:'obj3',label:'Day shift'},{id:'obj4',label:'Archive'}]
const book={group:{both:2,them:0,'all three':3},rest:['the other one','the rest'],order:{'the first':1,'the second':2,'the last one':-1}}
test('a message leaves the nodes it named, in the order of the text, then the nodes its calls touched',()=>{
  assert.deepEqual(mentioned(nodes,'Check audit, then the Day shift.'.split(' '),['obj4','obj2']),['obj2','obj3','obj4'])
  assert.deepEqual(mentioned(nodes,['hello'],[]),[])
})
test('group, rest and order are resolved from the register, and nothing is guessed',()=>{
  const two={mentions:['obj1','obj2'],focus:'obj2'},three={mentions:['obj1','obj2','obj3'],focus:''}
  assert.deepEqual(bound(book,two,'Both').objects,['obj1','obj2'])
  assert.deepEqual(bound(book,three,'all three').objects,['obj1','obj2','obj3'])
  assert.equal(bound(book,three,'both'),undefined)
  assert.equal(bound(book,{mentions:['obj1'],focus:'obj1'},'them'),undefined)
  assert.deepEqual(bound(book,two,'the other one',['obj1']).objects,['obj2'])
  assert.deepEqual(bound(book,two,'the other one').objects,['obj1'])
  assert.equal(bound(book,three,'the other one'),undefined)
  assert.deepEqual(bound(book,three,'the first').objects,['obj1'])
  assert.deepEqual(bound(book,three,'the last one').objects,['obj3'])
  assert.deepEqual(bound(book,three,'the second').objects,['obj2'])
  assert.equal(bound(book,{mentions:[],focus:''},'the first'),undefined)
  assert.equal(bound(book,three,'Billing'),undefined)
})
