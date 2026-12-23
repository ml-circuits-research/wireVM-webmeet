// Typed executor witness only. No author message or policy is available.
import assert from 'node:assert/strict'
import {encodeCircuit} from '../../../models/common/encoder.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {dimensions,round,start,nodes} from '../../../wireVMTools/diagram/scene.mjs'
import {digest,literal} from '../backward31/core.mjs'
import {tool,withValue} from '../drawPlans38/world.mjs'
import {focused} from '../pairs96/enumerate.mjs'
import {argumentKey} from '../clauses99/design.mjs'
import {stage,fold,mentions,semanticKey} from './design.mjs'

function prescribed(p){
  if(p.kind==='remark'){
    return {intent:{action:'remark'},hints:[],calls:[
      {type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}
    ]}
  }
  const {action,value,references}=p.goal
  const [a,b]=references
  const refs=b&&p.orderCell.startsWith('V')?[b,a]:references
  const hints=refs.map(r=>({phrase:r.phrase,objects:[r.object],status:'found'}))
  const calls=refs.map(r=>tool('find',{query:literal(r.phrase)}))
  const target=a.object
  if(action==='arrow')calls.push(tool('arrow',{from:target,to:b.object}))
  else if(action==='scale')calls.push(tool('scale',{target,direction:'p.'+value}))
  else if(action==='rename')calls.push(tool('rename',{target,name:literal(value)}))
  else calls.push(tool('set',{target,property:'p.'+action,value:literal(value)}))
  return {intent:{action,...value===undefined?{}:{value}},hints,calls}
}

function validateSituation(p){
  assert.equal(p.zone,stage)
  assert.equal(p.split,'train')
  assert.equal(p.fold,fold(p.family))
  assert.equal(p.spec.kind,p.kind)
  assert.equal(p.spec.cell,p.orderCell)
  assert.equal(p.spec.op,p.operation)
  const {action,references,value,spans}=p.goal
  assert.equal(action,p.spec.action)
  assert.equal(p.operation,action==='scale'?value:action)
  assert.deepEqual(mentions(p.goal,p.spec),p.mention)
  assert.deepEqual(p.mention,spans)
  assert.equal(p.semantic,semanticKey(p.kind,p.goal))
  assert.equal(references.length,action==='arrow'?2:1)
  assert.equal(new Set(references.map(r=>r.object)).size,references.length)
  const row=nodes(p.scene).sort((a,b)=>a.x-b.x)
  assert.equal(p.context.selected,row.find(o=>o.id===p.focus)?.label??null)
  for(const [i,r] of references.entries()){
    const j=row.findIndex(o=>o.id===r.object)
    assert(j>=0)
    assert.equal(r.mode,i?p.spec.destination:p.spec.subject)
    assert.equal(r.label,row[j].label)
    assert.equal(r.rankLeft,j+1)
    assert.equal(r.rankRight,row.length-j)
    assert.equal(r.role,action==='arrow'?(i?'to':'from'):'target')
    if(focused(r.mode))assert.equal(p.focus,r.object)
    if(r.mode==='name')assert.equal(r.phrase,r.label)
    if(['shape','colour','size'].includes(r.mode)){
      assert.equal(row.filter(o=>o[r.mode]===row[j][r.mode]).length,1)
      assert.equal(r.phrase,row[j][r.mode]+' node')
    }
  }
}

function selected(active,p){
  const state=start(p.scene)
  if(!p.focus)return {state,selection:null}
  const cmd=tool('select',{target:p.focus})
  const tx=begin(active.host,active.parse,state,[])
  assert.equal(tx.step(cmd)[0].type,cmd.type)
  const result=tx.finish()
  assert(!result.changed&&!result.session.pending)
  assert.deepEqual(result.session.scene,p.scene)
  assert.equal(result.session.focus,p.focus)
  return {state:{...state,focus:p.focus},selection:{cmd,focus:p.focus,effect:digest(result.session.scene)}}
}

