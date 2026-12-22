// The projection can only offer lexical evidence. No expected action is part of its input.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runtime} from './fixture.mjs'
import {get,perception} from '../../wireVMTools/common/wires.mjs'
import {sentences} from '../../models/common/training/translate.mjs'
const path=new URL('../../../soplang-nlu/tests/fixtures/webmeet/',import.meta.url)
const load=p=>JSON.parse(readFileSync(new URL(p+'.json',path)))
const control=load('signs-before'),trace=load('source-order')
const config={...runtime.host,nominalSpans:true,sourceOrder:true}
const values=(i)=>{
  const {sop}=control.rows[i]
  return perception(config,sentences(sop,trace.rows[i].sourceOrder),1).filter(w=>w.type==='vm.value').map(w=>get(w,'text'))
}
test('operators and quoted titles keep their spelling in the portable copy domain',()=>{
  assert.equal(control.cases,trace.cases)
  for(const [i,r] of control.rows.entries()){
    const offered=values(i)
    for(const term of r.values)assert(offered.includes(term),r.text+' / '+term)
    assert.equal(new Set(offered).size,offered.length)
  }
})
test('a connected pair of wires cannot supply a phrase that skips a word',()=>{
  const s='@c syntax.clause form=imperative verb="Switch" modifier="later" complement=$a\n@a syntax.nominal head="Hall"\n@r syntax.relation marker="to" from=$c to=$b\n@b syntax.nominal head="Station"'
  const order=['Switch','Hall','later','to','Station'].map((value,i)=>({value,wires:[['c','a','c','r','b'][i]],first:i,last:i}))
  const offered=perception(config,sentences(s,order),1).map(w=>get(w,'text'))
  assert(!offered.includes('Hall to Station'))
  assert(offered.includes('Hall')&&offered.includes('Station'))
  assert.throws(()=>perception(config,sentences(s),1),/Missing syntax source coordinates/)
  assert.throws(()=>perception(config,sentences(s,order.slice(1)),1),/Invalid syntax source coordinates/)
})
