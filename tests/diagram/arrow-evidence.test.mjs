// Selected-call contract only. These fixtures never stand in for a policy.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,ref,str} from '../../wireVMTools/common/wires.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'
import {requestScope,parameters} from '../../wireVMTools/diagram/parameters/index.mjs'
import {installCircuits} from '../../models/common/circuit-policy.mjs'
const c={book:{shape:{},scale:{}},ink:{},parameterRules:{name:true,arrow:true}}
const scene=initial([['Pump','red'],['Tank','green'],['Filter','grey'],['Meter','blue']])
const link=(from,to)=>({from:'obj'+from,to:'obj'+to})
const arrow=(ctx,from,to)=>parameters(c,scene,'arrow',link(from,to),ctx)
const noun=(id,...parts)=>wire(id,'syntax.nominal',...parts.map((v,i)=>str(i===parts.length-1?'head':'dependent',v)))
const sign=(id,value)=>Object.assign(noun(id,value),{symbol:true})
const rel=(id,marker,from,to)=>wire(id,'syntax.relation',str('marker',marker),ref('from',from),ref('to',to))
function sentence(...rows){
  const order=[]
  for(const w of rows)for(const [,k,value] of w.slots)if(k==='str'){
    order.push({first:order.length,last:order.length,wires:[w.id],value,symbol:w.symbol,literal:w.literal})
  }
  rows.sourceOrder=order
  return rows
}
const read=(...rows)=>requestScope([sentence(...rows)])
test('an arrow operator only binds its own neighbours even when decisions arrive out of order',()=>{
  const ctx=read(noun('a','Pump'),sign('ab','->'),noun('b','Tank'),sign('bc','<-'),noun('c','Filter'),
    sign('cd','→'),noun('d','Meter'))
  assert.deepEqual(arrow(ctx,2,3),link(3,2))
  assert.deepEqual(arrow(ctx,4,3),link(3,4))
  assert.deepEqual(arrow(ctx,2,1),link(1,2))
  assert.deepEqual(ctx.notes.map(n=>n.consumed),[[3],[5],[1]])
  assert.deepEqual(arrow(ctx,4,1),link(4,1))
  assert.equal(ctx.notes[3].confidence,'none')
})
test('a shared directed marker can bind each selected member of a coordination',()=>{
  const ctx=read(rel('r1','from','line','a'),noun('a','Pump'),rel('r2','to','line','group'),
    noun('b','Tank'),wire('group','syntax.coordination',str('conjunction','and'),ref('conjunct','b'),ref('conjunct','c')),
    noun('c','Filter'),noun('line','pipe'))
  assert.deepEqual(arrow(ctx,2,1),link(1,2))
  assert.deepEqual(arrow(ctx,3,1),link(1,3))
  assert.deepEqual(ctx.notes[1].used,['from','to'])
})
test('full ordered syntax is fallback evidence, never another call or a new argument pointer',async()=>{
  const a=sentence(noun('a','Pump'),noun('b','Tank'))
  const b=sentence(rel('r','from','line','a'),noun('a','Pump'),rel('s','to','line','b'),noun('b','Tank'),noun('line','line'))
  const inputs=[]
  const model={async run(runtime,state,reading){
    inputs.push(reading)
    const ctx=requestScope(reading)
    if(inputs.length===1){
      assert.deepEqual(arrow(ctx,2,1),link(1,2))
      assert.equal(ctx.notes[0].source,'request')
      assert.deepEqual(ctx.notes[0].used,['to'])
      assert.deepEqual(ctx.notes[0].consumed,[])
      assert.deepEqual(ctx.notes[0].requestOffsets,[4])
    }
    return {session:state,presentation:{text:''},calls:[],receipts:[],observations:[],decisions:1}
  }}
  installCircuits(model,()=>({parts:[[a],[b]],original:[{joins:[]}]}))
  await model.run({}, {index:0},[a,b])
  assert.deepEqual(inputs.map(x=>[...x]),[[a],[b]])
})
test('ambiguous, quoted and negated evidence cannot reverse the selected pair',()=>{
  const ctx=read(noun('a','Pump'),sign('ab','->'),noun('b','Tank'),sign('ba','->'),noun('a2','Pump'))
  assert.deepEqual(arrow(ctx,2,1),link(2,1))
  assert.equal(ctx.notes[0].decision,'hint')
  const quote=read(noun('a','Pump'),Object.assign(sign('mark','->'),{literal:'quote'}),noun('b','Tank'))
  assert.deepEqual(arrow(quote,2,1),link(2,1))
  const negative=read(noun('x','not'),noun('a','Pump'),rel('r','to','a','b'),noun('b','Tank'))
  assert.throws(()=>arrow(negative,2,1),e=>e.resolution?.decision==='ask')
})
test('active and passive clauses orient the same two chosen operands',()=>{
  const active=read(noun('a','Pump'),wire('v','syntax.clause',str('verb','feeds'),
    ref('subject','a'),ref('complement','b')),noun('b','Tank'))
  const passive=read(noun('b','Tank'),wire('v','syntax.clause',str('auxiliary','is'),str('verb','fed'),
    ref('subject','b')),rel('r','by','v','a'),noun('a','Pump'))
  for(const ctx of [active,passive])assert.deepEqual(arrow(ctx,2,1),link(1,2))
})
test('a title does not absorb a preceding relation or a group modifier',()=>{
  const name=ctx=>parameters(c,scene,'node',{name:'North Dock'},ctx).name
  assert.equal(name(read(rel('r','Once','s','a'),noun('a','the','North','Dock'))),'North Dock')
  assert.equal(name(read(rel('r','to','s','a'),noun('a','both','North','Dock'))),'North Dock')
  assert.equal(name(read(Object.assign(noun('a','both North Dock'),{literal:'quote'}))),'both North Dock')
})
