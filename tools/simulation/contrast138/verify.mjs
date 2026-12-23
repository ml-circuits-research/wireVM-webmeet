// No reader or actor inference. Both typed alternatives are executed on
// each board before an author sees the pair. Only one is a training label.
import assert from 'node:assert/strict'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {nodes,start} from '../../../wireVMTools/diagram/scene.mjs'
import {encodeCircuit} from '../../../models/common/encoder.mjs'
import {digest,literal} from '../backward31/core.mjs'
import {tool,withValue} from '../drawPlans38/world.mjs'
import {argumentKey} from '../clauses99/design.mjs'
import {stage,fold,operations,categories,kinds,mentions,semanticKey} from './design.mjs'

const other=kind=>kind==='edit'?'remark':'edit'
const item=(scene,id)=>scene.objects.find(o=>o.id===id)
const program=(p,calls)=>digest([p.scene,p.focus,[calls]])

// Independently derive both formal programs from typed role assignments.
function recipe(p,kind){
  if(kind==='remark')return {intent:{action:'remark'},hints:[],calls:[
    {type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}]}
  const {action,value,references}=p.goal
  const [a,b]=references
  const order=b&&p.orderCell[0]==='V'?[b,a]:references
  const hints=order.map(r=>({phrase:r.phrase,objects:[r.object],status:'found'}))
  const calls=hints.map(r=>tool('find',{query:literal(r.phrase)}))
  const target=a.object
  if(action==='arrow')calls.push(tool(action,{from:target,to:b.object}))
  else if(action==='rename')calls.push(tool(action,{target,name:literal(value)}))
  else calls.push(tool('set',{target,property:'p.'+action,value:literal(value)}))
  return {intent:{action,...value===undefined?{}:{value}},hints,calls}
}

function situation(p){
  assert(p.zone===stage&&p.split==='train'&&p.fold===fold(p.family))
  assert(p.id!==p.twin&&p.pair&&kinds.includes(p.kind))
  const {spec,scene,goal}=p
  assert(spec.fold===p.fold&&p.kind===spec.kind&&p.orderCell===spec.cell)
  assert(categories.includes(spec.category)&&operations.includes(p.operation))
  assert(p.operation===spec.action&&p.operation===spec.op&&p.operation===goal.action)
  assert.equal(spec.unrelatedNegation,spec.aside==='negative')
  assert.equal(spec.aside==='none',p.orderCell[1]==='0')
  assert.equal(p.semantic,semanticKey(p.kind,goal))
  assert.deepEqual(p.mention,mentions(goal,spec))
  assert.deepEqual(p.mention,goal.spans)
  const row=nodes(scene).sort((a,b)=>a.x-b.x)
  assert.equal(row.length,spec.n)
  assert.equal(new Set(row.map(o=>o.label.toLowerCase())).size,row.length)
  assert.equal(new Set(row.map(o=>o.x)).size,row.length)
  assert.equal(scene.objects.some(o=>o.kind==='edge'),spec.linked)
  const labels=goal.references
  assert.equal(labels.length,p.operation==='arrow'?2:1)
  assert.equal(new Set(labels.map(r=>r.object)).size,labels.length)
  for(const [i,r] of labels.entries()){
    const o=item(scene,r.object)
    assert(o&&o.kind==='node'&&o.label===r.label)
    assert.equal(r.role,labels.length===1?'target':i?'to':'from')
    assert.equal(r.mode,i?spec.destination:spec.subject)
    assert.equal(r.source,r.mode==='name'?p.sources.nameFamily:p.family)
    assert.equal(fold(r.source),p.fold)
    const j=row.indexOf(o)
    assert.equal(r.rankLeft,j+1)
    assert.equal(r.rankRight,row.length-j)
    if(r.mode==='name')assert.equal(r.phrase,o.label)
    else if(r.mode==='shape'||r.mode==='colour'){
      assert.equal(r.phrase,o[r.mode]+' node')
      assert.equal(row.filter(t=>t[r.mode]===o[r.mode]).length,1)
    }else assert(r.mode==='left'||r.mode==='right')
  }
  const selected=item(scene,p.focus)
  assert.equal(selected?.label??null,p.context.selected)
  if(spec.focus==='none')assert(!p.focus)
  else if(spec.focus==='subject')assert.equal(p.focus,labels[0].object)
  else assert(selected&&!labels.some(r=>r.object===p.focus))
  if(goal.action==='rename'){
    const {family,label,suffix}=p.sources.rename
    assert.equal(family,p.sources.nameFamily)
    assert.equal(goal.value,label+suffix)
    assert(row.every(o=>o.label.toLowerCase()!==goal.value.toLowerCase()))
  }else assert.equal(p.sources.rename,null)
  if(goal.action==='arrow'){
    assert.equal(goal.value,undefined)
    assert(!scene.objects.some(o=>o.start===labels[0].object&&o.end===labels[1].object))
  }else if(goal.action!=='rename')assert.notEqual(item(scene,labels[0].object)[goal.action],goal.value)
}

