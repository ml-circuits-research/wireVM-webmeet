// Offline training audit only. Every address comes from the recorded typed
// domain. Never choose an operation for a live request or enter the next edit.
import assert from 'node:assert/strict'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {digest} from '../backward31/core.mjs'
import {capture,coordinates,occurrences} from '../consistency114/alignment.mjs'
import {validatePlan} from '../rectangle108/verify.mjs'

const find='tool.draw-find'

export function target(plan,step){
  // Follow the ordered verified lookups, independently of which end is spoken first.
  const [{proof,intents}]=plan.trail
  const outcome=proof.outcomes[step],hint=intents[0].hints[step]
  assert.equal(hint.status,'found')
  assert.deepEqual(outcome.objects,hint.objects)
  assert.equal(outcome.objects.length,1)
  const id=outcome.objects[0]
  const current=plan.goal.references.find(r=>r.object===id)
  assert(current&&current.phrase===hint.phrase)
  const other=plan.goal.references.find(r=>r.object!==id)
  return {id,basis:outcome.basis,role:current.role,mode:current.mode,other:other?.object??null,
    inFocus:!!plan.focus&&id===plan.focus}
}

export function category(expect,result){
  if(result.status!=='found')return result.status
  assert.equal(result.objects.length,1)
  const [id]=result.objects
  const quality=result.guessed||result.skipped.length?'weak':'strict'
  return (id===expect.id?'target':id===expect.other?'opposite':'other')+'-'+quality
}

function outcome(events){
  assert.equal(events.length,2)
  const [call,row]=events
  assert.equal(call.type,find)
  assert.equal(row.type,'draw.outcome')
  assert.equal(get(row,'by'),call.id)
  return {status:get(row,'status'),objects:all(row,'object'),basis:all(row,'basis'),
    guessed:get(row,'guessed')||null,skipped:all(row,'skipped')}
}

export function attempt(vm,query){
  const before=vm.projection
  const checkpoint=vm.savepoint()
  let events
  try{
    try{events=vm.step({type:find,args:{query}})}
    catch(error){
      return {status:'rejected',objects:[],basis:[],guessed:null,skipped:[],reason:error.message}
    }
    assert.equal(get(events[0],'query'),query)
    const after=vm.projection
    for(const key of ['focus','scene','revision','pending'])assert.equal(after[key],before[key])
    return outcome(events)
  }finally{
    checkpoint()
    assert.deepEqual(vm.projection,before)
  }
}

function role(spans,gold,opposite){
  const overlap=other=>other?.some(([a,b])=>spans.some(([x,y])=>x<=b&&a<=y))
  const own=overlap(gold),cross=overlap(opposite)
  return own&&cross?'both':own?'reference':cross?'other-anchor':'outside'
}

export function conservative(candidate,original){
  // A coincidentally unique object, the wrong occurrence of a word, and a
  // weaker lookup are different from another form of the supervised hint.
  return original.category==='target-strict'&&candidate.category==='target-strict'&&
    candidate.source==='body'&&candidate.spans.length===1&&candidate.anchor==='reference'&&
    original.source==='body'&&original.spans.length===1&&original.anchor==='reference'&&
    JSON.stringify(candidate.basis)===JSON.stringify(original.basis)
}

