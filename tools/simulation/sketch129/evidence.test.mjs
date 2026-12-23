import test from 'node:test'
import assert from 'node:assert/strict'
import {addresses,projection,vertex,edge,literalPresence} from './evidence.mjs'

const value=(id,text)=>({id,type:'vm.value',slots:[['text','str',text]]})
function graph(items){
  const rows=items.map((item,i)=>({id:'p'+i,type:i?'syntax.nominal':'syntax.clause',
    slots:i||items.length<2?[]:[['complement','ref','p1']]}))
  rows.sourceOrder=items.map((v,i)=>({wires:[rows[i].id],...(typeof v==='string'?{value:v}:v)}))
  return rows
}
function view(units,current){
  return projection(units.map(graph),{
    current:new Map(current.map((name,i)=>[name,i+1])),catalog:new Set(),blocked:new Set()})
}
test('raw containment measures exact, canonical, case and missing forms without assigning a pointer',()=>{
  assert.equal(literalPresence('123','2'),'exact')
  assert.equal(literalPresence('e\u0301  3','é 3'),'normalized')
  assert.equal(literalPresence('A B','a b'),'case')
  assert.equal(literalPresence('a b','a c'),'absent')
  assert.equal(literalPresence(undefined,'a'),'noMessage')
  const v=vertex('2','123',view([['123']],['123']),[])
  assert.equal(v.status,'substringOnly')
  assert.equal(v.intact.legal,false)
})
test('current legal values are disjoint from catalog, world, wrong types and decision',()=>{
  const config={ops:['','tool.draw-node'],slots:[[],['name']],public:[value('c','0')],
    classes:['other','vm.value'],domain:[[],[[false,true]]]}
  const enc={handles:['c','w','i','x','d'],types:[1,1,1,0,1],worldCount:1}
  const inputWires=[value('w','1'),value('i','2'),value('x','3'),value('d','4')]
  const seen=addresses(config,{enc,inputWires})
  assert.deepEqual([...seen.current],[['2',2]])
  assert.deepEqual([...seen.catalog],['0'])
  assert.deepEqual([...seen.blocked],['1','3','4'])
})
test('potential spans count distinct typed values once, with their source links',()=>{
  const p=view([['7','8','7','8']],['7','8'])
  assert.deepEqual(p.costs,{2:2,3:2,4:1})
  const node=p.measure('7 8')
  assert.equal(node.legal,false)
  assert.equal(node.sop,'exact')
  assert.equal(node.width,2)
  assert.deepEqual(node.roles,['syntax.clause.complement>syntax.nominal'])
  assert.equal(node.first,0)
})
test('an internal boundary, a symbol or separate units never grants a contiguous alternative',()=>{
  for(const attr of ['boundary','symbol']){
    const p=view([['4',{value:'5',[attr]:true}]],['4','5'])
    assert.equal(p.measure('4 5').sop,'blocked')
    assert.deepEqual(p.costs,{})
  }
  const p=view([['4'],['5']],['4','5'])
  assert.equal(p.measure('4 5').sop,'absent')
})
test('separation differs from missing values, respects direction and supports repeated co-occurrence',()=>{
  const whole=view([['1','2']],['1','2'])
  const a=view([['1']],['1']), b=view([['2']],['2'])
  const vs=parts=>['1','2'].map(label=>vertex(label,'1 2',whole,parts))
  const forward=edge([0,1],vs([a,b]))
  assert.equal(forward.intact,true)
  assert.equal(forward.union,true)
  assert.deepEqual(forward.common,[])
  assert.equal(forward.earlier,'source')
  assert.equal(edge([1,0],vs([a,b])).earlier,'target')
  assert.equal(edge([0,1],vs([a])).union,false)
  assert.equal(edge([0,1],vs([a])).earlier,undefined)
  assert.deepEqual(edge([0,1],vs([a,b,whole])).common,[2])
})
test('an additional span cannot create a cross-unit match or a live handle',()=>{
  const full=view([['1','2','3']],['1','2','3'])
  const parts=[view([['1','2']],['1','2']),view([['3']],['3'])]
  const vs=['1 2','3'].map(label=>vertex(label,'1 2 3',full,parts))
  const separated=edge([0,1],vs)
  assert(separated.expansion&&!separated.union)
  assert.deepEqual(separated.spanCommon,[])
  assert.equal(separated.witness,undefined)
  assert.equal(vs[0].status,'spanWithoutAddress')
  assert.equal(vertex('1',undefined,undefined,[],'message').status,'authorMessageUnavailable')
  assert.equal(vertex('1','1',undefined,[],'reading').status,'noReading')
})