function checkResult(p,kind,after,focus){
  const {scene,goal}=p
  if(kind==='remark'){
    assert.deepEqual(after,scene)
    assert.equal(focus,p.focus)
    return null
  }
  const [a,b]=goal.references
  if(goal.action==='arrow'){
    const added=after.objects.at(-1)
    assert(added.kind==='edge'&&added.id==='obj'+(scene.serial+1))
    assert.equal(added.id,focus)
    assert.deepEqual([added.start,added.end],[a.object,b.object])
    assert.deepEqual(after,{...scene,serial:scene.serial+1,revision:scene.revision+1,objects:[...scene.objects,added]})
    return {id:focus,before:null,after:added}
  }
  assert.equal(focus,a.object)
  const before=item(scene,focus)
  const field=goal.action==='rename'?'label':goal.action
  const changed={...before,[field]:goal.value}
  assert.notDeepEqual(changed,before)
  assert.deepEqual(after,{...scene,revision:scene.revision+1,objects:scene.objects.map(o=>o.id===focus?changed:o)})
  return {id:focus,before,after:changed}
}

function select(active,p){
  if(!p.focus)return null
  const tx=begin(active.host,active.parse,start(p.scene),[])
  const cmd=tool('select',{target:p.focus})
  active.tools.check(cmd.type)
  assert.equal(tx.step(cmd)[0].type,cmd.type)
  const out=tx.finish()
  assert(!out.changed&&!out.session.pending)
  assert.equal(out.session.focus,p.focus)
  assert.deepEqual(out.session.scene,p.scene)
  return {cmd,focus:p.focus,effect:digest(out.session.scene)}
}

function run(active,p,kind,selection){
  const config=active.lib.config
  const intent=recipe(p,kind)
  const {calls,hints}=intent
  const state={...start(p.scene),focus:p.focus}
  const before=digest(p.scene)
  // Both alternatives get the same literal controls. There are no fabricated
  // syntax rows. Real wording and SOP evidence are tested after authorship.
  const tx=begin(active.host,active.parse,state,[],p.mention.map(withValue))
  assert.deepEqual(tx.projection.scene,p.scene)
  assert.equal(tx.projection.focus,p.focus)
  const transactionBefore=digest(tx.projection.scene)
  const enc=encodeCircuit(config,tx.state,tx.inputs)
  const targets=[],outcomes=[]
  assert(calls.length<=config.limit)
  for(const c of calls){
    active.tools.check(c.type)
    targets.push(wireTarget(config,enc,c))
    const rows=tx.step(c)
    assert.equal(rows[0].type,c.type)
    for(const [k,v] of Object.entries(c.args))assert.equal(get(rows[0],k),v)
    if(c.type==='tool.draw-find'){
      const found=rows.find(w=>w.type==='draw.outcome')
      assert(found&&get(found,'status')==='found','Lookup did not resolve uniquely')
      assert(!get(found,'guessed')&&!all(found,'skipped').length,'Incomplete lookup')
      const objects=all(found,'object')
      assert.deepEqual(objects,hints[outcomes.length].objects,'Incorrect lookup identity')
      outcomes.push({objects,basis:all(found,'basis')})
      assert.deepEqual(tx.projection.scene,p.scene)
      assert.equal(tx.projection.focus,p.focus)
    }
    enc.add(rows)
    assert(enc.features.length<=config.positions)
  }
  targets.push(wireTarget(config,enc,null))
  const out=tx.finish(),{session}=out
  assert.equal(out.requested.length,calls.length)
  assert.equal(out.calls.at(-1).type,'tool.halt')
  assert.equal(out.changed,kind==='edit')
  assert.equal(session.back.length,state.back.length+Number(out.changed))
  assert(!session.pending&&out.response)
  const delta=checkResult(p,kind,session.scene,session.focus)
  assert.equal(before,digest(p.scene))
  const proof={before,transactionBefore,selection,delta,targets,outcomes,lookups:outcomes.length,
    positions:enc.features.length,events:digest(out.events),reply:digest(out.response),svg:digest(out.svg)}
  return {intents:[intent],calls,effect:digest(session.scene),focus:session.focus,proof}
}

