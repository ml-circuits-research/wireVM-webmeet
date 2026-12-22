// All fixtures use typed wires. No natural language routing or model inference.
import assert from 'node:assert/strict'
import {after,test} from 'node:test'
import {openModel} from '../../../models/common/release.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {wire,str,handle} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {policy} from '../arms.mjs'
import {connected} from '../connect87/relabel.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
after(()=>runtime.lib.close())
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,
  partialResults:true,endpointHints:true,composeKnowledge:true})
const active=exchangeProjection(await policy(runtime,'frozen'),'input4',()=>assert.fail('unexpected reader'))
const state=start(initial([['Jade','blue'],['Plum','orange'],['Frost','blue']]))
const value=x=>'literal.'+handle(x)
const find=name=>({type:'tool.draw-find',args:{query:value(name)}})
const arrow=(from,to)=>({type:'tool.draw-arrow',args:{from,to}})
function input(...values){
  const rows=values.map((v,i)=>wire('w'+i,'syntax.nominal',str('head',v)))
  rows.sourceOrder=values.map((value,i)=>({value,wires:[rows[i].id],first:i,last:i,boundary:i>0}))
  return [rows]
}
async function execute(session,syntax,calls){
  const tx=request(active,session,syntax),targets=[]
  for(const call of calls){
    targets.push(wireTarget(active.lib.config,tx.enc,call))
    await tx.step(call)
  }
  targets.push(wireTarget(active.lib.config,tx.enc,null))
  return {enc:tx.enc,targets,...tx.finish(),observations:tx.observations,calls}
}
const syntax=input('Jade','Frost','Plum','blue')
const old=arrow('obj3','obj1')
for(const [from,to,lookups] of [
  ['obj3','obj1',[]],
  ['obj3',value('Jade'),[find('Jade')]],
  [value('Frost'),'obj1',[find('Frost')]],
  [value('Frost'),value('Jade'),[find('Jade'),find('Frost')]]
]){
  test('same result for '+from+' to '+to,async()=>{
    const calls=lookups.concat(old)
    const original=await execute(state,syntax,calls)
    const operation=arrow(from,to)
    const direct=await execute(state,syntax,[operation])
    assert.deepEqual(original.session.scene,direct.session.scene)
    const converted=await connected(active,state,syntax,calls,original,execute)
    assert.deepEqual(converted.calls,[operation],JSON.stringify(converted.audit))
    assert.equal(converted.targets.length,2)
    assert.equal(converted.targets.at(-1)[1],0)
    assert.equal(converted.audit.changes[0]?.removed??0,lookups.length)
    assert.deepEqual(converted.session.scene,direct.session.scene)
  })
}
test('mixed and reversed calls keep edge order and renumber subsequent receipts',async()=>{
  const calls=[find('Plum'),arrow('obj2','obj1'),find('Jade'),find('Frost'),old]
  const result=await connected(active,state,syntax,calls,await execute(state,syntax,calls),execute)
  assert.deepEqual(result.calls,[arrow(value('Plum'),'obj1'),arrow(value('Frost'),value('Jade'))])
  assert.equal(result.session.focus,'obj5')
})
test('no public value, no ambiguous pointer and no guessed replacement',async()=>{
  const tx=request(active,state,syntax)
  const palette=active.lib.config.public.find(w=>w.type==='vm.value').id
  assert.throws(()=>wireTarget(active.lib.config,tx.enc,arrow('obj3',palette)),/Unreachable pointer/)
  await assert.rejects(tx.step(arrow('obj3',palette)),/Missing or incompatible reference/)
  await assert.rejects(execute(state,syntax,[arrow('obj2',value('blue'))]),/Where should the arrow end/)
  const calls=[find('blue'),old]
  const result=await connected(active,state,syntax,calls,await execute(state,syntax,calls),execute)
  assert.deepEqual(result.calls,calls)
  assert.equal(result.audit.reasons['nonunique lookup'],1)
})
