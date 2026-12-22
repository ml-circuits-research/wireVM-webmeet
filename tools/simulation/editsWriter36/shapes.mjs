// Structural diversity and naming exposure in the already admitted pool.
// Parsing SOP wires here only measures the existing readings.
import assert from 'node:assert/strict'
import {sentences} from '../../../models/common/training/translate.mjs'
import {load,digest} from '../backward31/core.mjs'
import {plans,first,save,planHash} from './common.mjs'

const rows=load(first+'accepted.jsonl')
assert.equal(load(first+'report.json')[0].orderedRecords,digest(rows))
function structure(syntax){
  return sentences(syntax).map(wires=>{
    const ids=new Map(wires.map((w,i)=>[w.id,i]))
    return wires.map(w=>[w.type,w.slots.map(([key,kind,value])=>{
      if(kind==='str')return [key,kind]
      if(kind==='atom')return [key,kind,value]
      assert.equal(kind,'ref')
      assert(ids.has(value))
      return [key,kind,ids.get(value)]
    })])
  })
}
const exposure={},seen=new Map()
const shapes=rows.map(q=>{
  const perOp={}
  for(const c of q.calls){
    const used=perOp[c.type]??=new Set()
    for(const id of Object.values(c.args)){
      const obj=q.scene.objects.find(o=>o.id===id)
      if(obj)used.add(obj.label)
    }
    assert(used.size>0)
  }
  const names={}
  for(const [op,used] of Object.entries(perOp)){
    const x=exposure[op]??={texts:0,anyPrior:0,allPrior:0,distinct:0}
    const prior=seen.get(op)??new Set()
    const common=[...used].filter(n=>prior.has(n))
    x.texts++
    if(common.length)x.anyPrior++
    if(common.length===used.size)x.allPrior++
    for(const n of used)prior.add(n)
    x.distinct=prior.size
    seen.set(op,prior)
    names[op]={targets:[...used],alreadySeen:common}
  }
  return {id:q.id,parent:q.parent,shape:digest(structure(q.syntax)),names}
})
const distribution={}
const grouped=plans.map(p=>{
  const items=shapes.filter(q=>q.parent===p.id)
  const distinct=new Set(items.map(r=>r.shape)).size
  distribution[distinct]=(distribution[distinct]??0)+1
  return {parent:p.id,admitted:items.length,distinct,items}
})
const audit={planHash,exposure,distribution,admitted:rows.length,distinct:new Set(shapes.map(r=>r.shape)).size,
  distinctWithinPlans:grouped.reduce((n,p)=>n+p.distinct,0),digest:digest(grouped)}
save(first+'shapes.jsonl',grouped)
save(first+'shapes.json',[audit])
console.log(audit)
