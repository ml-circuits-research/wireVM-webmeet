// Unit tests for decisions made *after* a drawing operation is selected.
// These fixtures have explicit syntax wires and never count as decoded turns.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str,ref} from '../../wireVMTools/common/wires.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'
import {requestScope,parameters} from '../../wireVMTools/diagram/parameters/index.mjs'
import {findParameters} from '../../wireVMTools/diagram/parameters/references.mjs'

const config={book:{shape:{circle:'circle',box:'box',star:'star'},scale:{small:0.8,large:1.25}},
  ink:{blue:1,red:2,green:3},cat:{style:{}},
  parameterRules:{arrow:true,property:true,name:true,lookup:true}}
const scene=initial([['Pilot','red'],['Station','green'],['Red Oak','blue']])
const nominal=(id,...parts)=>wire(id,'syntax.nominal',...parts.map((p,i)=>str(i+1===parts.length?'head':'dependent',p)))
function context(...rows){
  const order=[]
  for(const w of rows)for(const [,kind,value] of w.slots)if(kind==='str'){
    const pos=order.length
    order.push({first:pos,last:pos,value,wires:[w.id],...w.quoted?{literal:true}:{}})
  }
  rows.sourceOrder=order
  return requestScope([rows])
}
function quoted(id,label){return {...nominal(id,label),quoted:true}}
const relation=(id,marker,from,to)=>wire(id,'syntax.relation',str('marker',marker),ref('from',from),ref('to',to))
const pair={from:'obj2',to:'obj1'}

test('a relation may reverse the supplied pair and never adds another endpoint',()=>{
  const ctx=context(nominal('a','Pilot'),relation('r','to','a','b'),nominal('b','Station'))
  assert.deepEqual(parameters(config,scene,'arrow',pair,ctx),{from:'obj1',to:'obj2'})
  const [trace]=ctx.notes
  assert.deepEqual(trace.hint,pair)
  assert.equal(trace.rule,'arrow')
  assert.equal(trace.confidence,'strong')
  assert.equal(trace.overrode,true)
  assert.deepEqual(trace.used,['to'])
  assert.deepEqual(parameters(config,scene,'arrow',{from:'obj3',to:'obj1'},ctx),{from:'obj3',to:'obj1'})
  assert.equal(ctx.notes[1].decision,'hint')
})
test('coordinated endpoints have independent syntax attachments',()=>{
  const ctx=context(relation('s','from','v','a'),nominal('a','Pilot'),
    wire('c','syntax.coordination',str('conjunction','and'),ref('conjunct','s'),ref('conjunct','r')),
    relation('r','into','v','b'),nominal('b','Station'),wire('v','syntax.clause',str('verb','join')))
  assert.deepEqual(parameters(config,scene,'arrow',pair,ctx),{from:'obj1',to:'obj2'})
  assert.deepEqual(ctx.notes[0].used,['from','into'])
})
test('a direction marker inside a quotation, or attached only to a third node, is silent',()=>{
  const ctx=context(nominal('a','Pilot'),quoted('x','from'),nominal('b','Station'),
    relation('r','to','a','c'),nominal('c','Red','Oak'))
  assert.deepEqual(parameters(config,scene,'arrow',pair,ctx),pair)
  assert.equal(ctx.notes[0].overrode,false)
  assert.equal(ctx.notes[0].confidence,'none')
})
test('a closed property value can correct its type while preserving the target and the hint',()=>{
  const ctx=context(nominal('a','Red','Oak'),nominal('b','circle'))
  const hint={target:'obj3',property:'colour',value:'circle'}
  assert.deepEqual(parameters(config,scene,'set',hint,ctx),{target:'obj3',property:'shape',value:'circle'})
  assert.equal(ctx.notes[0].hint.property,'colour')
  assert.equal(ctx.notes[0].decision,'rule')
  assert.deepEqual(ctx.notes[0].used,['circle'])
})
test('fill uses its own colour, without treating Red in Red Oak as a second value',()=>{
  const ctx=context(nominal('a','Red','Oak'),nominal('b','blue','background'))
  const hint={target:'obj3',property:'colour',value:'blue'}
  assert.deepEqual(parameters(config,scene,'set',hint,ctx),{...hint,property:'background'})
  assert.deepEqual(ctx.notes[0].used,['blue','background'])
})
test('ambiguous surfaces do not trigger a question or discard the model hint',()=>{
  const ctx=context(nominal('a','Pilot'),nominal('b','red'),nominal('c','background'),nominal('d','border'))
  const hint={target:'obj1',property:'colour',value:'red'}
  assert.deepEqual(parameters(config,scene,'set',hint,ctx),hint)
  assert.equal(ctx.notes[0].confidence,'weak')
  assert.equal(ctx.notes[0].decision,'hint')
})
test('only a strong contradiction triggers a property question',()=>{
  const ctx=context(nominal('a','Station'),nominal('b','not','blue'))
  assert.throws(()=>parameters(config,scene,'set',{target:'obj2',property:'colour',value:'blue'},ctx),
    e=>e.resolution?.decision==='ask'&&e.resolution.confidence==='strong'&&!e.resolution.overrode)
  assert.deepEqual(ctx.notes,[])
})
test('a linked nominal or quoted label is copied in full and other mentions are left alone',()=>{
  const ctx=context(nominal('a','Station'),nominal('b','East','Yard'),nominal('c','Monday'))
  const hint={target:'obj2',name:'Yard'}
  assert.deepEqual(parameters(config,scene,'rename',hint,ctx),{...hint,name:'East Yard'})
  assert.deepEqual(ctx.notes[0].skipped,['Monday'])
  const other=context(quoted('a','Long stay - Zone 2'))
  assert.deepEqual(parameters(config,scene,'node',{name:'Zone'},other),{name:'Long stay - Zone 2'})
  assert.equal(other.notes[0].overrode,true)
})
test('a lookup cannot borrow an unrelated nominal from the rest of a remark',()=>{
  const ctx=context(nominal('a','We'),nominal('b','Station'))
  const c={...config,book:{...config.book,primitives:{box:'box'}}}
  const outcome=findParameters(c,scene,'We','',ctx)
  assert.equal(outcome.status,'missing')
  assert.equal(ctx.notes[0].overrode,false)
  assert.deepEqual(ctx.references,[])
})
test('switches never select a new operation',()=>{
  const ctx=context(nominal('a','Pilot'),nominal('b','blue','background'))
  const value={target:'obj1'}
  assert.equal(parameters(config,scene,'remove',value,ctx),value)
  assert.deepEqual(ctx.notes,[])
  const a={target:'obj1',property:'shape',value:'blue'}
  assert.equal(parameters({...config,parameterRules:{}},scene,'set',a,ctx),a)
  assert.deepEqual(ctx.notes,[])
})