async function inspect(active,row,plan,cut,paired,view){
  const state=trainingSession(row.scene,row.focus)
  const reading=sentences(row.syntax,row.sourceOrder)
  const tx=request(active,state,reading)
  verifyWorld(state,tx)
  assert.equal(row.expectedStart,digest([tx.enc.features,tx.enc.handles]))
  const config=active.lib.config,host=active.host
  const vm=begin(host,active.parse,state,reading)
  assert(!vm.parameterLog&&vm.savepoint&&!host.resolveMissing)
  assert.equal(vm.projection.focus,plan.focus)
  assert.deepEqual(vm.projection.scene,plan.scene)
  assert.deepEqual(vm.inputs,tx.inputWires)
  const values=new Map([...config.public,...vm.inputs].filter(w=>w.type==='vm.value').map(w=>[w.id,get(w,'text')]))
  const spans=occurrences(row.sourceOrder,cut)
  const lookups=[]
  for(const [step,call] of row.calls.entries()){
    if(call.type!==find)break
    const expected=target(plan,step)
    const observation=capture(config,tx.enc,call)
    assert.deepEqual(observation.target,row.targets[step])
    const gold=observation.target[2]
    const slot=paired.decisions[step].slots[0]
    const side=view==='full'?1:0
    const domain=slot.pairs.map(p=>p[side]).concat(slot[view+'Only']).sort((a,b)=>a-b)
    assert.deepEqual(observation.slots,[domain])
    assert.equal(slot.pairs[slot.gold][side],gold)
    const phrase=values.get(call.args.query)
    const reference=spans.get(phrase)?.body
    const otherQuery=expected.other?row.calls[1-step].args.query:row.calls.at(-1).args.value??row.calls.at(-1).args.name
    const alternative=spans.get(values.get(otherQuery))?.body
    const choices=[]
    for(const address of domain){
      const handle=tx.enc.handles[address]
      assert(values.has(handle),handle)
      const catalog=address<config.public.length
      const match=catalog?null:spans.get(values.get(handle))
      assert(catalog||match)
      const source=catalog?'catalog':!match.body.length?'aside':match.outside.length?'shared':'body'
      const ranges=match?.body??[]
      const result=attempt(vm,handle)
      choices.push({address,handle,source,spans:ranges,anchor:role(ranges,reference,alternative),
        category:category(expected,result),...result})
    }
    const canonical=choices.find(c=>c.address===gold)
    const strict=choices.filter(c=>c.category==='target-strict').map(c=>c.address)
    const aliases=choices.filter(c=>c.address!==gold&&conservative(c,canonical)).map(c=>c.address)
    // Never turn a wrong label into a valid reference. Preserve any discrepancy.
    lookups.push({step,expected,gold,canonical:canonical.category,
      basisChanged:JSON.stringify(canonical.basis)!==JSON.stringify(expected.basis),
      supplied:slot.pairs[slot.gold],strict,aliases,choices})
    if(row.calls[step+1]?.type===find){
      // Restore the original first query only. No predicted decision changes
      // the second lookup's training context. No edit is submitted.
      const events=vm.step(call)
      await tx.step(call)
      assert.deepEqual(events,tx.observations)
      assert.deepEqual(outcome(events).objects,canonical.objects)
      assert.equal(vm.projection.focus,state.focus)
      assert.deepEqual(vm.projection.scene,state.scene)
    }
  }
  assert.equal(lookups.length,plan.trail[0].proof.lookups)
  return lookups
}

export async function audit(active,item,paired){
  const {body,full,meta,plan}=item
  validatePlan(plan)
  assert.deepEqual(meta,paired.meta)
  assert.equal(paired.status,'paired')
  assert.equal(plan.fold,'train')
  assert.equal(full.split,'train')
  assert.equal(paired.bare.split,'train')
  assert.equal(paired.bare.say,body)
  assert.equal(meta.program,plan.key)
  assert.equal(plan.family,meta.parent)
  assert.equal(full.parent,plan.family)
  assert.deepEqual(full.calls,paired.bare.calls)
  assert.deepEqual(full.scene,plan.scene)
  assert.deepEqual(paired.bare.scene,plan.scene)
  assert.equal(full.focus,plan.focus)
  assert.equal(paired.bare.focus,plan.focus)
  const span=coordinates(full.sourceOrder,paired.bare.sourceOrder)
  assert.deepEqual(span,paired.span)
  const record={source:meta.source,row:meta.index,id:meta.id,parent:meta.parent,cell:meta.orderCell,
    writer:meta.writer,kind:meta.kind,operation:meta.operation,program:meta.program,focus:plan.focus,
    full:[],bare:[]}
  if(meta.kind==='remark'){
    assert(!full.calls.some(c=>c.type===find))
    return record
  }
  assert.equal(meta.kind,'edit')
  record.full=await inspect(active,full,plan,span.cut,paired,'full')
  record.bare=await inspect(active,paired.bare,plan,0,paired,'bare')
  for(const [step,whole] of record.full.entries()){
    const short=record.bare[step]
    assert.deepEqual(whole.expected,short.expected)
    const fullByAddress=new Map(whole.choices.map(c=>[c.address,c]))
    const bareByAddress=new Map(short.choices.map(c=>[c.address,c]))
    for(const [b,f] of paired.decisions[step].slots[0].pairs){
      const x=fullByAddress.get(f),y=bareByAddress.get(b)
      for(const field of ['handle','status','objects','basis','guessed','skipped','category'])
        assert.deepEqual(x[field],y[field],[meta.id,step,field].join('/'))
    }
  }
  return record
}
