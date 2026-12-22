// Count distinct SOP structures and repeated labels in archive order. No raw language analysis.
import {assert,load,original,store,digest,plans} from './core.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
const accepted=load(original+'accepted.jsonl')
const seen=new Map(),byOperation={},ids=new Map()
for(const t of accepted){
  const wires=sentences(t.syntax)
  const shape=digest(wires.map(row=>row.map(w=>[w.type,w.slots.map(([key,kind,value])=>
    [key,kind,kind==='str'?null:value])])))
  if(!ids.has(t.parent))ids.set(t.parent,[])
  ids.get(t.parent).push({id:t.id,shape})
  const vertices=t.after.objects.filter(o=>o.kind==='node')
  const byId=new Map(vertices.map(o=>[o.id,o.label]))
  const operations=[
    ['tool.draw-node',vertices.map(o=>o.label)],
    ['tool.draw-arrow',t.calls.filter(c=>c.type==='tool.draw-arrow').flatMap(c=>[byId.get(c.args.from),byId.get(c.args.to)])]
  ]
  for(const [op,labels] of operations){
    if(!labels.length)continue
    assert(labels.every(Boolean))
    const count=byOperation[op]??={texts:0,anySeen:0,allSeen:0,occurrences:0,priorOccurrences:0,
      labels:0,maximumTextsWithLabel:0}
    if(!seen.has(op))seen.set(op,new Map())
    const history=seen.get(op)
    count.texts++
    count.anySeen+=Number(labels.some(l=>history.has(l)))
    count.allSeen+=Number(labels.every(l=>history.has(l)))
    count.occurrences+=labels.length
    count.priorOccurrences+=labels.filter(l=>history.has(l)).length
    for(const label of new Set(labels)){
      const n=(history.get(label)??0)+1
      history.set(label,n)
      count.maximumTextsWithLabel=Math.max(count.maximumTextsWithLabel,n)
    }
    count.labels=history.size
  }
}
const rows=plans.map(({id,code})=>{
  const replies=ids.get(id)??[]
  return {id,code,replies,distinctShapes:new Set(replies.map(t=>t.shape)).size}
})
const shapes={}
for(const r of rows)shapes[r.distinctShapes]=(shapes[r.distinctShapes]??0)+1
const report={byOperation,shapes,shapeCount:rows.reduce((n,r)=>n+r.distinctShapes,0)}
store(original+'variation.json',[report])
store(original+'variation.jsonl',rows)
console.log(report)
