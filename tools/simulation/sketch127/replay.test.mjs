// Synthetic typed inputs only. No reader, policy or author is opened.
import assert from 'node:assert/strict'
import test from 'node:test'
import {wire,str,ref} from '../../../wireVMTools/common/wires.mjs'
import {literal} from '../backward31/core.mjs'
import {bind,message,measures,namesFor} from './transaction.mjs'

const labels=['red pine','turbine','Cell']
const chain=[[0,1],[1,2]]
function sample(pairs=chain){
  const create=labels.map(label=>({type:'tool.draw-node',args:{name:literal(label)}}))
  const arrows=pairs.map(([i,j])=>({type:'tool.draw-arrow',args:{from:'obj'+(i+1),to:'obj'+(j+1)}}))
  return {context:{kind:'blank'},scene:{objects:[],bars:[],serial:0,revision:0},focus:'',
    goals:[{kind:'introduce',create:labels,styles:[]},
      ...pairs.map(([a,b])=>({kind:'relation',create:[],styles:[],from:labels[a],to:labels[b]}))],
    trail:[{calls:[...create,...arrows]}]}
}
function links(){
  return [wire('user','channel.turn',ref('member','a'),ref('member','b'),ref('member','c'),ref('member','d')),
    ...['a','b','c','d'].map(key=>wire(key,'syntax.nominal')),
    wire('ab','vm.evidence',ref('turn','user'),ref('source','a'),ref('source','b')),
    ...labels.map((s,i)=>wire(literal(s),'vm.value',str('text',s),ref('source',['ab','c','d'][i])))]
}
const order=(...items)=>items.map(value=>({value}))
const check=(parts,inputs=links(),p=sample())=>bind(namesFor(p),parts,inputs,inputs.map(w=>w.id))

test('One occurrence of the internal vertex can support two links or a cycle',()=>{
  const parts=order('red','pine','turbine','Cell')
  for(const pairs of [chain,[...chain,[2,0]]]){
    const data=check(parts,links(),sample(pairs))
    assert(data.complete)
    assert.equal(data.first,'assigned')
    assert.deepEqual(data.items[0].sources,['a','b'])
    assert.deepEqual(data.items[1].match,[[2,2]])
  }
})

test('First-mention order is diagnostic even with repeated or uncertain positions',()=>{
  const data=check(order('Cell','turbine','red','pine','Cell'))
  assert(data.complete)
  assert.equal(data.first,'reordered')
  assert.equal(data.items[2].match.length,2)
  const unknown=check(order('red','pine','Cell'))
  assert(unknown.complete)
  assert.equal(unknown.first,'uncertain')
  assert.equal(measures({verified:{whole:true,names:true},names:data}).reordered,1)
})

test('Explicit SOP names must match exactly, including case, type and origin',()=>{
  const parts=order('red','pine','turbine','Cell')
  for(const bad of [
    wire(literal('Cell'),'vm.value',str('text','cell'),ref('source','d')),
    wire(literal('Cell'),'vm.value',str('text','Cell'),ref('source','unrelated')),
    wire(literal('Cell'),'draw.node',str('text','Cell'),ref('source','d'))]){
    const x=links()
    x[x.length-1]=bad
    assert.equal(check(parts,x).complete,false)
  }
  assert.equal(check(parts,links().slice(0,-1)).complete,false)
})

test('Only a single unmodified message and a blank start are admitted',()=>{
  const intact='  x\ny  '
  assert.equal(message(intact),intact)
  for(const s of [' ',undefined,'x ||| y'])assert.throws(()=>message(s))
  assert.throws(()=>namesFor({...sample(),focus:'obj1'}))
  const bad=sample()
  bad.trail[0].calls[0].args.name=literal('Pine')
  assert.throws(()=>namesFor(bad))
})
