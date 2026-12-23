// Pre-author witnesses use literal controls. No SOP reading or prediction.
import assert from 'node:assert/strict'
import {digest,literal} from '../backward31/core.mjs'
import {withValue} from '../drawPlans38/world.mjs'
import {witnessHost} from '../pairs96/verify.mjs'
import {policy} from '../arms.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {encodeCircuit} from '../../../models/common/encoder.mjs'
import {nodes,start} from '../../../wireVMTools/diagram/scene.mjs'
import {semanticKey} from './design.mjs'
import {argumentKey} from '../clauses99/design.mjs'

export function jointTeacher(run){
  return witnessHost(async runtime=>{
    const original=runtime.host.limit
    Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,partialResults:true})
    const active=await policy(runtime,'frozen')
    const {limit,positions,dataset}=active.lib.config
    assert.equal(active.host.limit,limit)
    assert.equal(active.host.positions,positions)
    return run(active,{original,limit,positions,dataset})
  })
}

// Reconstruct the complete call order independently from named graph goals.
// An existing endpoint must be found even if a prior edge used it already.
function prescribed(goals,state){
  let serial=state.scene.serial
  const names=new Map(nodes(state.scene).map(n=>[n.label,n.id]))
  const prior=new Set(names.keys())
  const calls=[],hints=[]
  const add=(op,args)=>calls.push({type:'tool.draw-'+op,args})
  for(const goal of goals){
    for(const label of goal.create){
      assert(!names.has(label))
      names.set(label,'obj'+(++serial))
      add('node',{name:literal(label)})
      for(const style of goal.styles.filter(s=>s.label===label)){
        add('set',{target:names.get(label),property:'p.'+style.property,value:literal(style.value)})
      }
    }
    if(goal.kind==='relation'){
      for(const label of [goal.from,goal.to]){
        assert(names.has(label))
        if(prior.has(label)){
          add('find',{query:literal(label)})
          hints.push({phrase:label,objects:[names.get(label)],status:'found'})
        }
      }
      add('arrow',{from:names.get(goal.from),to:names.get(goal.to)})
      serial++
    }else if(goal.kind==='remark'){
      assert.equal(goals.length,1)
      assert(prior.has(goal.from)&&prior.has(goal.to))
      assert.equal(state.scene.objects.some(o=>o.start===names.get(goal.from)&&o.end===names.get(goal.to)),goal.shown)
      calls.push({type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}})
    }else assert.equal(goal.kind,'introduce')
  }
  return {calls,hints}
}

export function validatePlan(plan){
  const {goals,trail,steps,scene,focus}=plan
  assert.equal(goals.length,steps.length)
  assert.equal(trail.length,1)
  assert.equal(plan.program,plan.key)
  assert.equal(digest([scene,focus,[trail[0].calls]]),plan.program)
  assert.equal(argumentKey(trail[0].calls),plan.arguments)
  assert.equal(semanticKey(goals),plan.semantic)
  const writes=calls=>calls.filter(t=>t.type!=='tool.draw-find')
  assert.deepEqual(writes(trail[0].calls),writes(steps.flatMap(t=>t.calls)))
  assert.equal(trail[0].focus,steps.at(-1).focus)
  assert.equal(trail[0].effect,steps.at(-1).effect)
  for(const tx of [...trail,...steps]){
    assert.deepEqual(tx.calls,tx.intents.flatMap(t=>t.calls))
    assert.equal(tx.proof.targets.length,tx.calls.length+1)
    assert.equal(tx.proof.targets.at(-1)[1],0)
    assert(tx.proof.targets.slice(0,-1).every(t=>t[1]>0))
  }
}

