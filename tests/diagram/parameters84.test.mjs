// Scope and resolution only. No policy accuracy is inferred from these tests.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str,ref} from '../../wireVMTools/common/wires.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'
import {requestScope,parameters} from '../../wireVMTools/diagram/parameters/index.mjs'
const c={ink:{blue:1,red:2},cat:{style:{}},book:{shape:{circle:1,box:2},scale:{small:1,medium:2,large:3,larger:4}},
  parameterRules:{arrow:true,property:true,name:true}}
const scene=initial([['Jetty','red'],['Inlet','blue'],['Blue Pond','red']])
function read(...chunks){
  const rows=[],sourceOrder=[]
  for(const chunk of chunks){
    const type=chunk.kind??'nominal',id='x'+rows.length
    const fields=chunk.atoms??[chunk]
    const slots=fields.map((s,j)=>str(type==='nominal'?(j===fields.length-1?'head':'dependent'):type==='relation'?'marker':'verb',s))
    if(chunk.to)slots.push(ref('to',chunk.to))
    rows.push(wire(id,'syntax.'+type,...slots))
    for(const value of fields){
      const index=sourceOrder.length
      sourceOrder.push({value,first:index,last:index,wires:[id],literal:chunk.literal,symbol:chunk.symbol,boundary:chunk.boundary})
    }
  }
  rows.sourceOrder=sourceOrder
  return requestScope([rows])
}
const rename=(ctx,name)=>parameters(c,scene,'rename',{target:'obj1',name},ctx).name

test('a label can extend over a number, a compound or a joining word without crossing another label',()=>{
  const number=read('Jetty','to',{atoms:['Night','Bus']},'17')
  assert.equal(rename(number,'Bus 17'),'Night Bus 17')
  const compound=read('Jetty','as','Fuse',{atoms:['E-6'],literal:'compound'})
  assert.equal(rename(compound,'Fuse'),'Fuse E-6')
  assert.equal(rename(read('Jetty','as','House','of','Mirrors'),'Mirrors'),'House of Mirrors')
  assert.equal(rename(read('Jetty','to','House','of','Mirrors'),'of'),'House of Mirrors')
  assert.equal(rename(read('Jetty','to','House','of','Inlet'),'House'),'House')
  assert.equal(rename(read('Jetty','to','Blue','Pond'),'Blue'),'Blue')
})
test('sentence case needs an opener and quotation keeps its punctuation',()=>{
  assert.equal(rename(read('Jetty','as','old','boardwalk','please'),'boardwalk'),'old boardwalk')
  assert.equal(rename(read('Jetty','old','boardwalk','please'),'boardwalk'),'boardwalk')
  assert.equal(rename(read('Jetty','to',{atoms:['Old Pier / C'],literal:'quote'}),'Pier'),'Old Pier / C')
  assert.equal(rename(read('Jetty','to',{atoms:['Inlet'],literal:'quote'}),'Jetty'),'Jetty')
  assert.equal(rename(read('Jetty','to','Quiet','Bay'),'Jetty'),'Quiet Bay')
  assert.equal(rename(read('Jetty','as','Harbour',{atoms:['Tomorrow'],boundary:true}),'Harbour'),'Harbour')
})
test('a repeated arrow handle needs two unique successful lookups including that handle',()=>{
  const pair={from:'obj2',to:'obj2'}
  const ctx=read('Jetty',{atoms:['to'],kind:'relation',to:'x2'},'Inlet')
  ctx.references.push({id:'obj2',query:'Inlet'})
  assert.deepEqual(parameters(c,scene,'arrow',pair,ctx),pair)
  ctx.references.push({id:'obj1',query:'Jetty'})
  assert.deepEqual(parameters(c,scene,'arrow',pair,ctx),{from:'obj1',to:'obj2'})
  const result=ctx.notes.at(-1)
  assert.deepEqual(result.hint,pair)
  assert.deepEqual(result.found,['obj2','obj1'])
  assert.equal(result.overrode,true)
  ctx.references.push({id:'obj3',query:'Blue Pond'})
  assert.deepEqual(parameters(c,scene,'arrow',pair,ctx),pair)
})
test('a dependency reverses the pair, preserving the chosen nodes',()=>{
  const ctx=read('Jetty',{atoms:['requires'],kind:'clause'},'Inlet')
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj1',to:'obj2'},ctx),{from:'obj2',to:'obj1'})
})
test('a step modifies the present size, a label keeps the same word',()=>{
  const ctx=read('Jetty','larger')
  const hint={target:'obj1',property:'size',value:'larger'}
  assert.deepEqual(parameters(c,scene,'set',hint,ctx).measurement,{direction:'grow'})
  const literal={...hint,property:'label'}
  assert.deepEqual(parameters(c,scene,'set',literal,read('Jetty','larger')),literal)
})
