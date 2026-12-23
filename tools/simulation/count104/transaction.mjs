// Offline teacher forcing. The planned operations and argument roles precede
// authorship. These checks bind them to the real reader's current graph only.
import assert from 'node:assert/strict'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {initial} from '../../../wireVMTools/diagram/scene.mjs'
import {digest,literal} from '../backward31/core.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {dataset} from '../quantity100/runtime.mjs'

const why=err=>String(err.message).split('\n')[0].slice(0,220)
const lower=s=>s.normalize('NFC').toLowerCase()
const same=(a,b,exact)=>exact?a===b:lower(a)===lower(b)

// Only compare predeclared surfaces to consecutive source-order entries supplied
// by soplang-nlu. No rule decides what an utterance wants or fills a missing step.
export function alignment(order,expected){
  const items=expected.map(m=>{
    const exact=m.role==='numeric-name'||m.role==='other-name'||m.role==='present'
    const matches=[]
    for(let start=0;start<order.length;start++){
      let text=''
      for(let end=start;end<order.length;end++){
        if(end>start&&(order[end].boundary||order[end].symbol))break
        text+=(end===start?'':' ')+order[end].value
        if(same(text,m.surface,exact))matches.push({start,end})
        if(text.length>=m.surface.length)break
      }
    }
    return {role:m.role,goal:m.goal,matches}
  })
  function ordered(selected){
    let end=-1
    for(const m of selected){
      const next=m.matches.find(x=>x.start>end)
      if(!next)return false
      end=next.end
    }
    return true
  }
  return {items,complete:ordered(items),goals:ordered(items.filter(m=>m.goal!==null)),
    existing:items.filter(m=>m.role==='present').every(m=>m.matches.length>0)}
}

function byKey(object,template){
  const keys=Object.keys(template)
  assert.deepEqual(Object.keys(object).sort(),[...keys].sort(),'Unexpected state fields')
  return Object.fromEntries(keys.map(k=>[k,object[k]]))
}

// The isolated creation retains scene.add key order. readState serializes
// the same typed fields in world order. Preserve array order and every value.
export function witnessDigest(scene,prior){
  const normalized=byKey(scene,prior)
  normalized.layout=byKey(scene.layout,prior.layout)
  const sample=scene.objects.find(o=>o.kind==='node')
  const node=sample&&initial([[sample.label,sample.colour]]).objects[0]
  normalized.objects=scene.objects.map((o,i)=>byKey(o,prior.objects[i]??node))
  assert.deepEqual(normalized,scene)
  return digest(normalized)
}