function checkWitness(p,kind,t){
  const expected=recipe(p,kind),proof=t.proof
  assert.deepEqual(t.intents,[expected])
  assert.deepEqual(t.calls,expected.calls)
  assert.equal(proof.before,digest(p.scene))
  assert.equal(proof.targets.length,t.calls.length+1)
  assert.equal(proof.targets.at(-1)[1],0)
  assert(proof.targets.slice(0,-1).every(z=>z[1]>0))
  assert.equal(proof.lookups,expected.hints.length)
  assert.deepEqual(proof.outcomes.map(q=>q.objects),expected.hints.map(h=>h.objects))
  assert.equal(proof.selection?.focus??'',p.focus)
  assert.equal(proof.delta?.id??p.focus,t.focus)
  assert.equal(t.effect!==proof.transactionBefore,kind==='edit')
  if(kind==='remark')assert.equal(proof.delta,null)
  else{
    const d=proof.delta
    const after=d.before===null?{...p.scene,revision:p.scene.revision+1,serial:p.scene.serial+1,
      objects:[...p.scene.objects,d.after]}:{...p.scene,revision:p.scene.revision+1,
      objects:p.scene.objects.map(o=>o.id===d.id?d.after:o)}
    assert.deepEqual(checkResult(p,kind,after,t.focus),d)
  }
}

export function validatePlan(p){
  situation(p)
  assert.equal(p.trail.length,1)
  const [t]=p.trail
  checkWitness(p,p.kind,t)
  assert.equal(p.key,program(p,t.calls))
  assert.equal(p.program,p.key)
  assert.equal(p.arguments,argumentKey(t.calls))
  const a=p.alternative
  assert.equal(a.kind,other(p.kind))
  assert.equal(a.program,program(p,a.calls))
  assert.notEqual(a.program,p.program)
  checkWitness(p,a.kind,a)
  assert.equal(t.proof.transactionBefore,a.proof.transactionBefore)
  return true
}

// Pure check shared by the offline design test and the teacher. No editor
// transaction takes place until both candidate boards are well formed.
export function validateDraft(draft){
  const {intent,...p}=draft
  situation(p)
  assert.deepEqual(intent,recipe(p,p.kind))
  assert.equal(p.program,program(p,intent.calls))
  assert.equal(p.arguments,argumentKey(intent.calls))
}

export function witness(active,draft){
  validateDraft(draft)
  const {intent,...p}=draft
  const selection=select(active,p)
  const current=run(active,p,p.kind,selection)
  const kind=other(p.kind),counter=run(active,p,kind,selection)
  const alternative={kind,program:program(p,counter.calls),...counter}
  const plan={...p,trail:[current],alternative}
  validatePlan(plan)
  return plan
}
