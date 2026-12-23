import test from 'node:test'
import assert from 'node:assert/strict'
import {explain} from './mechanisms.mjs'

const row={id:'fixture',i:0,offset:3,group:'existingMulti',goals:[['X','Y'],['Y','Z']],n:2,final:{arrowHits:1}}
const old={B:{edges:[{hit:false,reversed:true},{hit:true}]}}
const command=[{id:'y',label:'Y'},{id:'x',label:'X'}]
const event={part:0,position:3,command,accepted:{ends:command},rolledBack:false,
  proposed:{inclusive:['x','y'],bindings:[{evidence:[{kind:'passiveProxy'}]}]},
  grade:{proposal:{inclusive:'goal'},final:'reverse',effectOrder:'kept'}}

test('A per-call gain is classified separately from the recorded board',()=>{
  const x=explain(row,event,'proposal',old)
  assert.equal(x.state,'gained')
  assert.equal(x.change.index,0)
  assert.equal(x.change.board,'reverse')
  const already=explain(row,event,'proposal',{B:{edges:[{hit:true}]}})
  assert.equal(already.state,'gained')
  assert.equal(already.change.board,'hit')
})

test('Replacements, rejections and rollbacks give no evidence of incremental direction gain',()=>{
  for(const changed of [{rolledBack:true},{accepted:null},{grade:{...event.grade,effectOrder:'replaced'}}]){
    const x=explain(row,{...event,...changed},'proposal',old)
    assert.equal(x.state,'incomparable')
    assert.equal(x.change,undefined)
  }
})

test('A loss uses the correct original edge index',()=>{
  const changed={...event,accepted:{ends:[...command].reverse()},
    grade:{final:'goal',proposal:{inclusive:'reverse'},effectOrder:'swapped'},
    proposed:{...event.proposed,inclusive:['y','x']}}
  const result=explain(row,changed,'proposal',old)
  assert.equal(result.state,'lost')
  assert.equal(result.change.index,0)
})
