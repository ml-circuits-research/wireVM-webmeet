// Forced choices on the actual typed reader and editor. No learned drawing
// operation is scored. Counts are deliberately contrasted with name pointers.
import assert from 'node:assert/strict'
import {after,test} from 'node:test'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {control} from '../../../wireVMTools/common/vm.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {trainingSession} from '../live55/world.mjs'
import {aligned,readReply,close} from '../contrasts74/reader.mjs'
import {install} from './runtime.mjs'
import {fixtures} from './sources.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
Object.assign(runtime,{inputCondition:'input4',readReply})
const active=await install(await policy(runtime,'frozen'),await fixtures())
after(async()=>{await runtime.lib.close();await close()})

async function read(s,state=trainingSession()){
  const {syntax,sourceOrder}=await aligned(s)
  return request(active,state,sentences(syntax,sourceOrder))
}
function chosen(tx,type,n){
  const row=tx.inputWires.find(w=>w.type===type&&String(get(w,type==='vm.num'?'value':'text'))===String(n))
  assert(row,'Missing current '+type+' '+n)
  const index=tx.enc.handles.indexOf(row.id)
  assert(index>=0)
  assert.equal(active.lib.config.classes[tx.enc.types[index]],type)
  const call={type:'tool.draw-node',args:{name:row.id}}
  assert.equal(wireTarget(active.lib.config,tx.enc,call)[2],index)
  return call
}
async function run(tx,...calls){
  let i=0
  const result=await tx.predict({begin:()=>()=>calls[i++]??null})
  assert(!result.error,result.error)
  assert.equal(i,calls.length+1)
  assert.deepEqual(result.calls,calls)
  return result
}

test('the same current numeral can be a literal name or a counted creation',async()=>{
  const text='Add 5 nodes.'
  const a=await read(text)
  const named=await run(a,chosen(a,'vm.value',5))
  assert.deepEqual(named.session.scene.objects.map(o=>o.label),['5'])
  const b=await read(text)
  const n=chosen(b,'vm.num',5)
  const counted=await run(b,n)
  assert.equal(counted.session.scene.objects.length,5)
  assert.equal(counted.session.scene.revision,1)
  assert.equal(counted.session.back.length,1)
  const [receipt]=counted.receipts
  assert.equal(receipt.resolution.pointer,n.args.name)
  assert.equal(receipt.resolution.proof.quantity,5)
  assert.deepEqual(receipt.resolution.created,counted.session.scene.objects.map(o=>o.id))
  const restored=control(counted.session,'undo')
  assert.deepEqual(restored.scene.objects,[])
  const remembered=await active.remember(counted)
  assert(remembered.session.transcript[0].reply.length>0)
  const later=await read('Add a node called Data.',remembered.session)
  assert(later.enc.context.history>0)
  assert(!later.inputWires.some(w=>w.type==='vm.num'))
})

test('a word cardinal publishes handles which the same program can then use',async()=>{
  const tx=await read('Add three boxes.')
  const change={type:'tool.draw-set',args:{target:'obj2',property:'p.colour',value:'literal.blue'}}
  const text=await read('Add three boxes and colour the middle one blue.')
  const count=chosen(text,'vm.num',3)
  assert.equal(chosen(tx,'vm.num',3).type,count.type)
  const out=await run(text,count,change)
  assert.equal(out.session.scene.objects.length,3)
  assert.equal(out.session.scene.objects[1].colour,'blue')
  assert.equal(out.session.back.length,1)
  assert.equal(out.session.scene.revision,2)
  assert.equal(out.receipts.filter(r=>r.resolution?.form==='quantity').length,1)
})

test('a rejected count publishes no partial objects before a valid independent call',async()=>{
  const tx=await read('Add 99999 nodes and a box called Oak.')
  const huge=chosen(tx,'vm.num',99999),oak=chosen(tx,'vm.value','Oak')
  const out=await run(tx,huge,oak)
  assert.equal(out.receipts.length,2)
  assert(out.receipts[0].issue)
  assert.equal(out.receipts[1].issue,undefined)
  assert.deepEqual(out.session.scene.objects.map(o=>o.label),['Oak'])
  assert.equal(out.session.scene.revision,1)
  assert.equal(out.observations.filter(o=>o.type==='draw.node').length,1)
})
