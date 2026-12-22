import test from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from './fixture.mjs'
import {all,get,perception,wire,str,ref} from '../../wireVMTools/common/wires.mjs'

const base=runtime.host
const extended={...base,valueProjection:'connected-nominals-v2'}
const noun=(id,head)=>wire(id,'syntax.nominal',str('head',head))
const link=(id,from,marker,to)=>wire(id,'syntax.relation',ref('from',from),str('marker',marker),ref('to',to))
const tree=[wire('a','syntax.clause',ref('complement','n'),str('modifier','wavy')),noun('n','cedar'),
  link('b','a','near','p'),noun('p','pine'),link('c','a','beyond','q'),noun('q','fir')]
const input=(words,config=extended)=>perception(config,words,1)
const offered=items=>new Map(items.filter(w=>w.type==='vm.value').map(w=>[get(w,'text'),w]))
test('the experimental projection keeps all prior literals and offers connected siblings with evidence',()=>{
  const prior=input([tree],base),now=input([tree])
  const values=offered(now)
  for(const [text,value] of offered(prior))assert.deepEqual(values.get(text),value)
  for(const v of ['cedar near pine beyond fir','cedar wavy near pine beyond fir']){
    assert(!offered(prior).has(v))
    const proof=now.find(w=>w.id===get(values.get(v),'source'))
    assert.equal(proof.type,'vm.evidence')
    const members=all(proof,'source')
    assert(members.includes('u0.b')&&members.includes('u0.c'))
    assert(members.every(id=>now.some(w=>w.id===id&&w.type.startsWith('syntax.'))))
  }
  assert.equal(new Set(now.map(w=>w.id)).size,now.length)
})
test('no extra span bridges disjoint clauses, negated relations or sentences',()=>{
  const split=[tree.slice(0,4),[wire('a','syntax.clause'),...tree.slice(4)]]
  const negated=structuredClone(tree)
  negated[4].slots.push(str('negation','not'))
  const other=structuredClone(tree)
  other[4]=link('c','d','beyond','q')
  other.push(wire('d','syntax.clause'))
  for(const reading of [split,[negated],[other]]){
    const offeredNow=offered(input(reading))
    assert(!offeredNow.has('cedar near pine beyond fir'))
    assert(!offeredNow.has('cedar wavy near pine beyond fir'))
  }
})
