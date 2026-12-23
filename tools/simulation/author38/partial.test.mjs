import assert from 'node:assert/strict'
import test from 'node:test'
import {partialKeys} from './partial.mjs'

test('do not invent missing items or accept an ambiguous key',()=>{
  const valid={key:1,say:'Item.'}
  const raw=JSON.stringify({messages:[{key:0,say:'One'},{key:0,say:'Two'},{key:1.5,say:''},valid]})
  const gap={error:'Missing or duplicate key'}
  const data={raw,ids:['a','b','c'],output:[gap,valid,gap]}
  const result=partialKeys(data)
  assert.deepEqual(result.items.map(r=>r.say),[undefined,'Item.',undefined])
  assert.deepEqual(result.partial,{complete:1,unassigned:[1.5],missing:[2],duplicate:[0]})
  assert.throws(()=>partialKeys({...data,output:[gap,{...valid,say:'Different'},gap]}))
  assert.throws(()=>partialKeys({...data,output:[gap,gap,gap]}))
})
test('the existing decoder owns complete and invalid envelopes',()=>{
  assert.equal(partialKeys({output:[{key:0,say:'OK'}]}),null)
  assert.equal(partialKeys({raw:'incomplete'}),null)
})
