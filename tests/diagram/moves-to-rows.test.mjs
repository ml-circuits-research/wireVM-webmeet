// Version 20 of execution: one call moves, shifts, places or copies every node of a row. Executor contract only: the
// calls in this file are fixtures and receive no policy credit.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {executions} from '../../models/common/editor-execution.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {initial,start,nodes} from '../../wireVMTools/diagram/scene.mjs'
import {wire,str} from '../../wireVMTools/common/wires.mjs'

async function open(version){
  const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
  Object.assign(runtime.host,structuredClone(executions[version].host),{partialResults:true})
  runtime.host.extensions=true
  runtime.host.setTargets=executions[version].setTargets
  return {runtime,active:await policy(runtime,'frozen')}
}
const now=await open(20),before=await open(19)
after(async()=>{await now.runtime.lib.close();await before.runtime.lib.close()})
// Kiln, Crating, Broker and Mill in a row, 320 apart.
const scene=initial([['Kiln','red'],['Crating','red'],['Broker','blue'],['Mill','grey']]),state=start(scene)
const id=label=>nodes(scene).find(o=>o.label===label).id
const reading=phrases=>{
  const rows=phrases.map((v,i)=>wire('n'+i,'syntax.nominal',...v.split(' ').map((w,k,all)=>str(k===all.length-1?'head':'dependent',w))))
  rows.sourceOrder=phrases.flatMap((v,i)=>v.split(' ').map(value=>({value,wires:['n'+i]}))).map((x,i)=>({...x,first:i,last:i}))
  return [rows]
}
async function run({active},said,steps){
  let k=0
  const r=await request(active,state,said).predict({begin:()=>()=>steps[k++]??null})
  if(process.env.SHOW)console.error(JSON.stringify([r.error,r.receipts?.at(-1),at(r)]).slice(0,700))
  return r
}
const find=text=>({type:'tool.draw-find',args:{query:'literal.'+text.replaceAll(' ','_20')}})
const at=r=>Object.fromEntries(r.session.scene.objects.filter(o=>o.kind==='node').map(o=>[o.label,[o.x,o.y]]))
const was=at({session:state}),step=320
test('nodes moved together keep their places among themselves',async()=>{
  const r=await run(now,reading(['the red ones']),[find('the red ones'),{type:'tool.draw-move',args:{target:'d2',position:'p.top'}}])
  assert.equal(r.error,undefined,r.error)
  assert.deepEqual(at(r),{...was,Kiln:[was.Kiln[0],was.Kiln[1]-step],Crating:[was.Crating[0],was.Crating[1]-step]})
  assert.match(JSON.stringify(r.receipts.at(-1)),/I moved 2 nodes\./)
})
test('a direction takes them past the nodes that stay',async()=>{
  const r=await run(now,reading(['the red ones']),[find('the red ones'),{type:'tool.draw-move',args:{target:'d2',position:'p.right'}}])
  assert.equal(r.error,undefined,r.error)
  assert.deepEqual(at(r),{...was,Kiln:[was.Kiln[0]+4*step,was.Kiln[1]],Crating:[was.Crating[0]+4*step,was.Crating[1]]})
})
test('a distance is the same for each',async()=>{
  const r=await run(now,reading(['everything','40']),[find('everything'),{type:'tool.draw-shift',args:{target:'d2',direction:'p.left',distance:'literal.40'}}])
  assert.equal(r.error,undefined,r.error)
  assert.deepEqual(at(r),Object.fromEntries(Object.entries(was).map(([k,[x,y]])=>[k,[x-40,y]])))
  assert.match(JSON.stringify(r.receipts.at(-1)),/I moved all 4 nodes\./)
})
test('nodes placed by another stand one after the other on that side',async()=>{
  const r=await run(now,reading(['the red ones','Mill']),[find('the red ones'),{type:'tool.draw-place',args:{target:'d2',relation:'p.below',anchor:id('Mill')}}])
  assert.equal(r.error,undefined,r.error)
  const [x,y]=was.Mill
  assert.deepEqual(at(r),{...was,Kiln:[x,y+step],Crating:[x,y+2*step]})
})
test('each node of a row is copied',async()=>{
  const r=await run(now,reading(['the red ones']),[find('the red ones'),{type:'tool.draw-copy',args:{target:'d2'}}])
  assert.equal(r.error,undefined,r.error)
  assert.equal(Object.keys(at(r)).length,6)
  assert.match(JSON.stringify(r.receipts.at(-1)),/I copied 2 nodes\./)
})
test('version 19 moves one node a call',async()=>{
  const r=await run(before,reading(['the red ones']),[find('the red ones'),{type:'tool.draw-move',args:{target:'d2',position:'p.top'}}])
  assert.match(JSON.stringify(r.receipts.at(-1)),/eference/)
  assert.deepEqual(at({session:r.session??state}),was)
})
