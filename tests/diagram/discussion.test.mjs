// Host contracts only. The inputs below are explicit typed test calls, never model predictions.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../common/fixture.mjs'
import {begin,context} from '../../wireVMTools/common/vm.mjs'
import {get,all} from '../../wireVMTools/common/wires.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {lookupObjects} from '../../wireVMTools/diagram/lookup.mjs'
import {tool,withValue} from '../../tools/simulation/drawPlans38/world.mjs'
import {literal} from '../../tools/simulation/backward31/core.mjs'

const c={...runtime.host,discussionFocus:true}
const read=target=>tool('inspect',{target})
const find=q=>tool('find',{query:literal(q)})
const session=()=>start(initial([['Mosaic','blue'],['Archive','green'],['Lime Tree','blue']]))
function turn(s,commands,values=[],config=c){
  const tx=begin(config,runtime.parse,s,[],values.map(withValue))
  for(const cmd of commands)tx.step(cmd)
  return tx.finish()
}
test('a sole identified node becomes a typed reference for the next turn without a drawing revision',()=>{
  for(const calls of [[read('obj2')],[find('Archive')],[find('Archive'),read('obj2')]]){
    const s=session()
    const r=turn(s,calls,['Archive'])
    assert.equal(r.session.focus,'obj2')
    assert.equal(r.changed,false)
    assert.deepEqual(r.session.scene,s.scene)
    assert.equal(r.session.back.length,s.back.length)
    assert.equal(get(context(c,r.session).find(w=>w.type==='draw.focus'),'object'),'obj2')
    const other=turn(r.session,[tool('count',{kind:literal('node')})],['node'])
    assert.equal(other.session.focus,'obj2')
    for(const q of ['it','that one','its']){
      const again=turn(other.session,[find(q)],[q])
      assert.deepEqual(all(again.events.find(w=>w.type==='draw.outcome'),'object'),['obj2'])
    }
  }
})
test('a lookup does not steal an explicit choice, resolve a tie or change the same-turn reference',()=>{
  const s=session()
  for(const commands of [[find('blue')],[find('Archive'),find('Mosaic')],[find('Mosaic'),read('obj2')]]){
    const r=turn(s,commands,['blue','Archive','Mosaic'])
    assert.equal(r.session.focus,s.focus)
  }
  const explicit=tool('select',{target:'obj3'})
  assert.equal(turn(s,[explicit,find('Archive')],['Archive']).session.focus,'obj3')
  const edit=tool('set',{target:'obj3',property:'p.colour',value:literal('red')})
  for(const calls of [[edit,find('Archive')],[find('Archive'),edit]]){
    assert.equal(turn(s,calls,['Archive','red']).session.focus,'obj3')
  }
  const later=turn({...s,focus:'obj1'},[find('Archive'),find('it')],['Archive','it'])
  assert.deepEqual(later.events.filter(w=>w.type==='draw.outcome').map(w=>get(w,'object')),['obj2','obj1'])
  assert.equal(turn(s,[read('obj2')],[],runtime.host).session.focus,s.focus)
})
test('position from the end uses geometry, preserves ties and ignores object insertion order',()=>{
  const scene=session().scene
  for(const [i,x] of [300,-250,10].entries())Object.assign(scene.objects[i],{x,y:0})
  scene.objects[1].size='large'
  for(const [q,id] of [
    ['the one before the last','obj3'],['second to last node','obj3'],['third from the end','obj2'],
    ['the penultimate one','obj3'],['the big sized node','obj2'],['the bigger one','obj2']
  ])assert.deepEqual(lookupObjects(c,scene,q).objects,[id],q)
  scene.objects[1].x=10
  assert.equal(lookupObjects(c,scene,'second to last node').status,'ambiguous')
})
