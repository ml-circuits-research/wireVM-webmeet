import assert from 'node:assert/strict'
import test from 'node:test'
import {handle} from '../../../wireVMTools/common/wires.mjs'
import {sourceValues} from '../../../wireVMTools/common/source-order.mjs'
import {literalSpans} from './literals.mjs'

const id=value=>'literal.'+handle(value)
function sentence(...tokens){
  const rows=tokens.map((_,i)=>({id:'n'+i,type:'syntax.nominal',slots:[]}))
  rows.sourceOrder=tokens.map((t,i)=>({first:i,last:i,wires:['n'+i],...(typeof t==='string'?{value:t}:t)}))
  return rows
}

test('the live ID, casing, Unicode and repeated intervals survive',()=>{
  const a=sentence('Dock','Târgu','dock','Dock','Târgu','a_b')
  const values=new Set([...sourceValues([a],new Map()).keys()].map(id))
  const full=literalSpans([a])
  assert.equal(full.length,6)
  assert.deepEqual(new Set(full.spans.keys()),values)
  assert.deepEqual(full.spans.get(id('Dock')),[[0,1],[3,4]])
  assert.deepEqual(full.spans.get(id('dock')),[[2,3]])
  assert.deepEqual(full.spans.get(id('Dock Târgu')),[[0,2],[3,5]])
  assert.deepEqual(full.spans.get(id('a_b')),[[5,6]])
  const selected=literalSpans([a],new Set([id('Dock'),id('Târgu dock')]))
  assert.equal(selected.length,6)
  assert.deepEqual([...selected.spans],Array.from(full.spans).filter(([k])=>selected.spans.has(k)))
})

test('quoted names occupy one SOP position and symbols form strict boundaries',()=>{
  const a=sentence({value:'Copper Mountain',literal:true},{value:'→',symbol:true},'Island')
  a.sourceOrder[0].last=1
  const {length,spans}=literalSpans([a])
  assert.equal(length,3)
  assert.deepEqual(spans.get(id('Copper Mountain')),[[0,1]])
  assert.equal(spans.has(id('Mountain')),false)
  assert.equal(spans.has(id('Copper Mountain →')),false)
  assert.equal(spans.has(id('→ Island')),false)
  assert.deepEqual(spans.get(id('→')),[[1,2]])
})

test('separate sentences and boundary flags never produce joined spans',()=>{
  const a=sentence('Gate',{value:'Bay',boundary:true})
  const b=sentence('Gate','Bay')
  const {length,spans}=literalSpans([a,b])
  assert.equal(length,4)
  assert.deepEqual(spans.get(id('Gate Bay')),[[2,4]])
  assert.deepEqual(spans.get(id('Gate')),[[0,1],[2,3]])
  assert.equal(spans.has(id('Bay Gate')),false)
})

test('unavailable input is explicit and cannot move subsequent positions',()=>{
  for(const group of [null,[],[[]],[sentence('A'),{},sentence('B')],[sentence(),sentence('C')]]){
    assert.deepEqual(literalSpans(group),{length:0,spans:new Map()})
  }
})
