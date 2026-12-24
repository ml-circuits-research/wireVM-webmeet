// A lookup whose hint is the word for an arrow finds the arrow by the ends named beside it. Mechanics only, no
// policy accuracy.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str,ref} from '../../wireVMTools/common/wires.mjs'
import {initial,add,nodes} from '../../wireVMTools/diagram/scene.mjs'
import {requestScope} from '../../wireVMTools/diagram/parameters/index.mjs'
import {findParameters} from '../../wireVMTools/diagram/parameters/references.mjs'
const c={ink:{red:1},cat:{style:{}},book:{shape:{circle:1},scale:{small:1}},parameterRules:{lookup:true}}
const empty=initial([['Kiln','red'],['Crating','red'],['Rejects','red']])
const id=label=>nodes(empty).find(o=>o.label===label).id
let scene=empty,first,second
;[scene]=add(scene,'edge','',{start:id('Kiln'),end:id('Crating')});first=scene.objects.at(-1).id
;[scene]=add(scene,'edge','',{start:id('Crating'),end:id('Rejects')});second=scene.objects.at(-1).id
const clause=(k,verb,...slots)=>wire(k,'syntax.clause',str('verb',verb),...slots)
const nominal=(k,...words)=>wire(k,'syntax.nominal',...words.map((v,j)=>str(j===words.length-1?'head':'dependent',v)))
const relation=(k,marker,from,to)=>wire(k,'syntax.relation',str('marker',marker),ref('from',from),ref('to',to))
function scope(rows,...order){
  rows.sourceOrder=order.map(([value,k],i)=>({value,first:i,last:i,wires:[k]}))
  return requestScope([rows])
}
const find=(ctx,query,drawing=scene)=>findParameters(c,drawing,query,'',ctx)
test('the arrow from one node to another is found by its two ends, on the verb or on the nominal',()=>{
  // "Label the arrow from Kiln to Crating": the reader hangs both relations on the verb.
  const onVerb=()=>scope([clause('c','Label',ref('complement','a')),nominal('a','the','arrow'),relation('r','from','c','k'),nominal('k','Kiln'),
    relation('s','to','c','b'),nominal('b','Crating')],['Label','c'],['the','a'],['arrow','a'],['from','r'],['Kiln','k'],['to','s'],['Crating','b'])
  assert.deepEqual(find(onVerb(),'the arrow').objects,[first])
  // "the link between Crating and Rejects": a relation on the nominal that leads to a coordination.
  const between=()=>scope([clause('c','Call',ref('complement','a')),nominal('a','the','link'),relation('r','between','a','k'),
    wire('k','syntax.coordination',str('conjunction','and'),ref('conjunct','x'),ref('conjunct','y')),nominal('x','Crating'),nominal('y','Rejects')],
    ['Call','c'],['the','a'],['link','a'],['between','r'],['Crating','x'],['and','k'],['Rejects','y'])
  const r=find(between(),'the link')
  assert.deepEqual(r.objects,[second])
  assert.equal(r.status,'found')
})
test('one end is enough when one arrow fits; no arrow, or two that fit, is no result of this rule',()=>{
  const to=(name,drawing)=>find(scope([clause('c','Label',ref('complement','a')),nominal('a','the','arrow'),relation('s','to','c','b'),nominal('b',name)],
    ['Label','c'],['the','a'],['arrow','a'],['to','s'],[name,'b']),'the arrow',drawing)
  assert.deepEqual(to('Rejects').objects,[second])
  // Nothing runs to Kiln.
  assert.notEqual(to('Kiln').status,'found')
  // Two arrows run to Crating.
  const [more]=add(scene,'edge','',{start:id('Rejects'),end:id('Crating')})
  assert.notEqual(to('Crating',more).status,'found')
  // A hint without a word for an arrow is looked up as before.
  const plain=scope([clause('c','Colour',ref('complement','k')),nominal('k','Kiln')],['Colour','c'],['Kiln','k'])
  assert.deepEqual(find(plain,'Kiln').objects,[id('Kiln')])
})
test('the short id of the page finds a node or an arrow; a label of the same spelling comes first',()=>{
  const ask=(word,drawing=scene)=>find(scope([clause('c','Colour',ref('complement','k')),nominal('k',word)],['Colour','c'],[word,'k']),word,drawing)
  assert.deepEqual(ask('n'+id('Crating').slice(3)).objects,[id('Crating')])
  assert.deepEqual(ask('a'+first.slice(3)).objects,[first])
  assert.equal(ask('A'+second.slice(3)).basis[0],'id')
  // No arrow has the number of a node, and no element the number 99.
  assert.notEqual(ask('a'+id('Kiln').slice(3)).status,'found')
  assert.notEqual(ask('n99').status,'found')
  const named=initial([['Kiln','red'],['n1','red']])
  assert.deepEqual(ask('n1',named).objects,[nodes(named).find(o=>o.label==='n1').id])
})
