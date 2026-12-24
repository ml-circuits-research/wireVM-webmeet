// A node that a message names and nothing acted on. Mechanics only, no policy accuracy.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str,ref,atom} from '../../wireVMTools/common/wires.mjs'
import {initial,add,nodes} from '../../wireVMTools/diagram/scene.mjs'
import {untouchedNodes} from '../../wireVMTools/diagram/untouched.mjs'
const scene=initial([['Cache','red'],['Queue','red'],['Parser','red'],['Lab','red'],['Lab Work','red']])
const id=label=>nodes(scene).find(o=>o.label===label).id
const nominal=(k,...words)=>wire(k,'syntax.nominal',...words.map((v,j)=>str(j===words.length-1?'head':'dependent',v)))
const clause=(k,form,verb,...slots)=>wire(k,'syntax.clause',atom('form',form),str('verb',verb),...slots)
// One sentence: its rows, then the words in order with the wire of each.
function sentence(rows,...order){
  rows.sourceOrder=order.map(([value,k],i)=>({value,first:i,last:i,wires:[k]}))
  return rows
}
const labels=list=>list.map(o=>o.label)
const order=()=>sentence([clause('c','imperative','Make',ref('complement','k')),
  wire('k','syntax.coordination',str('conjunction','and'),ref('member','a'),ref('member','b')),nominal('a','Cache'),nominal('b','Queue')],
  ['Make','c'],['Cache','a'],['and','k'],['Queue','b'])
test('a node named in an order and not acted on is left; one that changed or was an argument is not',()=>{
  const [after]=add(scene,'edge','',{start:id('Parser'),end:id('Lab')})
  assert.deepEqual(labels(untouchedNodes(scene,scene,[],[order()])),['Cache','Queue'])
  // Cache was the target of a call, done or refused.
  assert.deepEqual(labels(untouchedNodes(scene,scene,[{type:'tool.draw-set',args:{target:id('Cache')}}],[order()])),['Queue'])
  // A lookup alone is no action.
  assert.deepEqual(labels(untouchedNodes(scene,scene,[{type:'tool.draw-find',args:{query:'literal.Cache'}}],[order()])),['Cache','Queue'])
  // A new arrow counts for both its ends.
  const linked=sentence([clause('c','imperative','Link',ref('complement','a')),nominal('a','Parser'),
    wire('r','syntax.relation',str('marker','to'),ref('from','a'),ref('to','b')),nominal('b','Lab')],['Link','c'],['Parser','a'],['to','r'],['Lab','b'])
  assert.deepEqual(untouchedNodes(scene,after,[],[linked]),[])
  assert.deepEqual(labels(untouchedNodes(scene,scene,[],[linked])),['Parser','Lab'])
})
test('talk, a landmark, a bare label and a piece of a longer label do not count',()=>{
  // "Cache is the oldest": a statement.
  const stated=sentence([clause('c','declarative','is',ref('subject','a')),nominal('a','Cache')],['Cache','a'],['is','c'])
  assert.deepEqual(untouchedNodes(scene,scene,[],[stated]),[])
  // "Cache." as a sentence of its own, and a note that says more.
  assert.deepEqual(untouchedNodes(scene,scene,[],[sentence([nominal('a','Cache')],['Cache','a'])]),[])
  assert.deepEqual(labels(untouchedNodes(scene,scene,[],[sentence([nominal('a','Cache'),nominal('b','purple')],['Cache','a'],['purple','b'])])),['Cache'])
  // "Colour the star above Parser": Parser stands inside what the lookup searched for.
  const above=sentence([clause('c','imperative','Colour',ref('complement','s')),nominal('s','the','star'),
    wire('r','syntax.relation',str('marker','above'),ref('from','s'),ref('to','p')),nominal('p','Parser')],
    ['Colour','c'],['the','s'],['star','s'],['above','r'],['Parser','p'])
  const looked=[{type:'tool.draw-find',resolution:{rule:'lookup',hint:{query:'the star above Parser'}}}]
  assert.deepEqual(untouchedNodes(scene,scene,[{type:'tool.draw-find',args:{}}],[above],looked),[])
  assert.deepEqual(labels(untouchedNodes(scene,scene,[],[above])),['Parser'])
  // "Grow Lab Work": Lab is not named, Lab Work is.
  const work=sentence([clause('c','imperative','Grow',ref('complement','a')),nominal('a','Lab','Work')],['Grow','c'],['Lab','a'],['Work','a'])
  assert.deepEqual(labels(untouchedNodes(scene,scene,[],[work])),['Lab Work'])
})