function checkEffect(host,p,session){
  const {scene,focus,goal,kind}=p
  const after=session.scene
  if(kind==='remark'){
    assert.deepEqual(after,scene)
    assert.equal(session.focus,focus)
    return null
  }
  const {action,references,value}=goal
  const target=references[0].object
  assert.equal(after.revision,scene.revision+1)
  if(action==='arrow'){
    const item=after.objects.at(-1)
    assert.equal(item.kind,'edge')
    assert.equal(item.id,'obj'+(scene.serial+1))
    assert.equal(item.id,session.focus)
    assert.deepEqual([item.start,item.end],references.map(r=>r.object))
    assert(!scene.objects.some(o=>o.start===item.start&&o.end===item.end))
    assert.deepEqual(after,{...scene,revision:scene.revision+1,serial:scene.serial+1,objects:[...scene.objects,item]})
    return {id:item.id,before:null,after:item}
  }
  const before=scene.objects.find(o=>o.id===target)
  const changed={...before}
  if(action==='scale'){
    const order=Object.keys(host.book.scale)
    const index=order.indexOf(before.size)
    assert(index>=0&&['grow','shrink'].includes(value))
    const direction=value==='grow'?1:-1
    const size=order[index+direction]
    if(size)changed.size=size
    else{
      const [w,h]=dimensions(host,before)
      changed.width=round(w*1.25**direction)
      changed.height=round(h*1.25**direction)
    }
  }else changed[action==='rename'?'label':action]=value
  assert.notDeepEqual(changed,before)
  assert.equal(session.focus,target)
  assert.deepEqual(after,{...scene,revision:scene.revision+1,
    objects:scene.objects.map(o=>o.id===target?changed:o)})
  return {id:target,before,after:changed}
}

export function validatePlan(p){
  validateSituation(p)
  assert.equal(p.trail.length,1)
  const [{proof,calls,intents,effect,focus}]=p.trail
  const expected=prescribed(p)
  assert.deepEqual(intents,[expected])
  assert.deepEqual(calls,expected.calls)
  assert.equal(p.key,digest([p.scene,p.focus,[calls]]))
  assert.equal(p.program,p.key)
  assert.equal(p.arguments,argumentKey(calls))
  assert.equal(proof.before,digest(p.scene))
  assert.equal(proof.targets.length,calls.length+1)
  assert.equal(proof.targets.at(-1)[1],0)
  assert(proof.targets.slice(0,-1).every(t=>t[1]>0))
  assert.equal(proof.lookups,expected.hints.length)
  assert.deepEqual(proof.outcomes.map(q=>q.objects),expected.hints.map(h=>h.objects))
  assert.equal(proof.selection?.focus??'',p.focus)
  assert.equal(proof.delta?.id??p.focus,focus)
  assert.equal(effect!==proof.transactionBefore,p.kind==='edit')
  return true
}

export function witness(active,draft){
  const {intent,...p}=draft
  validateSituation(p)
  assert.deepEqual(intent,prescribed(p))
  const before=digest(p.scene)
  const {state,selection}=selected(active,p)
  const controls=p.kind==='edit'?p.mention.map(withValue):[]
  const tx=begin(active.host,active.parse,state,[],controls)
  // The SOP state round trip can reorder object fields. Compare the object
  // structures first, then hash both ends of the same transaction.
  assert.deepEqual(tx.projection.scene,p.scene)
  assert.equal(tx.projection.focus,p.focus)
  const transactionBefore=digest(tx.projection.scene)
  const config=active.lib.config
  const enc=encodeCircuit(config,tx.state,tx.inputs)
  const {calls,hints}=intent
  assert(calls.length<=config.limit)
  const targets=[],outcomes=[]
  for(const cmd of calls){
    active.tools.check(cmd.type)
    targets.push(wireTarget(config,enc,cmd))
    const rows=tx.step(cmd)
    assert.equal(rows[0].type,cmd.type)
    for(const [key,id] of Object.entries(cmd.args))assert.equal(get(rows[0],key),id)
    if(cmd.type==='tool.draw-find'){
      const found=rows.find(w=>w.type==='draw.outcome')
      assert(found&&get(found,'status')==='found','No unique match for target')
      assert(!get(found,'guessed')&&!all(found,'skipped').length,'Incomplete lookup')
      const objects=all(found,'object')
      assert.deepEqual(objects,hints[outcomes.length].objects)
      outcomes.push({objects,basis:all(found,'basis')})
      assert.deepEqual(tx.projection.scene,p.scene)
      assert.equal(tx.projection.focus,p.focus)
    }
    enc.add(rows)
    assert(enc.features.length<=config.positions)
  }
  targets.push(wireTarget(config,enc,null))
  const result=tx.finish()
  assert.equal(result.requested.length,calls.length)
  assert.equal(result.calls.at(-1).type,'tool.halt')
  assert.equal(result.changed,p.kind==='edit')
  const {session}=result
  assert.equal(session.back.length,state.back.length+Number(result.changed))
  assert(!session.pending&&result.response)
  const delta=checkEffect(active.host,p,session)
  assert.equal(digest(p.scene),before)
  const proof={before,transactionBefore,selection,delta,targets,outcomes,lookups:outcomes.length,
    positions:enc.features.length,events:digest(result.events),reply:digest(result.response),svg:digest(result.svg)}
  const t={intents:[intent],calls,effect:digest(session.scene),focus:session.focus,proof}
  const plan={...p,trail:[t]}
  validatePlan(plan)
  return plan
}
