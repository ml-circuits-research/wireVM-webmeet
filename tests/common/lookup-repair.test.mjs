import test from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from './fixture.mjs'
import {get,perception,wire,str} from '../../wireVMTools/common/wires.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'
import {lookupObjects} from '../../wireVMTools/diagram/lookup.mjs'
import {guard} from '../../tools/simulation/relabel57/guard.mjs'

const scene=initial([['Red','blue'],['Clock','red'],['Town Gate','grey']])
const host=runtime.host
test('a full label takes priority over a property, without hiding duplicate names',()=>{
  const hit=lookupObjects(host,scene,'RED')
  assert.deepEqual(hit,{status:'found',objects:['obj1'],basis:['label']})
  const conflict=structuredClone(scene)
  conflict.objects[2].label='red'
  assert.equal(lookupObjects(host,conflict,'red').status,'ambiguous')
  assert.deepEqual(lookupObjects(host,scene,'selected','obj3').objects,['obj3'])
})
test('new training lookups require evidence from the right role',()=>{
  const queries=['red','blue','Clock','right','Town Gate','Gate','it'].map(text=>({text,query:'literal.'+text}))
  const calls=[{type:'tool.draw-set',args:{property:'p.colour',value:'literal.red',target:'obj1'}}]
  const check=(text,focus='')=>guard(host,scene,focus,calls,queries,text)
  assert(check('Make it red').reasons('obj1','literal.red').includes('otherArgument'))
  assert.equal(check('Make "Red" red').select('obj1'),'literal.red')
  assert(check('Town and Gate').reasons('obj3','literal.Town Gate').includes('nonContiguous'))
  assert(check('Move Town Gate').reasons('obj3','literal.Gate').includes('ignoredLabel'))
  assert(check('right now').reasons('obj2','literal.right').includes('unanchored'))
  assert(check('Clock').reasons('obj1','literal.Clock').includes('otherArgument'))
  assert.equal(check('Move it','obj2').select('obj2'),'literal.it')
  assert.equal(check('Move it').select('obj2'),undefined)
})
test('nominal subgroups retain the original values and never cross nominal boundaries',()=>{
  const reading=[[wire('a','syntax.nominal',str('dependent','old'),str('dependent','Town'),str('head','Gate')),
    wire('b','syntax.nominal',str('head','West'))]]
  const literals=flag=>perception({...host,nominalSpans:flag},reading,1).filter(w=>w.type==='vm.value').map(w=>get(w,'text'))
  const before=literals(false),after=literals(true)
  assert(before.every(v=>after.includes(v)))
  assert(after.includes('Town Gate'))
  assert(!after.includes('old Gate')&&!after.includes('Gate West'))
})
