import assert from 'node:assert/strict'
import test from 'node:test'
import {inputValues,hasher} from '../../models/common/encoder.mjs'

test('The current projection preserves string IDs, repetitions and entire slots',()=>{
  const bins=16384,pair=hasher(bins)
  const first={slots:[['part','str','Alpha Beta'],['part','str','Alpha Beta'],['index','atom','7']]}
  const second={slots:[['prior','ref','w0'],['item','str','alpha']]}
  const ids=['Alpha Beta','Alpha Beta','alpha'].map(v=>pair('value',v)[2])
  assert.deepEqual(inputValues([[first],[second]],bins),ids)
  assert.deepEqual(inputValues([[second,first]],bins),[ids[2],ids[0],ids[1]])
  assert.deepEqual(inputValues([],bins),[])
})
