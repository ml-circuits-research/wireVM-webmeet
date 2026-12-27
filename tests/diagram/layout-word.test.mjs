// The layout tool reads the layout from the words of the message that the policy hands over. Mechanics only, no
// policy accuracy.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str,ref} from '../../wireVMTools/common/wires.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'
import {requestScope,parameters} from '../../wireVMTools/diagram/parameters/index.mjs'
const c={ink:{red:1},cat:{style:{}},book:{shape:{circle:1},scale:{small:1}},parameterRules:{layout:true}}
const scene=initial([['Kiln','red'],['Crating','red']])
function said(...words){
  const rows=[wire('n','syntax.nominal',...words.map((v,j)=>str(j===words.length-1?'head':'dependent',v)))]
  rows.sourceOrder=words.map((value,i)=>({value,first:i,last:i,wires:['n']}))
  return requestScope([rows])
}
const axis=(hint,...words)=>parameters(c,scene,'layout',{members:['obj1','obj2'],axis:hint},said(...words)).axis
test('a word of the book gives its layout, alone or among the words of its nominal',()=>{
  assert.equal(axis('circle','a','circle'),'ring')
  assert.equal(axis('a top-down tree','a','top-down','tree'),'tree')
  assert.equal(axis('left-to-right flow','left-to-right','flow'),'flow')
  assert.equal(axis('hub-and-spoke layout','hub-and-spoke','layout'),'hub')
  assert.equal(axis('Stack','Stack'),'column')
  assert.equal(axis('a figure eight','a','figure','eight'),'eight')
  assert.equal(axis('hub and spoke','hub','and','spoke'),'hub')
  assert.equal(axis('left to right','left','to','right'),'flow')
  // The value of the editor itself stays.
  assert.equal(axis('grid','grid'),'grid')
})
test('a hint beside the layout word is put right from the request, where it names exactly one layout',()=>{
  // "Arrange everything as a heart", the policy pointing at "Arrange".
  assert.equal(axis('Arrange','Arrange','everything','as','a','heart'),'heart')
  // Two layouts in the request and none in the hint: the hint stays.
  const rows=[wire('e','syntax.nominal',str('head','everything')),wire('n','syntax.nominal',str('dependent','a'),str('head','ring')),wire('m','syntax.nominal',str('dependent','a'),str('head','grid')),wire('o','syntax.coordination',str('conjunction','or'),ref('conjunct','n'),ref('conjunct','m'))]
  rows.sourceOrder=[['everything','e'],['a','n'],['ring','n'],['or','o'],['a','m'],['grid','m']].map(([value,k],i)=>({value,first:i,last:i,wires:[k]}))
  assert.equal(parameters(c,scene,'layout',{members:['obj1','obj2'],axis:'everything'},requestScope([rows])).axis,'everything')
})
test('of two layout words in a hint, the one that ends a nominal of the message is the layout',()=>{
  // "Line up the nodes in a column": "Line" is a verb here, "column" the head of its nominal.
  const two=(hint,rows,order)=>{rows.sourceOrder=order.map(([value,k],i)=>({value,first:i,last:i,wires:[k]}));return parameters(c,scene,'layout',{members:['obj1','obj2'],axis:hint},requestScope([rows])).axis}
  const nominal=(k,...words)=>wire(k,'syntax.nominal',...words.map((v,j)=>str(j===words.length-1?'head':'dependent',v)))
  assert.equal(two('Line up the nodes in a column',[wire('c','syntax.clause',str('verb','Line')),nominal('n','the','nodes'),nominal('m','a','column')],
    [['Line','c'],['the','n'],['nodes','n'],['a','m'],['column','m']]),'column')
  // "the diamond nodes in a row": "diamond" describes the nodes.
  assert.equal(two('the diamond nodes in a row',[nominal('n','the','diamond','nodes'),nominal('m','a','row')],
    [['the','n'],['diamond','n'],['nodes','n'],['a','m'],['row','m']]),'row')
  // "the eight nodes in a ring": a number is no layout.
  assert.equal(two('the eight nodes in a ring',[nominal('n','the','eight','nodes'),nominal('m','a','ring')],
    [['the','n'],['eight','n'],['nodes','n'],['a','m'],['ring','m']]),'ring')
})
test('no word of the book, or words of two layouts, leave the hint for the editor to answer',()=>{
  assert.equal(axis('nice shape','nice','shape'),'nice shape')
  // "a grid or a ring": two nominals, each ending with a layout.
  const either=[wire('n','syntax.nominal',str('dependent','a'),str('head','grid')),wire('m','syntax.nominal',str('dependent','a'),str('head','ring')),wire('o','syntax.coordination',str('conjunction','or'),ref('conjunct','n'),ref('conjunct','m'))]
  either.sourceOrder=[['a','n'],['grid','n'],['or','o'],['a','m'],['ring','m']].map(([value,k],i)=>({value,first:i,last:i,wires:[k]}))
  assert.equal(parameters(c,scene,'layout',{members:['obj1','obj2'],axis:'a grid or a ring'},requestScope([either])).axis,'a grid or a ring')
  // Without the rule the hint is not read.
  assert.equal(parameters({...c,parameterRules:{name:true}},scene,'layout',{members:['obj1','obj2'],axis:'circle'},said('circle')).axis,'circle')
})
