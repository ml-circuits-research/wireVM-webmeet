// Typed lookup contract checks. No neural accuracy is claimed here.
import test from 'node:test'
import assert from 'node:assert/strict'
import {wire,str,ref} from '../../wireVMTools/common/wires.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'
import {circuitLink} from '../../models/common/circuit-link.mjs'
import {requestScope} from '../../wireVMTools/diagram/parameters/scope.mjs'
import {linkedLookup} from '../../wireVMTools/diagram/parameters/anaphora.mjs'
import {lookupObjects} from '../../wireVMTools/diagram/lookup.mjs'
const scene=initial([['Gallery','blue'],['News','red']])
const focus='obj2'
import {runtime} from '../common/fixture.mjs'
const c={...runtime.host,discussionFocus:true}
const bound=circuitLink(null,{changed:true,observations:[wire('t1','tool.draw-node'),
  wire('d2','draw.focus',ref('object',focus))],session:{focus,scene}},1)
const refused=circuitLink(bound,{error:'Not available',session:{focus,scene}},2)
function scope(previous=bound){
  const rows=[wire('c','syntax.clause',str('verb','Rotate'),ref('complement','n')),
    wire('n','syntax.nominal',str('head','it')),wire('m','syntax.nominal',str('head','News'))]
  rows.sourceOrder=['Rotate','it','News'].map((value,i)=>({value,first:i,last:i,wires:[rows[i].id]}))
  return {...requestScope([rows]),preceding:previous}
}
const check=(query,s,selection=focus,board=scene)=>linkedLookup(c,board,query,selection,s,
  lookupObjects(c,board,query,selection))
test('Only a nominal overlapping the policy argument can consume the previous circuit result',()=>{
  const s=scope()
  assert.equal(check('Rotate',s),undefined)
  assert.equal(check('Rotate it',s,'obj1'),undefined)
  assert.equal(check('Rotate it',scope(null)),undefined)
  assert.equal(check('News',s),undefined)
  assert.equal(s.notes.length,0)
  assert.deepEqual(check('Rotate it',s).objects,['obj2'])
  assert.deepEqual(s.notes[0].dependency,{part:1,status:'bound',object:'obj2',by:'d2'})
  assert.equal(s.notes[0].hint.query,'Rotate it')
  assert.equal(s.notes[0].resolved.query,'it')
})
test('An unresolved reference cannot reuse the stale focus, explicit targets are unaffected',()=>{
  const s=scope(refused)
  assert.equal(check('it',s).status,'missing')
  assert.equal(s.notes[0].dependency.status,'unresolved')
  assert.equal(check('News',s),undefined)
  assert.equal(check('it',scope(refused),focus,initial([['it','red'],['News','blue']])),undefined)
})
test('A quoted hint or unrelated nominal cannot acquire a dependency',()=>{
  const s=scope()
  assert.equal(check('it News',s),undefined)
  s.parts[1].literal=true
  assert.equal(check('Rotate it',s),undefined)
  assert.equal(s.notes.length,0)
})
