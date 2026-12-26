// Version 19 of execution: one call draws the arrows between a node and every node of a row, and reverses a row of
// arrows. Executor contract only: the calls in this file are fixtures and receive no policy credit.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {executions} from '../../models/common/editor-execution.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {initial,start,add,nodes} from '../../wireVMTools/diagram/scene.mjs'
import {wire,str} from '../../wireVMTools/common/wires.mjs'

async function open(version){
  const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
  Object.assign(runtime.host,structuredClone(executions[version].host),{partialResults:true})
  runtime.host.extensions=true
  runtime.host.setTargets=executions[version].setTargets
  return {runtime,active:await policy(runtime,'frozen')}
}
const now=await open(19),before=await open(18)
after(async()=>{await now.runtime.lib.close();await before.runtime.lib.close()})
function board(two){
  const empty=initial([['Kiln','red'],['Crating','red'],['Broker','blue'],['Mill','grey']]),id=label=>nodes(empty).find(o=>o.label===label).id
  let [scene]=add(empty,'edge','',{start:id('Kiln'),end:id('Crating')})
  if(two)[scene]=add(scene,'edge','',{start:id('Mill'),end:id('Broker')})
  return {state:start(scene),id,name:k=>scene.objects.find(o=>o.id===k).label}
}
// Every word stands in the order of the message, and each phrase is one nominal.
const reading=phrases=>{
  const rows=phrases.map((v,i)=>wire('n'+i,'syntax.nominal',...v.split(' ').map((w,k,all)=>str(k===all.length-1?'head':'dependent',w))))
  rows.sourceOrder=phrases.flatMap((v,i)=>v.split(' ').map(value=>({value,wires:['n'+i]}))).map((x,i)=>({...x,first:i,last:i}))
  return [rows]
}
const arrows=(s,name)=>s.scene.objects.filter(o=>o.kind==='edge').map(o=>name(o.start)+'>'+name(o.end)).sort()
async function run({active},state,said,steps){
  let k=0
  const tx=request(active,state,said)
  // The row is the wire that the lookup gave.
  return tx.predict({begin:enc=>()=>{const s=steps[k++];return s?typeof s==='function'?s(enc):s:null}})
}
const find=text=>({type:'tool.draw-find',args:{query:'literal.'+text.replaceAll(' ','_20')}})
test('one call draws an arrow to all the others, and leaves the one that is there',async()=>{
  const {state,id,name}=board(),said=reading(['Kiln','all the others'])
  const r=await run(now,state,said,[find('all the others'),{type:'tool.draw-arrow',args:{from:id('Kiln'),to:'d2'}}])
  assert.equal(r.error,undefined,r.error)
  assert.deepEqual(arrows(r.session,name),['Kiln>Broker','Kiln>Crating','Kiln>Mill'])
  assert.match(JSON.stringify(r.receipts.at(-1)),/I drew 2 arrows from “Kiln”\./)
})
test('"everything" may hold the node at the other end',async()=>{
  const {state,id,name}=board(),said=reading(['everything','Mill'])
  const r=await run(now,state,said,[find('everything'),{type:'tool.draw-arrow',args:{from:'d2',to:id('Mill')}}])
  assert.equal(r.error,undefined,r.error)
  assert.deepEqual(arrows(r.session,name),['Broker>Mill','Crating>Mill','Kiln>Crating','Kiln>Mill'])
})
test('a row of arrows is reversed by one call',async()=>{
  const {state,name}=board(true),said=reading(['all the arrows'])
  const r=await run(now,state,said,[find('all the arrows'),{type:'tool.draw-reverse',args:{edge:'d2'}}])
  assert.equal(r.error,undefined,r.error)
  assert.deepEqual(arrows(r.session,name),['Broker>Mill','Crating>Kiln'])
  assert.match(JSON.stringify(r.receipts.at(-1)),/I reversed all 2 arrows\./)
})
test('version 18 takes no row at the end of an arrow',async()=>{
  const {state,id,name}=board(),said=reading(['Kiln','all the others'])
  const r=await run(before,state,said,[find('all the others'),{type:'tool.draw-arrow',args:{from:id('Kiln'),to:'d2'}}])
  assert.match(JSON.stringify(r.receipts.at(-1)),/eference/)
  assert.deepEqual(arrows(r.session??state,name),['Kiln>Crating'])
})
