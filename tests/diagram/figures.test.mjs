// The layouts that are a figure: every one places any number of nodes apart, and is asked for by its word.
// Mechanics only, no policy accuracy.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../common/fixture.mjs'
import {initial,edit,nodes,arrangements,layouts,dimensions} from '../../wireVMTools/diagram/scene.mjs'
import {figures,cells} from '../../wireVMTools/diagram/figures.mjs'
import {requestScope,parameters} from '../../wireVMTools/diagram/parameters/index.mjs'
import book from '../../wireVMTools/diagram/parameters/book.mjs'
import {intent} from '../../wireVMTools/diagram/intent.mjs'
import {wire,str} from '../../wireVMTools/common/wires.mjs'
const c=runtime.host
test('every figure places 1 to 40 boxes without two of them touching',()=>{
  for(const name of Object.keys(figures))for(let n=1;n<=40;n++){
    const placed=cells(name,n,120,60)
    assert.equal(placed.length,n)
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)
      assert(Math.abs(placed[i][0]-placed[j][0])>=136||Math.abs(placed[i][1]-placed[j][1])>=76,name+' '+n+': '+i+' and '+j)
  }
})
test('the editor arranges a drawing as a figure and keeps the figure as its layout',()=>{
  const scene=initial(['A','B','C','D','E','F','G'].map(k=>['Node '+k,'grey']))
  const members=nodes(scene).map(o=>o.id)
  for(const axis of Object.keys(figures)){
    const [after]=edit(c,scene,'layout',{members,axis})
    assert.equal(after.layout.axis,axis)
    const boxes=nodes(after).map(o=>[o.x,o.y,...dimensions(c,o)])
    for(const [i,a] of boxes.entries())for(const b of boxes.slice(i+1))
      assert(Math.abs(a[0]-b[0])>=(a[2]+b[2])/2||Math.abs(a[1]-b[1])>=(a[3]+b[3])/2,axis+' overlaps')
  }
  assert.throws(()=>edit(c,scene,'layout',{members,axis:'blob'}),/Unknown layout/)
})
test('every layout of the editor has a word in the book and a button whose sentence names it',()=>{
  assert.deepEqual([...new Set(Object.values(book.layoutWord))].sort(),[...arrangements].sort())
  assert.deepEqual(layouts.slice(0,7),['row','column','grid','ring','hub','tree','flow'])
  // The sentence that the page writes for the button of a layout names that layout in the book.
  for(const preset of layouts){
    const text=intent({objects:[]},{kind:'layout',preset})
    const words=text.slice(0,-1).toLowerCase().split(' '),runs=[2,3].flatMap(n=>words.slice(0,Math.max(0,words.length-n+1)).map((_,i)=>words.slice(i,i+n).join(' ')))
    assert.deepEqual([...new Set([...words,...runs].map(w=>book.layoutWord[w]).filter(Boolean))],[preset],text)
  }
  const rows=[wire('n','syntax.nominal',str('dependent','a'),str('head','heart'))]
  rows.sourceOrder=['a','heart'].map((value,i)=>({value,first:i,last:i,wires:['n']}))
  const rules={...c,parameterRules:{layout:true}}
  assert.equal(parameters(rules,initial([['A','grey'],['B','grey']]),'layout',{members:['obj1','obj2'],axis:'a heart'},requestScope([rows])).axis,'heart')
})
