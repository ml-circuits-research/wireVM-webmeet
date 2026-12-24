// The fixed code of a wire must not depend on the names in it, and the wire must keep its text.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {encodeCircuit} from '../../models/common/encoder.mjs'
import {placeholders,numbered} from '../../models/common/placeholders.mjs'
const words=new Set(['connect','to','a','box','make','and','it','the'])
const base={bins:16384,classes:['syntax.clause','syntax.nominal','syntax.relation','vm.value','draw.node'],public:[]}
const encode=(on,state,inputs)=>on?numbered(words,(s,i)=>encodeCircuit(base,s,i),state,inputs):encodeCircuit(base,state,inputs)
const request=(a,b)=>[
  {id:'x0',type:'syntax.clause',slots:[['form','atom','imperative'],['verb','str','Connect'],['complement','ref','x1']]},
  {id:'x1',type:'syntax.nominal',slots:a.map((w,i)=>[i<a.length-1?'dependent':'head','str',w])},
  {id:'x2',type:'syntax.relation',slots:[['marker','str','to'],['from','ref','x0'],['to','ref','x3']]},
  {id:'x3',type:'syntax.nominal',slots:b.map((w,i)=>[i<b.length-1?'dependent':'head','str',w])},
  {id:'v1',type:'vm.value',slots:[['text','str',a.join(' ')],['source','ref','x1']]},
  {id:'v2',type:'vm.value',slots:[['text','str',b.join(' ')],['source','ref','x3']]}]
const board=labels=>labels.map((label,i)=>({id:'obj'+i,type:'draw.node',slots:[['label','str',label]]}))
const code=enc=>JSON.stringify(enc.features)
test('one wording has one code whatever the names are',()=>{
  const one=request(['Royal','Annex'],['Quay','Crane']),other=request(['Dragon','Head'],['Fuel','Stop'])
  assert.equal(code(encode(true,[],one)),code(encode(true,[],other)))
  assert.notEqual(code(encode(false,[],one)),code(encode(false,[],other)))
  assert.equal(one[1].slots[0][2],'Royal')
})
test('a name keeps its number in the request, on the board and in a later result',()=>{
  const names=placeholders(words)
  names.scan(request(['Royal','Annex'],['Quay','Crane']))
  names.scan(board(['Quay Crane','Mill','Royal Annex']))
  assert.equal(names.write('Connect Royal Annex to Quay Crane'),'Connect P1 P1 to P2 P2')
  assert.equal(names.write('Mill and the Quay Crane, 12'),'P3 and the P2 P2, P32')
  const enc=encode(true,board(['Quay Crane']),request(['Mill'],['Quay','Crane']))
  const same=encode(true,board(['Fuel Stop']),request(['Depot'],['Fuel','Stop']))
  assert.equal(code(enc),code(same))
  enc.add([{id:'r1',type:'draw.node',slots:[['label','str','Mill']]}])
  same.add([{id:'r1',type:'draw.node',slots:[['label','str','Depot']]}])
  assert.equal(code(enc),code(same))
})
test('structure words and signs keep their own code, and without the list nothing changes',()=>{
  const names=placeholders(words)
  names.scan([{type:'syntax.nominal',slots:[['head','str','Alpha -> Beta']]}])
  assert.equal(names.write('Make a box, Alpha -> Beta'),'Make a box, P1 -> P2')
  const plain=request(['Mill'],['Depot'])
  const coded=placeholders(new Set(['mill','depot','connect','to'])).coded(plain)
  assert.equal(code(encodeCircuit(base,[],plain)),code(encodeCircuit(base,[],coded)))
})

import {executions,editorExecution} from '../../models/common/editor-execution.mjs'
import {execution,versionOf} from '../../tools/simulation/execution.mjs'
test('a model is run by its version of execution and by nothing else',()=>{
  assert.deepEqual(executions[1].host,editorExecution())
  assert.equal(versionOf({}),1)
  assert.equal(versionOf({execution:2}),2)
  const one=execution(1),two=execution(2)
  assert.equal(one.words,null)
  assert(two.words.has('connect')&&!two.words.has('bakery'))
  assert.equal(two.host.parameterRules.name,'whole')
  assert.equal(two.host.reuseNodes,true)
  assert.notEqual(one.project,two.project)
  assert.throws(()=>execution(9),/Unknown execution version/)
})
test('with the labels of the drawing given, a word of a label is a name whatever the list says',()=>{
  // "the box" is a label here; both words are in the list.
  const drawing=board(['the box','Mill'])
  const plain=placeholders(words),named=placeholders(words,drawing)
  plain.scan(request(['the','box'],['Mill']));named.scan(request(['the','box'],['Mill']))
  assert.equal(plain.write('Connect the box to Mill'),'Connect the box to P1')
  assert.equal(named.write('Connect the box to Mill'),'Connect P1 P1 to P2')
  // Without labels nothing changes.
  assert.equal(placeholders(words,[]).write('make a box'),'make a box')
})
