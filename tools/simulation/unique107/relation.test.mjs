// Typed clause attachments can be normal dependencies, or point to a
// reference landmark. Only the former may supply a missing lookup.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,ref,str,atom,handle,perception} from '../resolution95/fixture.mjs'
import {initial} from '../../../wireVMTools/diagram/scene.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {findTarget} from '../../../wireVMTools/diagram/lookup.mjs'
import {unique107} from './resolve.mjs'

function read(marker,allow){
  const c={book:{scale:{medium:'1'},shape:{}},ink:{},sourceOrder:true,nominalSpans:true,
    copyGroup:{type:'syntax.nominal',head:'head',parts:'dependent'},unique107:'goal',relationEvidence:allow}
  const scene=initial([['Archive','grey'],['Maps','blue']])
  const rows=[wire('c','syntax.clause',atom('form','imperative'),str('verb','Resize'),ref('complement','x')),
    wire('x','syntax.nominal',str('head','box')),
    wire('r','syntax.relation',str('marker',marker),ref('from','x'),ref('to','y')),
    wire('y','syntax.nominal',str('head','Archive'))]
  rows.sourceOrder=[['c','Resize'],['x','box'],['r',marker],['y','Archive']]
    .map(([id,value],index)=>({value,wires:[id],first:index,last:index}))
  const inputs=perception(c,[rows],0)
  const call={type:'tool.draw-find',args:{query:'literal.'+handle('Resize')},
    mem:new Map(inputs.map(w=>[w.id,w])),evidence:new Set(inputs.map(w=>w.id))}
  const raw=findTarget(c,scene,'Resize')
  return unique107(c,scene,'Resize','',requestScope([rows]),call,raw)
}
test('a spatial reference protects its anchor',()=>{
  assert.equal(read('above',true).resolution.reason,'positional anchor')
  assert.equal(read('above',true).result.status,'missing')
})
test('a non-spatial relation does not hide the only complete name',()=>{
  assert.equal(read('for',false).result.status,'missing')
  assert.deepEqual(read('for',true).result.objects,['obj1'])
  assert.equal(read('for',true).resolution.confidence,'weak')
})