export function bind(active,tx,sourceOrder,p,t){
  const config=active.lib.config
  assert.equal(config.dataset,dataset)
  const inputs=tx.inputWires
  const live=new Map(inputs.map(w=>[w.id,w]))
  assert.equal(live.size,inputs.length)
  const numbers=inputs.filter(w=>w.type==='vm.num')
  const projected=active.host.quantity.prepare(inputs.filter(w=>w.type!=='vm.num'))
  assert.deepEqual(numbers,projected.added,'Current numeric projection differs from active contract')
  assert.equal(projected.proofs.length,numbers.length)
  const {handles,types}=tx.enc
  if(numbers.length)assert.deepEqual(handles.slice(-1-numbers.length,-1),numbers.map(w=>w.id),
    'Current number positions must follow the live wires')
  function address(w){
    assert.equal(live.get(w.id),w)
    const at=handles.indexOf(w.id)
    assert(at>=config.public.length&&at<handles.length-1)
    assert.equal(handles.lastIndexOf(w.id),at)
    assert.equal(config.classes[types[at]],w.type)
    return at
  }
  t.numbers=numbers.map((w,i)=>{
    const q=projected.proofs[i]
    assert.equal(q.id,w.id)
    assert.equal(get(w,'of'),q.nominal)
    assert.equal(Number(get(w,'value')),q.quantity)
    const owner=live.get(q.nominal)
    assert.equal(owner?.type,'syntax.nominal')
    assert(all(live.get('user'),'member').includes(owner.id))
    const [role,kind,text]=owner.slots[q.slot]
    assert.equal(kind,'str')
    assert.equal(role,q.role)
    const spans=sourceOrder.flatMap((s,k)=>s.wires.some(id=>'u0.'+id===q.nominal)&&s.value===text?[k]:[])
    const intended=p.context.numbers.filter(n=>n.value===q.quantity&&n.form===q.source&&lower(n.text)===lower(text))
    return {pointer:w.id,address:address(w),proof:q,text,spans,plannedRoles:intended.map(n=>n.role)}
  })
  const principal=t.numbers.filter(n=>n.proof.quantity===p.context.value)
  const literals=inputs.filter(w=>w.type==='vm.value')
  const names=literals.filter(w=>lower(get(w,'text'))===lower(p.context.text))
  t.opportunity={quantities:principal.length,names:names.map(w=>w.id),
    both:principal.length===1&&names.length===1}
  const calls=t.calls=[],bindings=t.bindings=[]
  for(const [i,goal] of p.goals.entries()){
    const planned=p.trail[0].calls[i]
    if(goal.kind==='remark'){
      assert.deepEqual(planned,{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}})
      calls.push(structuredClone(planned))
      continue
    }
    assert.equal(planned.type,'tool.draw-node')
    let operand
    if(goal.kind==='count'){
      if(!principal.length)throw Error('Missing current count')
      if(principal.length!==1)throw Error('Repeated current count')
      const [num]=principal
      if(!same(num.text,goal.text,false)||num.proof.source!==goal.form)throw Error('Wrong count spelling')
      if(num.spans.length!==1)throw Error('Unresolved numeral source span')
      assert.equal(num.proof.quantity,goal.value)
      assert.deepEqual(num.plannedRoles,['quantity'])
      operand=live.get(num.pointer)
      const assigned=p.trail[0].proof.numbers.filter(n=>n.pointer===planned.args.name)
      assert.equal(assigned.length,1)
      assert.equal(assigned[0].value,num.proof.quantity)
      assert.equal(assigned[0].form,num.proof.source)
      assert.equal(assigned[0].goal,i)
      assert.equal(assigned[0].role,'quantity')
    }else{
      assert.equal(goal.kind,'name')
      const exact=literals.filter(w=>get(w,'text')===goal.label)
      if(!exact.length)throw Error('Missing exact name literal')
      if(exact.length!==1)throw Error('Duplicate exact name literal')
      operand=exact[0]
      assert.equal(operand.id,literal(goal.label))
      assert.equal(operand.id,planned.args.name)
    }
    const pointer=operand.id
    const pos=address(operand)
    bindings.push({goal:i,pointer,address:pos,type:operand.type,wire:operand})
    calls.push({type:planned.type,args:{name:pointer}})
  }
  return calls
}

function verifyReceipts(result,t,p){
  const {calls,bindings,numbers}=t
  assert.equal(result.receipts.length,calls.length)
  const index=new Map(result.observations.map(w=>[w.id,w]))
  assert.equal(index.size,result.observations.length)
  for(const [i,receipt] of result.receipts.entries()){
    const c=calls[i],goal=p.goals[i],expected=p.trail[0].proof.steps[i]
    assert(!receipt.issue)
    assert.equal(receipt.type,c.type)
    assert.equal(receipt.position,i+1)
    const output=receipt.rows.map(k=>index.get(k))
    const emitted=output.filter(w=>w.type===c.type)
    assert.equal(emitted.length,1)
    const [actual]=emitted
    for(const [slot,arg] of Object.entries(c.args))assert.equal(get(actual,slot),arg)
    if(goal.kind==='remark'){
      assert(!receipt.resolution)
      assert(!output.some(w=>w.type.startsWith('draw.')))
      continue
    }
    const [answer]=output.filter(w=>w.type==='draw.result')
    assert.equal(get(answer,'by'),actual.id)
    assert.equal(get(answer,'status'),'changed')
    assert.equal(digest(get(answer,'text')),expected.reply)
    assert.deepEqual(all(answer,'object'),expected.created)
    assert.deepEqual(output.filter(w=>w.type==='draw.node').map(w=>w.id),expected.created)
    const [revision]=output.filter(w=>w.type==='draw.revision')
    assert.equal(get(answer,'revision'),revision.id)
    assert.equal(Number(get(revision,'number')),expected.revision)
    assert.equal(get(output.find(w=>w.type==='draw.focus'),'object'),expected.focus)
    if(goal.kind==='count'){
      const hit=numbers.find(n=>n.pointer===bindings[i].pointer)
      const selected=receipt.resolution
      assert.equal(selected.pointer,hit.pointer)
      assert.equal(selected.form,'quantity')
      assert.deepEqual(selected.proof,hit.proof,'Count pointer on the committed receipt')
      assert.deepEqual(selected.created,expected.created)
      assert.equal(selected.revision,revision.id)
    }else assert(!receipt.resolution)
  }
}

