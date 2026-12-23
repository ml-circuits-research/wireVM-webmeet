// Reconcile the design, terminal witnesses and split before assignment.
import assert from 'node:assert/strict'
import {nodes} from '../../../wireVMTools/diagram/scene.mjs'
import {digest} from '../backward31/core.mjs'
import {campaigns,operations,packets,quota,schedule,stage} from './design.mjs'
import {validatePlan} from './verify.mjs'

const inc=(table,k)=>table[k]=(table[k]??0)+1
const fresh=()=>({plans:0,kind:{},cells:{},edits:{},noWrites:{},board:{},roles:{},values:{},positions:{},
  order:{},anchors:{},operations:{},decisions:0,maxPositions:0})
const rank=(j,n)=>j===0?'first':j===n-1?'last':'interior'

function observe(t,p){
  const {kind,operation:op,orderCell:cell,scene,goal,spec,trail:[turn]}=p
  t.plans++
  inc(t.kind,kind)
  inc(t.cells,cell)
  inc(kind==='edit'?t.edits:t.noWrites,op+'/'+cell)
  inc(t.board,spec.board)
  for(const call of turn.calls)inc(t.operations,call.type)
  t.decisions+=turn.proof.targets.length
  t.maxPositions=Math.max(t.maxPositions,turn.proof.positions)
  if(kind==='remark')return
  if(spec.anchor)inc(t.anchors,[op,cell,spec.anchor].join('/'))
  if(goal.value!==undefined&&op!=='rename')inc(t.values,op+'/'+goal.value)
  const [a,b]=goal.references
  const row=nodes(scene)
  const stored=r=>row.findIndex(o=>o.id===r.object)
  const left=rank(a.rankLeft-1,row.length),storage=rank(stored(a),row.length)
  inc(t.positions,[op,cell,left,storage].join('/'))
  inc(t.roles,[op,cell,a.mode,b?.mode??'-'].join('/'))
  if(b){
    inc(t.order,[cell,a.rankLeft<b.rankLeft?'left':'right',stored(a)<stored(b)?'earlier':'later'].join('/'))
    const first=turn.intents[0].hints[0]
    assert.deepEqual(first.objects,[cell[0]==='O'?a.object:b.object])
  }
}

export function inventory(plans,attempts,roster){
  assert(plans.length===100||plans.length===100*packets)
  const total=fresh(),byWriter={},byFold={},families={},perPacket=[]
  const ready=new Set(roster.eligible),labels=new Set(),drawn=new Set()
  const slotCount=plans.length/100
  for(let packet=0;packet<slotCount;packet++){
    const expected=schedule(packet),writer=campaigns[packet%3]
    const used=new Set(),t=fresh()
    for(const [j,spec] of expected.entries()){
      const index=packet*100+j,p=plans[index]
      assert.equal(p.id,stage+'-'+String(index).padStart(5,'0'))
      assert.deepEqual(p.spec,spec)
      assert(ready.has(p.family)&&!used.has(p.family))
      used.add(p.family)
      validatePlan(p)
      assert.equal(p.fold,roster.folds[p.family])
      const owner=families[p.family]??={fold:p.fold,plans:0,kinds:{},writers:{}}
      assert.equal(owner.fold,p.fold)
      owner.plans++
      inc(owner.writers,writer)
      inc(owner.kinds,p.kind)
      for(const entry of [total,t,byFold[p.fold]??=fresh(),byWriter[writer]??=fresh()])observe(entry,p)
      for(const o of nodes(p.scene))labels.add(o.label)
      if(p.kind==='edit')drawn.add(p.arguments)
    }
    assert.equal(used.size,100)
    assert.deepEqual(t.kind,{edit:96,remark:4})
    for(const op of operations)for(const [cell,n] of Object.entries(quota)){
      assert.equal(t.edits[op+'/'+cell],n)
    }
    perPacket.push({packet,writer,part:Math.floor(packet/3),plans:t.plans,edits:t.edits,
      remarks:t.noWrites,decisions:t.decisions,maxPositions:t.maxPositions})
  }
  const unique={}
  for(const field of ['id','key','semantic','scene']){
    unique[field]=new Set(plans.map(p=>field==='scene'?digest(p.scene):p[field])).size
    assert.equal(unique[field],plans.length)
  }
  unique.labels=labels.size
  unique.typedDrawingArguments=drawn.size
  const familyFolds={},exposures={},failures={}
  for(const family of roster.eligible){
    const owner=families[family]
    if(owner)inc(familyFolds,owner.fold)
    inc(exposures,owner?.plans??0)
  }
  for(const a of attempts)inc(failures,a.reason.split('\n')[0].slice(0,140))
  if(slotCount===packets){
    assert.equal(Object.keys(families).length,ready.size)
    for(const campaign of campaigns)assert.equal(byWriter[campaign].plans,4000)
    for(const [cell,n] of Object.entries(quota)){
      const roles=Object.entries(total.roles).filter(([name])=>name.startsWith('arrow/'+cell+'/'))
      assert.equal(roles.length,60)
      assert(roles.every(([,v])=>v===2*n))
    }
  }
  const summary={total,byWriter,byFold,unique,exposures,familyFolds,attempts:attempts.length,failures}
  return {summary,families,perPacket}
}
