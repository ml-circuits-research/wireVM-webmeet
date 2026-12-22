// Typed offline fixtures. No policy weights, language reader or visitor text.
// Run through pworker from wireVM-webmeet with
// node --test tools/simulation/connect87/relabel.test.mjs
import assert from 'node:assert/strict'
import {after,test} from 'node:test'
import {openModel} from '../../../models/common/release.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {wire,str,handle} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {policy} from '../arms.mjs'
import {connected} from './relabel.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
after(()=>runtime.lib.close())
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,
  partialResults:true,connectHints:true,composeKnowledge:true})
const active=exchangeProjection(await policy(runtime,'frozen'),'input4',()=>assert.fail('unexpected reader'))
const state=start(initial([['Birch','blue'],['Slate','orange'],['Amble','blue']]))
const literal=x=>'literal.'+handle(x)
const find=query=>({type:'tool.draw-find',args:{query:literal(query)}})
const arrow=(from,to)=>({type:'tool.draw-arrow',args:{from,to}})
const connect=(from,to)=>({type:'tool.draw-connect',args:{from:literal(from),to:literal(to)}})
const first=[find('Birch'),find('Slate'),arrow('obj2','obj1')]
const second=[find('Birch'),find('Amble'),arrow('obj1','obj3')]
function input(...values){
  const rows=values.map((v,i)=>wire('w'+i,'syntax.nominal',str('head',v)))
  rows.sourceOrder=values.map((value,i)=>({value,wires:[rows[i].id],first:i,last:i,boundary:i>0}))
  return [rows]
}
async function execute(s,syntax,calls){
  const tx=request(active,s,syntax),targets=[]
  for(const call of calls){
    targets.push(wireTarget(active.lib.config,tx.enc,call))
    await tx.step(call)
  }
  targets.push(wireTarget(active.lib.config,tx.enc,null))
  return {enc:tx.enc,targets,...tx.finish(),observations:tx.observations,calls}
}
async function convert(calls,syntax,run=execute){
  const copy=structuredClone(calls)
  const before=await execute(state,syntax,calls)
  const result=await connected(active,state,syntax,calls,before,run)
  assert.deepEqual(calls,copy)
  assert.deepEqual(result.session.scene,before.session.scene)
  assert.equal(result.session.focus,before.session.focus)
  assert.equal(result.response,before.response)
  assert.equal(result.targets.length,result.calls.length+1)
  assert.equal(result.targets.at(-1)[1],0)
  assert.equal(state.scene.objects.length,3)
  return result
}
test('ordered literals preserve reversed lookup order, two edits and STOP',async()=>{
  const result=await convert([...first,...second],input('Birch','Slate','Amble'))
  assert.deepEqual(result.audit.reasons,{})
  assert.deepEqual(result.calls,[connect('Slate','Birch'),connect('Birch','Amble')])
  assert.deepEqual(result.audit.changes.map(c=>c.step),[2,5])
  assert.equal(result.session.focus,'obj5')
  assert.equal(result.session.scene.revision,2)
  assert(!active.host.segmentValues)
})
test('ambiguous, unrelated, missing or identical producers stay intact',async()=>{
  for(const [calls,why] of [
    [[find('blue'),find('Slate'),arrow('obj1','obj2')],'nonunique lookup'],
    [[find('Birch'),find('Slate'),arrow('obj1','obj3')],'unrelated lookup pair'],
    [[arrow('obj1','obj2')],'no adjacent pair'],
    [[find('Birch'),find('Birch'),arrow('obj1','obj2')],'same lookup object']
  ]){
    const row=await convert(calls,input('Birch','Slate','Amble','blue'))
    assert.equal(row.audit.reasons[why],1,JSON.stringify(row.audit))
    assert.deepEqual(row.calls,calls)
    assert.equal(row.audit.labels,row.audit.originalLabels)
  }
})
test('preserve typed selection, board owners, and group name after shortening',async()=>{
  const syntax=input('Slate','Birch','Bundle')
  const pair={type:'tool.draw-pair',args:{first:'obj1',second:'obj3'}}
  const tx=request(active,state,syntax)
  for(const step of [...first,pair])await tx.step(step)
  const members=tx.observations.find(o=>o.type==='draw.selection').id
  const group={type:'tool.draw-group',args:{members,name:literal('Bundle')}}
  const result=await convert([...first,pair,group],syntax)
  assert.deepEqual(result.audit.reasons,{})
  const id=result.observations.find(o=>o.type==='draw.selection').id
  assert.notEqual(id,members)
  assert.deepEqual(result.calls,[connect('Slate','Birch'),pair,{...group,args:{...group.args,members:id}}])
  assert.deepEqual(result.audit.patched,[{step:4,slot:'members',old:members,id}])
})
test('remap the batch from its knowledge producer, preserving its evidence',async()=>{
  const fact={type:'tool.knowledge-find',args:{query:literal('France'),source:'knowledge.places'}}
  const answer={type:'tool.knowledge-get',args:{batch:'batch.t4',field:'kb.capital',direction:'direction.out'}}
  const result=await convert([...first,fact,answer],input('Birch','Slate','France'))
  assert.deepEqual(result.audit.reasons,{})
  assert.deepEqual(result.calls,[connect('Slate','Birch'),fact,{...answer,args:{...answer.args,batch:'batch.t2'}}])
  assert.deepEqual(result.audit.patched,[{step:4,slot:'batch',old:'batch.t4',id:'batch.t2'}])
  assert.match(result.response,/Paris/)
})
test('a failed final focus check preserves that triple and keeps an independent edit',async()=>{
  const result=await convert([...first,...second],input('Birch','Slate','Amble'),async(...args)=>{
    const row=await execute(...args)
    if(row.calls.at(-1).type!=='tool.draw-connect')return row
    return {...row,session:{...row.session,focus:'obj3'}}
  })
  assert.deepEqual(result.calls,[connect('Slate','Birch'),...second])
  assert.deepEqual(result.audit.changes.map(c=>c.step),[2])
  assert.equal(result.audit.reasons['changed focus'],2)
})