function verifyEffect(before,after,command,intent){
  const {type,args}=command
  if(type==='tool.draw-find'||type==='tool.dialog-reply'){
    assert.deepEqual(before.scene,after.scene)
    assert.equal(before.focus,after.focus)
    return
  }
  const a=before.scene,b=after.scene
  assert.equal(b.revision,a.revision+1)
  if(type==='tool.draw-set'){
    const node=a.objects.find(o=>o.id===args.target)
    const changed={...node,[intent.action]:intent.value}
    assert(node&&node.kind==='node')
    assert.notDeepEqual(node,changed)
    assert.equal(after.focus,node.id)
    const actual=b.objects.find(o=>o.id===node.id)
    // The editor can place a new node again after assigning a shape.
    if(intent.action==='shape')Object.assign(changed,{x:actual.x,y:actual.y})
    assert.deepEqual(b,{...a,revision:b.revision,objects:a.objects.map(o=>o.id===node.id?changed:o)})
    return
  }
  assert.equal(b.serial,a.serial+1)
  assert.deepEqual(b.objects.slice(0,-1),a.objects)
  assert.deepEqual(a.bars,b.bars)
  const object=b.objects.at(-1)
  assert.equal(object.id,'obj'+b.serial)
  assert.equal(after.focus,object.id)
  if(type==='tool.draw-node'){
    assert.equal(object.kind,'node')
    assert.equal(object.label,intent.value)
    assert.deepEqual(b.layout,{...a.layout,order:[...a.layout.order,object.id]})
  }else{
    assert.equal(type,'tool.draw-arrow')
    assert.equal(object.kind,'edge')
    assert.deepEqual([object.start,object.end],[args.from,args.to])
    assert(!a.objects.some(o=>o.start===args.from&&o.end===args.to))
    assert.deepEqual(b.layout,a.layout)
  }
}

function execute(active,state,definition,goals){
  const {calls,intents}=definition
  const expected=prescribed(goals,state)
  assert.deepEqual(expected.calls,calls)
  assert.deepEqual(expected.hints,intents.flatMap(t=>t.hints))
  const controls=[...new Set(goals.flatMap(g=>g.spans))].map(withValue)
  const config=active.lib.config
  assert(calls.length<=config.limit)
  const tx=begin(active.host,active.parse,state,[],controls)
  const enc=encodeCircuit(config,tx.state,tx.inputs)
  const targets=[]
  let found=0
  for(const group of intents){
    for(const cmd of group.calls){
      const before=tx.projection
      active.tools.check(cmd.type)
      targets.push(wireTarget(config,enc,cmd))
      const rows=tx.step(cmd)
      assert.equal(rows[0].type,cmd.type)
      for(const [k,id] of Object.entries(cmd.args))assert.equal(get(rows[0],k),id)
      if(cmd.type==='tool.draw-find'){
        const outcome=rows.find(w=>w.type==='draw.outcome')
        assert.equal(get(outcome,'status'),'found')
        assert.deepEqual(all(outcome,'object'),expected.hints[found++].objects)
        assert(!get(outcome,'guessed')&&!all(outcome,'skipped').length)
      }
      verifyEffect(before,tx.projection,cmd,group.intent)
      enc.add(rows)
      assert(enc.features.length<=config.positions)
    }
  }
  assert.equal(found,expected.hints.length)
  targets.push(wireTarget(config,enc,null))
  const result=tx.finish()
  const {session}=result
  const modified=goals[0].kind!=='remark'
  assert.equal(result.requested.length,calls.length)
  assert.equal(result.calls.at(-1).type,'tool.halt')
  assert.equal(result.changed,modified)
  assert.equal(session.back.length,state.back.length+Number(modified))
  assert(!session.pending&&result.response)
  assert.deepEqual(session.scene,tx.projection.scene)
  const proof={targets,positions:enc.features.length,lookups:found,events:digest(result.events),
    reply:digest(result.response),before:digest(state.scene)}
  return {session,entry:{...definition,focus:session.focus,effect:digest(session.scene),proof}}
}

export function witness(active,draft){
  const {whole,pieces,...plan}=draft
  const fresh=()=>({...start(plan.scene),focus:plan.focus})
  const before=digest(plan.scene)
  const full=execute(active,fresh(),whole,plan.goals)
  let current=fresh()
  const steps=[]
  for(const [i,unit] of pieces.entries()){
    const next=execute(active,current,unit,[plan.goals[i]])
    steps.push(next.entry)
    current=next.session
  }
  assert.deepEqual(full.session.scene,current.scene)
  assert.equal(full.session.focus,current.focus)
  assert.equal(digest(plan.scene),before)
  for(const {label,id} of plan.context.vertices){
    assert.equal(nodes(current.scene).find(o=>o.id===id)?.label,label)
  }
  const result={...plan,trail:[full.entry],steps}
  validatePlan(result)
  return result
}
