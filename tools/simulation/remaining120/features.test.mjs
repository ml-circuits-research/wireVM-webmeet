import assert from 'node:assert/strict'
import test from 'node:test'
import {decode,describe,canonical} from './features.mjs'
import {alignment} from './alignment.mjs'

const host={book:{issue:{}},sourceOrder:true,nominalSpans:true,copyGroup:{
  type:'syntax.nominal',parts:'dependent',head:'head'}}
function sample(id,term,boundary=false){
  const sourceOrder=[{value:term,first:0,last:0,wires:[id],...boundary?{boundary}: {}}]
  return decode('@'+id+' syntax.nominal head='+JSON.stringify(term),sourceOrder)
}
const state=label=>({objects:[{kind:'node',label,id:'obj1'}],focus:'obj1',history:[]})

test('No lexical identity, raw action or future scene enters the feature blocks',()=>{
  // The probe initializes columns to zero before writing nonzero entries.
  const vector=(...args)=>{
    const sample=describe(...args)
    sample.features.match={onBoard:0,...sample.features.match}
    return sample
  }
  const first=vector(host,[sample('w','Quartz')],{...state('Quartz'),
    calls:[{type:'tool.draw-arrow'}],after:{objects:[]}})
  const renamed=vector(host,[sample('r','Siena')],state('Siena'))
  assert.deepEqual(first.features,renamed.features)
  assert(!JSON.stringify(first.features).includes('Quartz'))
  const different=vector(host,[sample('r','Siena')],state('Onyx'))
  assert.equal(renamed.features.match.onBoard,1)
  assert.equal(different.features.match.onBoard,0)
  assert.deepEqual(renamed.features.syntax,different.features.syntax)
  assert.deepEqual(renamed.features.world,different.features.world)
})

test('Renumbering is canonicalized and the first boundary flag stays observable',()=>{
  assert.deepEqual(canonical([sample('w','Quartz')]),canonical([sample('r','Quartz')]))
  assert.notDeepEqual(canonical([sample('w','Quartz')]),canonical([sample('r','Quartz',true)]))
})

test('A merged subgraph gets no surrogate piece labels',()=>{
  const a=sample('a','A'),b=sample('b','B')
  const both=Object.assign([...a,...b],{sourceOrder:[...a.sourceOrder,...b.sourceOrder]})
  const whole={reading:both,meta:{goals:2,id:'whole'}}
  const pieces=[a,b].map(reading=>({reading,meta:{}}))
  const only=()=>({parts:[[both]],original:[{units:[a,b]}]})
  const evidence=alignment(host,only,{whole,pieces})
  assert.equal(evidence.status,'missed')
  assert.equal(evidence.missed,1)
  assert.equal(whole.meta.runtime,'intact')
  assert(pieces.every(r=>!r.meta.projected))
})
