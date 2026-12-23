// Offline supervision. The assignment fixes every operation, name and endpoint
// before the visitor writes. Only the current SOP graph can supply a name.
import assert from 'node:assert/strict'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {literal,digest} from '../backward31/core.mjs'
import {teach} from '../clauses99/transaction.mjs'
import {validatePlan} from '../paths100/verify.mjs'

export function message(say){
  if(typeof say!=='string'||!say.trim())throw Error('Missing writer message')
  if(say.includes('|||'))throw Error('Unexpected goal separator')
  return say
}

export function namesFor(plan){
  assert.equal(plan.context.kind,'blank')
  assert(!plan.scene.objects.length&&!plan.scene.bars.length&&!plan.scene.serial&&!plan.scene.revision&&!plan.focus)
  assert(plan.goals.every(g=>g.kind==='introduce'||g.kind==='relation'))
  const ordered=plan.goals.flatMap(g=>g.create)
  const calls=plan.trail[0].calls
  assert.equal(new Set(ordered).size,ordered.length)
  assert(ordered.length>=2&&ordered.every(s=>typeof s==='string'&&s))
  assert(calls.every(c=>['tool.draw-node','tool.draw-arrow','tool.draw-set'].includes(c.type)))
  assert.equal(calls.filter(c=>c.type==='tool.draw-arrow').length,plan.goals.filter(g=>g.kind==='relation').length)
  assert.equal(calls.filter(c=>c.type==='tool.draw-set').length,plan.goals.flatMap(g=>g.styles).length)
  const slots=calls.flatMap((c,i)=>c.type==='tool.draw-node'?[{call:i,pointer:c.args.name}]:[])
  assert.deepEqual(slots.map(s=>s.pointer),ordered.map(literal))
  return slots.map((s,i)=>({...s,label:ordered[i]}))
}

// This records source order separately from address reachability. A repeated
// label, a different order or overlapping evidence never changes the plan.
export function mentions(order,label){
  const found=[]
  for(let i=0;i<order.length;i++){
    let value=''
    for(let j=i;j<order.length;j++){
      if(j!==i&&(order[j].boundary||order[j].symbol))break
      value+=(j===i?'':' ')+order[j].value
      if(value===label)found.push([i,j])
      if(value.length>=label.length)break
    }
  }
  return found
}

export function bind(names,order,inputs,handles){
  const graph=new Map(inputs.map(w=>[w.id,w]))
  const members=new Set(all(graph.get('user'),'member'))
  const items=names.map(slot=>{
    const {label,pointer}=slot
    const wire=graph.get(pointer)
    const address=handles.indexOf(pointer)
    const exact=wire?.type==='vm.value'&&get(wire,'text')===label&&address>=0
    const source=exact?graph.get(get(wire,'source')):null
    const ids=source?.type==='vm.evidence'?all(source,'source'):source?[source.id]:[]
    const provenance=ids.length>0&&ids.every(id=>members.has(id)&&graph.get(id)?.type.startsWith('syntax.'))
    const match=mentions(order,label)
    return {...slot,match,address,exact,provenance,sources:ids}
  })
  const complete=items.every(t=>t.exact&&t.provenance)
  const positions=items.map(t=>t.match[0])
  const known=positions.every(Boolean)&&positions.every(([a,b],i)=>positions.every(
    ([c,d],j)=>i===j||b<c||a>d))
  const first=known?(positions.every(([a],i)=>!i||a>positions[i-1][1])?'assigned':'reordered'):'uncertain'
  return {items,complete,first}
}

export async function audit(active,read,p,say){
  validatePlan(p)
  const names=namesFor(p)
  const step=p.trail[0]
  const r={id:p.id,parent:p.family,program:p.program,kind:p.context.kind,fold:p.fold,
    goals:p.goals.length,say,whole:{},verified:{whole:false,names:false}}
  let phase='message'
  try{
    const text=message(say)
    phase='reading'
    const reading=r.reading={say:text,...await read(text)}
    assert(reading.syntax&&reading.sourceOrder.length)
    const state=trainingSession(p.scene,p.focus)
    phase='names'
    const tx=request(active,state,sentences(reading.syntax,reading.sourceOrder))
    verifyWorld(state,tx)
    const start=digest([tx.enc.features,tx.enc.handles])
    r.names=bind(names,reading.sourceOrder,tx.inputWires,tx.enc.handles)
    r.verified.names=r.names.complete
    if(!r.names.complete)throw Error('Missing exact current SOP name')
    phase='execution'
    // teach reopens the same prefix and executes exactly once. It checks the
    // real editor digest, focus, absence of corrections, reply and exchange.
    await teach(active,state,step,reading,r.whole)
    phase='receipt'
    const t=r.whole
    assert.equal(t.expectedStart,start)
    assert(t.verified&&!t.queries.length&&t.receipts.every(q=>q.status==='changed'))
    assert.equal(t.result.afterDigest,step.effect)
    const config=active.lib.config
    for(const n of r.names.items){
      const [_,op,...args]=t.targets[n.call]
      assert.equal(config.ops[op],'tool.draw-node')
      assert.equal(args[config.slots[op].indexOf('name')],n.address)
      assert.equal(t.calls[n.call].args.name,n.pointer)
    }
    r.verified.whole=true
  }catch(e){
    r.phase=phase
    r.error=r.whole.error=String(e.message).split('\n')[0].slice(0,240)||'Unspecified replay failure'
  }
  return r
}

export function measures(row){
  return {attempts:1,read:Number(!!row.reading),names:Number(row.verified.names),whole:Number(row.verified.whole),
    assigned:Number(row.names?.first==='assigned'),reordered:Number(row.names?.first==='reordered'),
    uncertain:Number(row.names?.first==='uncertain')}
}