export async function audit(active,read,p,say){
  const [expected]=p.trail
  const row={id:p.id,parent:p.family,program:p.key,fold:p.fold,kind:p.context.kind,say:say??null,
    goals:p.goals.length,whole:{},verified:{whole:false,mentions:false}}
  const t=row.whole
  let phase='author'
  try{
    if(typeof say!=='string'||!say.trim())throw Error('Missing authored message')
    if(say.includes('|||'))throw Error('Unexpected delimiters')
    phase='reader'
    const reading=row.reading={say,...await read(say)}
    const before=trainingSession(p.scene,p.focus)
    const tx=request(active,before,sentences(reading.syntax,reading.sourceOrder))
    verifyWorld(before,tx)
    const expectedStart=digest([tx.enc.features,tx.enc.handles])
    Object.assign(t,{expectedStart,context:tx.enc.context,targets:[]})
    const spans=row.mentions=alignment(reading.sourceOrder,p.context.mentions)
    row.verified.mentions=spans.complete
    phase='bindings'
    const calls=bind(active,tx,reading.sourceOrder,p,t)
    if(!spans.goals)throw Error('Goal surfaces absent or out of order')
    if(row.kind==='remark'&&!spans.existing)throw Error('Missing existing label in remark')
    phase='executor'
    let i=0
    const result=await tx.predict({begin:()=>enc=>{
      const call=calls[i++]??null
      const target=wireTarget(active.lib.config,enc,call)
      if(call?.type==='tool.draw-node'){
        const chosen=t.bindings[i-1]
        assert.equal(target[2],chosen.address)
        assert.equal(enc.handles[target[2]],chosen.wire.id)
        assert.equal(active.lib.config.classes[enc.types[target[2]]],chosen.wire.type)
      }
      t.targets.push(target)
      return structuredClone(call)
    }})
    t.receipts=result.receipts
    t.decisions=result.decisions
    if(result.error||result.partial||result.interrupted)throw Error(result.error||result.interrupted||'Partial edit')
    assert(!result.session.pending)
    assert.equal(result.decisions,calls.length+1)
    assert.equal(t.targets.length,result.decisions)
    assert.equal(t.targets.at(-1)[1],0)
    assert.deepEqual(result.calls,calls)
    phase='outcome'
    verifyReceipts(result,t,p)
    const session=result.session
    const changed=p.context.kind!=='remark'
    assert.equal(result.changed,changed)
    assert.equal(session.back.length,Number(changed))
    assert.equal(session.scene.revision,p.scene.revision+(changed?calls.length:0))
    assert.equal(session.focus,expected.focus)
    t.witnessEffect=witnessDigest(session.scene,p.scene)
    assert.equal(t.witnessEffect,expected.effect,'Complete witness outcome')
    const afterDigest=digest(session.scene)
    phase='reply'
    const done=await active.remember(result)
    const after=done.session,[exchange]=after.transcript
    assert(!done.interviewQuestion&&done.presentation.text&&done.replySyntax)
    assert.equal(after.transcript.length,1)
    assert(exchange.request.length&&exchange.reply.length)
    assert.equal(digest(after.scene),afterDigest)
    assert.equal(after.focus,expected.focus)
    t.result={...reading,scene:before.scene,focus:before.focus,expectedStart,calls,reply:done.presentation.text,
      replySyntax:done.replySyntax,afterDigest,exchange:digest(exchange)}
    t.verified=row.verified.whole=true
  }catch(e){
    row.phase=phase
    row.error=t.error=why(e)
    t.detail=String(e.message).slice(0,900)
  }
  return row
}
