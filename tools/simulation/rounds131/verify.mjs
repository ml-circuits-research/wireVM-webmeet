// Offline editor witnesses, before requesting any wording.
import assert from 'node:assert/strict'
import {digest,literal} from '../backward31/core.mjs'
import {withValue} from '../drawPlans38/world.mjs'
import {start,nodes,dimensions} from '../../../wireVMTools/diagram/scene.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {encodeCircuit} from '../../../models/common/encoder.mjs'
import {describe,fold,stage} from './design.mjs'

const byId=(scene,id)=>scene.objects.find(o=>o.id===id)
const motion=(axis,v,base)=>{
  if(axis==='above'||axis==='up')return v.y<base.y&&v.x===base.x
  if(axis==='below'||axis==='down')return v.y>base.y&&v.x===base.x
  if(axis==='left')return v.x<base.x&&v.y===base.y
  if(axis==='right')return v.x>base.x&&v.y===base.y
  throw Error('Unknown direction')
}

function observable(config,next,prev,cmd,goal){
  const {type,args}=cmd
  assert.equal(next.revision,prev.revision+1)
  assert.deepEqual(next.bars,prev.bars)
  const born=type==='tool.draw-node'||type==='tool.draw-arrow'
  assert.equal(next.serial,prev.serial+Number(born))
  assert.equal(next.objects.length,prev.objects.length+Number(born))
  const id=born?'obj'+next.serial:args.target
  const before=byId(prev,id),after=byId(next,id)
  assert(after)
  for(const o of prev.objects)if(o.id!==id)assert.deepEqual(byId(next,o.id),o)
  if(type==='tool.draw-node')assert.equal(after.label,goal.add)
  else if(type==='tool.draw-arrow'){
    assert.notEqual(args.from,args.to)
    assert.deepEqual([after.kind,after.start,after.end],['edge',args.from,args.to])
    assert(!prev.objects.some(o=>o.start===args.from&&o.end===args.to))
  }else{
    assert.equal(before.kind,'node')
    assert.notDeepEqual(before,after,'No visible change')
    if(type==='tool.draw-place'){
      assert.notEqual(args.target,args.anchor)
      assert(motion(args.relation.slice(2),after,byId(prev,args.anchor)))
    }else if(type==='tool.draw-move')assert(motion(args.position.slice(2),after,before))
    else if(type==='tool.draw-rename')assert.equal(after.label,goal.newName)
    else if(type==='tool.draw-set'){
      const k=args.property.slice(2)
      assert.equal(literal(after[k]),args.value)
    }else{
      assert.equal(type,'tool.draw-scale')
      const w=o=>dimensions(config,o)[0]
      assert(args.direction==='p.grow'?w(after)>w(before):w(after)<w(before))
    }
  }
  return id
}

function run(active,before,t,values,check){
  const {config}=active.lib
  const tx=begin(active.host,active.parse,before,[],[...new Set(values)].map(withValue))
  const enc=encodeCircuit(config,tx.state,tx.inputs)
  const targets=[]
  for(const [i,item] of t.intents.entries()){
    const hints=[...item.hints]
    for(const cmd of item.calls){
      targets.push(wireTarget(config,enc,cmd))
      const prior=tx.projection
      active.tools.check(cmd.type)
      const rows=tx.step(cmd)
      assert.equal(rows[0].type,cmd.type)
      for(const [k,id] of Object.entries(cmd.args))assert.equal(get(rows[0],k),id)
      if(cmd.type==='tool.draw-find'){
        const h=hints.shift(),w=rows.find(q=>q.type==='draw.outcome')
        assert(h&&w&&get(w,'status')==='found','Unresolved reference')
        assert.deepEqual(all(w,'object'),h.objects,'Unexpected lookup')
        assert(!get(w,'guessed')&&!all(w,'skipped').length)
        assert.deepEqual(prior.scene,tx.projection.scene)
      }else if(check){
        const id=observable(active.host,tx.projection.scene,prior.scene,cmd,t.goals[i])
        assert.equal(tx.projection.focus,id)
      }
      enc.add(rows)
      assert(enc.features.length<=config.positions)
    }
    assert.equal(hints.length,0)
  }
  assert(t.calls.length<=config.limit)
  targets.push(wireTarget(config,enc,null))
  const result=tx.finish(),{session}=result
  assert(result.changed&&!session.pending&&result.response)
  assert.equal(result.requested.length,t.calls.length)
  assert.equal(result.calls.at(-1).type,'tool.halt')
  assert.equal(session.back.length,before.back.length+1)
  assert.equal(session.scene.revision,before.scene.revision+t.intents.length)
  return {session,proof:{before:digest(before.scene),targets,positions:enc.features.length,
    events:digest(result.events),reply:digest(result.response)}}
}

export function validatePlan(p){
  assert.equal(p.family.length>0,true)
  assert.equal(p.zone,stage)
  assert.equal(p.fold,fold(p.family))
  assert.equal(p.split,'train')
  assert(p.scene.objects.some(o=>o.kind==='edge'))
  assert.equal(digest(p.scene),p.opening.after)
  assert.equal(p.focus,p.opening.focus)
  assert.equal(p.program,p.key)
  assert.equal(p.program,digest([p.scene,p.focus,p.trail.map(t=>t.calls)]))
  let prior=p.opening.after
  assert.equal(p.trail.length,2)
  for(const t of p.trail){
    assert.equal(t.proof.before,prior)
    assert.notEqual(t.effect,prior)
    assert.equal(t.intents.length,t.goals.length)
    assert.deepEqual(t.calls,t.intents.flatMap(o=>o.calls))
    assert.equal(t.proof.targets.length,t.calls.length+1)
    assert.equal(t.proof.targets.at(-1)[1],0)
    assert(t.proof.targets.slice(0,-1).every(target=>target[1]>0))
    prior=t.effect
  }
  const places=p.trail.flatMap(t=>t.calls).filter(c=>c.type==='tool.draw-place')
  assert.equal(places.length,1)
  assert.equal(places[0].args.relation,'p.'+p.spec.side)
}

export function witness(active,entry,theme,spec,index,attempt){
  const {p:base,opening}=entry
  assert.equal(base.family,theme.family)
  const {session:initial}=run(active,start(base.scene),base.trail[0],base.goals.flatMap(g=>g.spans),false)
  assert.equal(digest(initial.scene),opening.after)
  assert.equal(initial.focus,opening.focus)
  const {scene,focus}=initial,trail=[]
  const seed=digest([stage,index,opening.id,attempt])
  let state=initial
  const used=nodes(scene).map(o=>o.label)
  for(const turn of [1,2]){
    const t=describe(state.scene,state.focus,theme,spec,turn,seed,used)
    const values=t.intents.flatMap(g=>[...g.hints.map(h=>h.phrase),g.intent.value].filter(Boolean))
    const {session,proof}=run(active,state,t,values,true)
    trail.push({...t,proof,effect:digest(session.scene),focus:session.focus})
    state=session
    used.push(...t.added)
  }
  const program=digest([scene,focus,trail.map(t=>t.calls)])
  const context={topic:theme.setting,opening:base.context.graph,size:nodes(scene).length}
  const p={id:stage+'-'+String(index).padStart(5,'0'),program,key:program,zone:stage,split:'train',
    family:theme.family,fold:base.fold,seed,opening,scene,focus,spec,trail,context}
  validatePlan(p)
  return p
}
