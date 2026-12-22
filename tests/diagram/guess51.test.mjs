import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../common/fixture.mjs'
import {findObjects,lookupObjects} from '../../wireVMTools/diagram/lookup.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {get,all,wire,ref,atom,str,handle} from '../../wireVMTools/common/wires.mjs'

const scene=initial([['Orchard North','green'],['Orchard South','blue'],['Pump Station','blue']])
const lookup=query=>lookupObjects(runtime.host,scene,query)
test('strict labels and ambiguous matches are preserved without a guess',()=>{
  for(const term of ['Orchard North','blue','first node','the second tile in from the right'])
    assert.deepEqual(lookup(term),findObjects(runtime.host,scene,term))
})
test('a missing hint can use remaining constraints and report discarded tokens',()=>{
  const r=lookup('the speckled green blue block')
  assert.equal(r.status,'found')
  assert.equal(r.guessed,'attributes')
  assert.deepEqual(r.objects,['obj1'])
  assert.deepEqual(r.skipped,['speckled','blue'])
  assert.deepEqual(r.basis,['colour kind'])
  assert.equal(lookup('blue spangled').status,'ambiguous')
})
test('word overlap preserves the best tie and never matches zero words',()=>{
  const r=lookup('North Orchard shed')
  assert.equal(r.guessed,'overlap')
  assert.deepEqual(r.objects,['obj1'])
  assert.deepEqual(r.skipped,['shed'])
  const tie=lookup('Orchard enclosure')
  assert.equal(tie.status,'ambiguous')
  assert.deepEqual(tie.objects,['obj1','obj2'])
  assert.equal(lookup('Enclosure').status,'missing')
  assert.equal(lookup('').status,'missing')
})
test('the real executor exposes the guess without editing the scene',async()=>{
  const tx=request(runtime,start(scene),[[wire('c','syntax.clause',atom('form','imperative'),str('verb','Find'),ref('complement','n')),
    wire('n','syntax.nominal',str('dependent','Orchard'),str('head','shed'))]])
  await tx.step({type:'tool.draw-find',args:{query:'literal.'+handle('Orchard shed')}})
  const result=tx.observations.at(-1)
  assert.equal(get(result,'guessed'),'overlap')
  assert.deepEqual(all(result,'skipped'),['shed'])
  assert.deepEqual(all(result,'object'),['obj1','obj2'])
  assert.deepEqual(tx.finish().session.scene,scene)
})
