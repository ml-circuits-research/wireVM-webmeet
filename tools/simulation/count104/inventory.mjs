// Every class count is a count of distinct witnessed plans unless marked as a
// step, cardinal option, or object. No writer has supplied a message yet.
import assert from 'node:assert/strict'
import {digest} from '../backward31/core.mjs'
import {campaigns,fold} from './design.mjs'
import {validatePlan} from './verify.mjs'

const inc=(obj,key,n=1)=>obj[key]=(obj[key]??0)+n
const hist=vals=>vals.reduce((h,v)=>(inc(h,v),h),{})
const distinct=xs=>new Set(xs).size
const table=()=>({plans:0,classes:{},roles:{},board:{},order:{},forms:{},quantity:{},numericNames:{},
  nuisance:{},options:{},formats:{},quotes:{},oldMentions:{},distractorPosition:{},worldLabels:{},
  calls:{},operations:{},decisions:0,created:0,revisions:0,maxControlPositions:0})

function observe(p,t){
  const c=p.context,[unit]=p.trail
  t.plans++
  inc(t.classes,c.kind)
  inc(t.board,c.kind+'/'+(c.blank?'empty':'occupied'))
  inc(t.order,c.kind+'/'+c.order)
  inc(t.forms,c.kind+'/'+c.form)
  if(c.kind==='count')inc(t.quantity,c.value)
  if(c.kind==='name'){
    inc(t.numericNames,c.value)
    inc(t.quotes,c.quote)
  }
  if(c.format)inc(t.formats,c.kind+'/'+c.format)
  inc(t.options,c.kind+'/'+c.numbers.length)
  inc(t.nuisance,c.kind+'/'+c.mentions.some(m=>m.role==='aside'))
  inc(t.oldMentions,c.kind+'/'+c.mentions.some(m=>m.role==='present'))
  for(const m of c.mentions)if(m.where)inc(t.distractorPosition,m.role+'/'+m.where)
  for(const r of c.numbers)inc(t.roles,r.role+'/'+r.form)
  const existing=p.scene.objects.filter(o=>o.kind==='node')
  inc(t.worldLabels,existing.length)
  for(const call of unit.calls)inc(t.operations,call.type)
  inc(t.calls,unit.calls.length)
  t.decisions+=unit.proof.targets.length
  t.created+=unit.proof.steps.reduce((n,s)=>n+s.created.length,0)
  t.revisions+=unit.proof.steps.filter(s=>s.created.length).length
  t.maxControlPositions=Math.max(t.maxControlPositions,unit.proof.positions)
}

export function inventory(rows,attempts,roster){
  const total=table(),byWriter={},byFold={},families={},perPacket=[]
  const eligible=new Set(roster.eligible)
  const namedLabels=new Set(),oldLabels=new Set()
  assert(rows.length===100||rows.length===3000)
  for(const [i,p] of rows.entries()){
    validatePlan(p)
    const packet=Math.floor(i/100),campaign=campaigns[packet%3]
    assert(eligible.has(p.family))
    assert.equal(fold(p.family),p.fold)
    assert.equal(p.id,'count104-'+String(i).padStart(4,'0'))
    const family=families[p.family]??={fold:p.fold,classes:{},writers:{},plans:0}
    assert.equal(family.fold,p.fold)
    inc(family.classes,p.context.kind)
    inc(family.writers,campaign)
    family.plans++
    for(const goal of p.goals)if(goal.kind==='name')namedLabels.add(goal.label)
    for(const obj of p.scene.objects)if(obj.kind==='node')oldLabels.add(obj.label)
    for(const item of [total,byWriter[campaign]??=table(),byFold[p.fold]??=table()])observe(p,item)
    if(i%100===99){
      const group=rows.slice(i-99,i+1)
      const classes=hist(group.map(q=>q.context.kind))
      assert.deepEqual(classes,{count:40,name:40,remark:20})
      assert.equal(distinct(group.map(q=>q.family)),100)
      perPacket.push({packet,campaign,classes,folds:hist(group.map(q=>q.fold)),
        calls:hist(group.map(q=>q.trail[0].calls.length))})
    }
  }
  const seen=Object.keys(families)
  const occupied=rows.filter(p=>!p.context.blank)
  const unique={plans:distinct(rows.map(p=>p.key)),programs:distinct(rows.map(p=>p.program)),
    effectsRequested:distinct(rows.map(p=>p.semantic)),populatedBoard:distinct(occupied.map(p=>digest(p.scene))),
    namedLabels:namedLabels.size,priorLabels:oldLabels.size}
  for(const key of ['plans','programs','effectsRequested'])assert.equal(unique[key],rows.length)
  assert.equal(unique.populatedBoard,occupied.length)
  if(rows.length===3000){
    assert.equal(seen.length,eligible.size)
    assert.deepEqual(total.classes,{count:1200,name:1200,remark:600})
    assert.equal(total.board['count/empty'],400)
    assert.equal(total.board['name/empty'],400)
    assert.equal(total.revisions,3600)
    for(const t of Object.values(byWriter)){
      assert.equal(t.plans,1000)
      assert.equal(Object.keys(t.quantity).length,100)
      assert.deepEqual(t.quantity,t.numericNames)
    }
    for(const kind of ['count','name']){
      const blank=rows.filter(r=>r.context.kind===kind&&r.context.blank&&r.context.order==='alone')
      assert.equal(blank.length,100)
      assert.equal(distinct(blank.map(r=>r.context.value)),100)
      const coverage=hist(rows.filter(r=>r.context.kind===kind).map(r=>r.context.value+'/'+r.context.form))
      assert.equal(Object.keys(coverage).length,200)
    }
  }
  const summary={total,byWriter,byFold,unique,familyCount:seen.length,familyFolds:hist(seen.map(fold)),
    familyExposure:hist(seen.map(k=>families[k].plans)),attempts:attempts.length,
    reasons:hist(attempts.map(a=>a.reason.split('\n')[0]))}
  return {summary,families,perPacket}
}
