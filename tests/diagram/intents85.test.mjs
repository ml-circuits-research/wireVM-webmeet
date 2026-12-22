// Decoder tests use fabricated scores only. The menu and argument domains
// are the same declarations used by the actual full-schedule fit.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {intentDecoder} from '../../models/common/intents.mjs'
const base=new URL('../lineage/simulation/',import.meta.url)
const read=path=>JSON.parse(readFileSync(new URL(path,base)))
const table=read('intents85/menu.json')
const {operations}=read('product38/menu.json')
const baseCount=operations.length
const count=table.forms.length-baseCount
const config={ops:operations.map((r,i)=>i?r.op:null),slots:operations.map(r=>r.slots.map(s=>s.key)),
  domain:operations.map(()=>[Array(100).fill(true)])}
const width=2
const tensors={
  'intent.goal.weight':{shape:[table.intents.length,width]},
  'intent.extra.weight':{shape:[count,width]},
  'intent.hint.weight':{shape:[count,width]}
}
function decision(selected){
  const target=table.forms[selected]
  const scores=table.forms.map((f,i)=>f.intent!==target.intent?200:i===selected?10:0)
  const math={width,row:(_,i)=>[i+1,1],mat:key=>key==='intent.goal'?
    table.intents.map((_,i)=>i===target.intent?10:0):scores.slice(baseCount)}
  const decode=intentDecoder(table,config,tensors,math)
  return decode(null,scores.slice(0,baseCount))
}
test('every compatible form maps to exactly one typed signature or STOP',()=>{
  for(const [id,f] of table.forms.entries()){
    const choice=decision(id)
    assert.equal(choice.operation,f.operation)
    assert.equal(choice.record.type,table.intents[f.intent])
    assert.equal(choice.record.form,f.form)
    assert.equal(choice.diagnostics().index,id)
    const role=Float32Array.of(0,0)
    const result=choice.specialize(role)
    assert.deepEqual([...role],[0,0])
    assert.equal(result[1],Number(id>=baseCount))
    if(f.onlyType!=null){
      assert.equal(choice.permitted(f.onlyType),true)
      assert.equal(choice.permitted(f.onlyType+1),false)
      assert.equal(decision(f.operation).permitted(f.onlyType),false)
    }
  }
})
test('a source lookup is still one lookup, never an arrow',()=>{
  const i=table.forms.findIndex(f=>f.form==='resolve-start')
  assert.equal(decision(i).record.type,'connect')
  assert.equal(config.ops[decision(i).operation],'tool.draw-find')
  assert.equal(config.ops[decision(0).operation],null)
})
test('a missing or inconsistent intent table stops loading',()=>{
  assert.equal(intentDecoder(undefined,config,{},{width}),null)
  assert.throws(()=>intentDecoder(undefined,config,tensors,{width}))
  const invalid=structuredClone(table)
  invalid.forms[2].operation=0
  assert.throws(()=>intentDecoder(invalid,config,tensors,{width}))
})
