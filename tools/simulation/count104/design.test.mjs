import assert from 'node:assert/strict'
import test from 'node:test'
import {themes} from '../pairs96/world.mjs'
import {inherited} from '../pairs96/roster.mjs'
import {fixtures} from '../quantity100/sources.mjs'
import {jointTeacher} from '../paths100/verify.mjs'
import {design,schedule,words} from './design.mjs'
import {prepare,witness,validatePlan} from './verify.mjs'

test('each writer receives all quantities and numeric names in distinct balanced packets',()=>{
  const classes=['count','name']
  for(let writer=0;writer<3;writer++){
    const specs=[]
    for(let p=writer;p<30;p+=3){
      const packet=schedule(p)
      assert.equal(packet.length,100)
      for(const kind of classes){
        const rows=packet.filter(s=>s.kind===kind)
        assert.equal(rows.length,40)
        assert.equal(rows.filter(s=>s.order!=='alone').length,20)
        assert.equal(rows.filter(s=>s.blank&&s.order!=='alone').length,10)
      }
      assert.equal(packet.filter(s=>s.kind==='remark'&&!s.blank).length,20)
      specs.push(...packet)
    }
    for(const k of classes){
      const rows=specs.filter(s=>s.kind===k)
      assert.equal(new Set(rows.map(s=>s.value)).size,100)
      assert.equal(rows.filter(s=>s.value<=12).length,312)
    }
  }
})

test('a complete packet and large controls reach the real typed executor',async()=>{
  const assets=await fixtures(),terms=words(assets.index)
  const skip=new Set(inherited().excludedParents)
  const pool=themes().pool.filter(t=>t.split==='train'&&!skip.has(t.family))
  const packet=schedule(0)
  assert.equal(terms.get(5),'five')
  assert.equal(terms.get(100),'hundred')
  for(const form of ['digit','word'])for(const kind of ['count','name'])
    packet.push({kind,value:100,form,order:'first',format:'prefix',blank:false})
  await jointTeacher(active=>{
    const teacher=prepare(active,assets)
    for(const [i,spec] of packet.entries()){
      const draft=design(spec,pool[i],i,0,terms)
      const p=witness(teacher,draft)
      assert(validatePlan(p))
      const proof=p.trail[0].proof
      assert.equal(proof.steps.flatMap(s=>s.created).length,(spec.kind==='remark'?0:spec.kind==='name'?1:spec.value)
        +Number(spec.order==='first'||spec.order==='last'))
      const pointer=proof.numbers.find(n=>n.role==='quantity')
      if(pointer){
        assert.equal(pointer.value,spec.value)
        const corrupted=structuredClone(p)
        corrupted.trail[0].calls[pointer.goal].args.name='literal.'+pointer.text
        assert.throws(()=>validatePlan(corrupted))
      }
    }
  })
})
