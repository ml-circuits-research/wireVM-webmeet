// Full unweighted editor transactions. Only fabricated typed readings from
// labels in the training plans enter the fixture. No policy or reader runs.
import assert from 'node:assert/strict'
import test,{after} from 'node:test'
import {openModel} from '../../../models/common/release.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {str,wire} from '../../../wireVMTools/common/wires.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {fixtures} from './menu.mjs'
import {dataset,install} from './runtime.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
after(async()=>{await runtime.lib.close()})
Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
Object.assign(runtime,{inputCondition:'input4',readReply:()=>{throw Error('Reader disabled')}})
const assets=fixtures()
const plain=await policy(runtime,'frozen')
const active=await install(await policy(runtime,'frozen'),assets)
const fresh=k=>'new.literal.'+k
const existing=k=>'literal.'+k
const link=(from,to)=>({type:'tool.draw-arrow',args:{from,to}})
const control=op=>({type:'tool.draw-'+op,args:{revision:'rev'}})
const board=(labels=[])=>start(initial(labels.map(x=>[x,'grey'])))
function reading(labels=['Tablet','Barge','Foundry']){
  const words=labels.map((v,i)=>wire('n'+i,'syntax.nominal',str('head',v)))
  words.sourceOrder=labels.map((value,i)=>({first:i,last:i,value,wires:[words[i].id],boundary:i>0}))
  return [words]
}
async function apply(state,calls,words=reading()){
  const tx=request(active,state,words),old=structuredClone(state.scene)
  let n=0
  const result=await tx.predict({begin:()=>enc=>{
    const call=calls[n++]??null
    const targets=wireTarget(active.lib.config,enc,call)
    if(call)assert.deepEqual(Object.values(call.args),targets.slice(2).filter(i=>i>=0).map(i=>enc.handles[i]))
    return structuredClone(call)
  }})
  assert.deepEqual(state.scene,old)
  assert.equal(result.decisions,calls.length+1)
  return result
}

test('only the selected extension exposes the appended alias pointers',async()=>{
  const a=request(plain,board(),reading()),b=request(active,board(),reading())
  assert(!plain.host.relation)
  assert.equal(active.lib.config.dataset,dataset)
  assert.equal(plain.lib.config.dataset,assets.baseline.dataset)
  assert.deepEqual(a.enc.handles.slice(0,-1),b.enc.handles.slice(0,-4))
  assert.deepEqual(b.enc.handles.slice(-4,-1),['Barge','Foundry','Tablet'].map(fresh))
  assert.throws(()=>wireTarget(plain.lib.config,a.enc,link(fresh('Tablet'),fresh('Barge'))))
  assert.throws(()=>wireTarget(active.lib.config,b.enc,{type:'tool.draw-node',args:{name:fresh('Tablet')}}))
  await assert.rejects(install(active,assets))
})

test('a multi-link program, its committed undo and redo preserve identities',async()=>{
  const original=board()
  const r=await apply(original,[link(fresh('Barge'),fresh('Tablet')),link('obj2',fresh('Foundry'))])
  assert(!r.error&&!r.partial,r.error)
  assert.deepEqual(r.receipts.map(v=>v.resolution.created),[['obj1','obj2'],['obj4']])
  assert.deepEqual(r.receipts.map(v=>v.resolution.resolved),[{from:'obj2',to:'obj1'},{from:'obj2',to:'obj4'}])
  assert.equal(r.session.scene.revision,5)
  assert.equal(r.session.focus,'obj5')
  assert.equal(r.session.back.length,1)
  const undo=await apply(r.session,[control('undo')])
  assert(!undo.error&&!undo.partial,undo.error)
  assert.deepEqual(undo.session.scene,{...original.scene,revision:6,serial:r.session.scene.serial})
  assert.equal(undo.session.focus,original.focus)
  const redo=await apply(undo.session,[control('redo')])
  assert(!redo.error&&!redo.partial,redo.error)
  assert.deepEqual(redo.session.scene,{...r.session.scene,revision:7})
  assert.equal(redo.session.focus,r.session.focus)
})

test('an unresolved existing name blocks the whole relation and exposes the failure',async()=>{
  const original=board(['Foundry'])
  const r=await apply(original,[link(existing('Tablet'),fresh('Barge'))])
  assert(r.error&&r.receipts[0].issue)
  const note=r.receipts[0].resolution
  assert.equal(note.decision,'ask')
  assert.deepEqual(note.created,[])
  assert.equal(note.endpoints.from.result.status,'missing')
  assert.deepEqual(r.session.scene,original.scene)
  assert.equal(r.session.back.length,0)
  assert(!r.observations.some(w=>w.type==='draw.node'||w.type==='draw.edge'))
})

test('a previous lookup failure cannot be changed into a creation',async()=>{
  const original=board()
  const r=await apply(original,[{type:'tool.draw-find',args:{query:existing('Tablet')}},
    link(fresh('Tablet'),fresh('Barge'))])
  assert.equal(r.receipts[0].status,'missing')
  const failed=r.receipts[1]
  assert(failed.issue&&failed.resolution)
  assert.equal(failed.resolution.decision,'ask')
  assert(failed.resolution.blockedBy)
  assert.deepEqual(failed.resolution.created,[])
  assert.deepEqual(r.session.scene,original.scene)
  assert.equal(r.session.back.length,0)
})
