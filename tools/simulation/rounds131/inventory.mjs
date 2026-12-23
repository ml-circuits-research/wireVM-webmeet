import assert from 'node:assert/strict'
import {schedule,stage,fold,campaigns} from './design.mjs'
import {validatePlan} from './verify.mjs'

const empty=()=>({plans:0,sizes:{},placement:{},side:{},first:{},turn:{},companion:{},register:{},actions:{},
  lookups:{},edits:{},combined:{},pronouns:0,asides:0,arrows:0,newTargets:0,direct:0})
const count=(o,key)=>o[key]=(o[key]??0)+1
function observe(row,p){
  const {kind,side,anchorFirst,placementTurn,companion,register,aside}=p.spec
  row.plans++
  row.asides+=Number(aside)
  for(const [slot,k] of Object.entries({sizes:p.context.size,placement:kind,side,first:anchorFirst?'anchor':'subject',
    turn:placementTurn,companion,register}))count(row[slot],k)
  for(const turn of p.trail){
    count(row.edits,turn.intents.length)
    count(row.lookups,turn.calls.length-turn.intents.length)
    row.pronouns+=Number(turn.pronoun)
    for(const c of turn.calls)count(row.actions,c.type)
  }
  const {calls,intents}=p.trail[placementTurn-1]
  const id=calls.find(c=>c.type==='tool.draw-place').args.target
  const fresh=!p.scene.objects.some(o=>o.id===id)
  const draw=calls.some(c=>c.type==='tool.draw-arrow')
  row.newTargets+=Number(fresh)
  row.arrows+=Number(draw)
  row.direct+=Number(intents.length===1)
  count(row.combined,[fresh?'new':'prior',draw?'arrow':'other',side].join('/'))
}
export function inventory(plans,attempts,roster){
  assert.equal(plans.length%100,0)
  const perPacket=[],total=empty(),byFold={},byWriter={},families={},familyFolds={},failures={}
  const seen={id:new Set(),key:new Set(),opening:new Set()}
  for(const a of attempts)count(failures,a.reason)
  for(const family of roster.eligible){
    families[family]={fold:fold(family),plans:0}
    count(familyFolds,fold(family))
  }
  for(let i=0;i<plans.length/100;i++){
    const rows=plans.slice(i*100,i*100+100)
    assert.equal(new Set(rows.map(p=>p.family)).size,100)
    assert.deepEqual(rows.map(p=>p.spec),schedule(i))
    const writer=campaigns[i%3],stats=empty()
    for(const p of rows){
      validatePlan(p)
      assert.equal(p.zone,stage)
      assert.equal(p.fold,families[p.family].fold)
      for(const [k,v] of Object.entries({id:p.id,key:p.key,opening:p.opening.id})){
        assert(v&&!seen[k].has(v))
        seen[k].add(v)
      }
      families[p.family].plans++
      for(const row of [stats,total,byFold[p.fold]??=empty(),byWriter[writer]??=empty()])observe(row,p)
    }
    perPacket.push({packet:i,writer,stats})
  }
  const unique=Object.fromEntries(Object.entries(seen).map(([k,v])=>[k,v.size]))
  const sizes=Object.values(families).map(f=>f.plans)
  return {families,perPacket,summary:{total,byFold,byWriter,unique,familyFolds,failures,
    attempts:attempts.length,exposure:[Math.min(...sizes),Math.max(...sizes)]}}
}
