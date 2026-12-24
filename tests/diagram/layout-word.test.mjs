// The layout tool reads the layout from the words of the message that the policy hands over. Mechanics only, no
// policy accuracy.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str} from '../../wireVMTools/common/wires.mjs'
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
  // The value of the editor itself stays.
  assert.equal(axis('grid','grid'),'grid')
})
test('no word of the book, or words of two layouts, leave the hint for the editor to answer',()=>{
  assert.equal(axis('nice shape','nice','shape'),'nice shape')
  assert.equal(axis('grid or ring','grid','or','ring'),'grid or ring')
  // Without the rule the hint is not read.
  assert.equal(parameters({...c,parameterRules:{name:true}},scene,'layout',{members:['obj1','obj2'],axis:'circle'},said('circle')).axis,'circle')
})
