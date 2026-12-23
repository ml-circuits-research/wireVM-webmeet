import test from 'node:test'
import assert from 'node:assert/strict'
import {wire,str,atom,ref,serialize} from '../../../wireVMTools/common/wires.mjs'
import {analyzePart} from './roles.mjs'
import {recover} from './events.mjs'
import {order,summarize} from './compare.mjs'

const named=(id,label)=>({id,label,origin:'initial'})
const sun=named('aa','Sun'),sea=named('bb','Sea')
const nominal=(id,name)=>wire(id,'syntax.nominal',str('head',name))
const n=nominal('n','Sun'),m=nominal('m','Sea')
const clause=(id,verb,...args)=>wire(id,'syntax.clause',atom('form','declarative'),str('verb',verb),...args)
const rel=(id,marker,from,to,...args)=>wire(id,'syntax.relation',str('marker',marker),
  ref('from',from),ref('to',to),...args)
const subj=id=>ref('subject',id),obj=id=>ref('complement',id)
function unit(...wires){
  const order=wires.flatMap(w=>w.slots.filter(s=>s[1]==='str').map(s=>({value:s[2],wires:[w.id]})))
  wires.sourceOrder=order.map((p,i)=>({...p,first:i,last:i}))
  return wires
}
function result(rows,pair=[sun,sea],whole=[rows]){
  const fn=analyzePart([rows],whole)
  const result=fn(pair),other=fn([...pair].reverse())
  for(const k of ['reason','local','whole','explicit','inclusive'])assert.deepEqual(result[k],other[k])
  return result
}

test('A destination mentioned first stays the destination, regardless of lookup order',()=>{
  const rows=unit(m,rel('r','to','v','m'),clause('v','run',obj('n')),n)
  const r=result(rows)
  assert.equal(r.reason,'explicit')
  assert.deepEqual(r.explicit,['aa','bb'])
  assert.equal(r.bindings[0].evidence[0].kind,'endRole')
})

test('Known predicate role, default subject and auxiliary plus by stay distinct',()=>{
  const terms=[subj('m'),obj('n')]
  const named=result(unit(m,clause('v','receives',...terms),n))
  assert.deepEqual(named.explicit,['aa','bb'])
  const ordinary=result(unit(m,clause('v','routes',...terms),n))
  assert.equal(ordinary.explicit,null)
  assert.deepEqual(ordinary.inclusive,['bb','aa'])
  const passive=result(unit(m,clause('v','routed',subj('m'),str('auxiliary','is')),rel('r','by','v','n'),n))
  assert.equal(passive.explicit,null)
  assert.deepEqual(passive.inclusive,['aa','bb'])
  assert.equal(passive.bindings[0].evidence[0].kind,'passiveProxy')
  const unmarked=result(unit(m,clause('v','routed',subj('m')),rel('r','by','v','n'),n))
  assert.equal(unmarked.inclusive,null)
})

test('From and to links without typed direction markers are insufficient',()=>{
  const r=result(unit(n,rel('r','at','n','m'),m))
  assert.equal(r.inclusive,null)
  assert.equal(r.reason,'noRole')
  const after=result(unit(n,rel('r','after','n','m'),m))
  assert.deepEqual(after.explicit,['bb','aa'])
})

test('One local clause can bind a repeated name, two clauses cannot',()=>{
  const v=clause('v','passes',subj('n'))
  const r=rel('r','to','v','m')
  const rows=unit(n,v,r,m,nominal('other','Sun'),clause('u','waits',subj('other')))
  assert.equal(result(rows).local,'repeat')
  assert.deepEqual(result(rows).explicit,['aa','bb'])
  const twice=unit(n,v,r,m,nominal('other','Sun'),clause('u','passes',subj('other')),rel('z','to','u','m'))
  const a=result(twice)
  assert.equal(a.reason,'multipleBindings')
  assert.equal(a.bindings.length,2)
  assert.equal(a.inclusive,null)
})

test('Do not bridge separate components or substitute an absent local name',()=>{
  const rows=unit(n,clause('v','waits',subj('n'))),next=unit(m,clause('u','calls',subj('m')))
  const r=result(rows,[sun,sea],[rows,next])
  assert.equal(r.reason,'absent')
  assert.equal(r.whole,'unique')
  const both=analyzePart([rows,next],[rows,next])([sun,sea])
  assert.equal(both.reason,'separate')
})

test('A coordinate match without a nominal, an alias and repeated IDs all abstain',()=>{
  const rows=unit(n,clause('v','Sea',subj('n')))
  assert.equal(result(rows).reason,'noNominal')
  assert.equal(result(rows,[sun,{...sea,origin:'duplicate'}]).reason,'alias')
  assert.equal(result(rows,[sun,sun]).reason,'sameId')
})

test('Reject competing directions, negation and ambiguous attachments',()=>{
  const v=clause('v','receives',subj('n'))
  const r=rel('r','to','v','m')
  assert.equal(result(unit(n,v,r,m)).reason,'conflict')
  const x=clause('v','sends',subj('n'),str('negation','not'))
  assert.equal(result(unit(n,x,r,m)).reason,'blocked')
  const y=rel('r','to','n','m',atom('attachment','ambiguous'))
  assert.equal(result(unit(n,y,m)).reason,'blocked')
})

test('Exact compound with shared nominal works, partially overlapping operands abstain',()=>{
  const a={...sun,label:'Sun Set'}
  const head=wire('n','syntax.nominal',str('dependent','Sun'),str('head','Set'))
  const rows=unit(head,rel('r','to','n','m'),m)
  assert.deepEqual(result(rows,[a,sea]).explicit,['aa','bb'])
  const overlap=result(rows,[a,named('other','Set')])
  assert.equal(overlap.reason,'overlap')
  assert.equal(overlap.inclusive,null)
})

test('Structural projection requires byte-equivalent source order wire coordinates',()=>{
  const rows=unit(n,clause('v','waits',subj('n')),m,clause('u','calls',subj('m')))
  const original={syntax:rows.map(serialize).join('\n'),sourceOrder:rows.sourceOrder}
  const parts=[[rows.sourceOrder.slice(0,2)],[rows.sourceOrder.slice(2).map((p,i)=>({...p,first:i,last:i}))]]
  assert.equal(recover(original,parts).parts.length,2)
  parts[1][0][0].wires=['x']
  assert.throws(()=>recover(original,parts))
})

test('No proposal, no observation and a changed pair stay distinct',()=>{
  const blank={events:[],n:2,group:'existingMulti',shared:false,uncertain:[],incomplete:[]}
  const summary=summarize([{...blank,observed:false,final:{status:'missingMessage'}},
    {...blank,observed:true,final:{status:'observed'}}])
  assert.equal(summary.turns.all.assigned,2)
  assert.equal(summary.turns.all.requested,4)
  assert.equal(summary.turns.all.requestedOnObserved,2)
  assert.equal(summary.turns.all.noProposal,1)
  assert.equal(order(['a','b'],['b','c']),'replaced')
  assert.equal(order(['a','b'],['b','a']),'swapped')
})
