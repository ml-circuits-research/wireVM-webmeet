import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../common/fixture.mjs'
import {initial,edit} from '../../wireVMTools/diagram/scene.mjs'

test('the typed size setting uses the same case normalization as other categorical properties',()=>{
  const scene=initial([['Arc','navy']])
  const [large]=edit(runtime.host,scene,'set',{target:'obj1',property:'size',value:'Large'})
  assert.equal(large.objects[0].size,'large')
  const [step]=edit(runtime.host,large,'scale',{target:'obj1',direction:'grow'})
  assert.equal(step.objects[0].size,'larger')
  assert.throws(()=>edit(runtime.host,scene,'set',{target:'obj1',property:'size',value:'make larger'}))
})
