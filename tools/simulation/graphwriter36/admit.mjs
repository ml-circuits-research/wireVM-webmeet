// Offline admission. An independent graph read must reproduce the frozen labeled effect.
import {isDeepStrictEqual as equal} from 'node:util'
import {assert,section,load,all,store,round,original,plans,attempt,parent,usable,digest,graph} from './core.mjs'
const base=section('writer')
const earlier=Array.from({length:round},(_,k)=>load(section('writer',k)+'decisions.jsonl')).flat()
const pending=all('writer')
const blind=all('reader')
const readers=new Map(blind.map(r=>[r.id,r]))
const raw=load(base+'inputs.jsonl').flatMap(batch=>load(base+'replay/'+batch.i+'.jsonl'))
assert.equal(raw.length,pending.length)
assert.equal(readers.size,pending.filter(usable).length)
const seen=new Set(earlier.filter(t=>t.accepted).map(t=>t.distinct))
const failures={}
function reason(row,tag){
  row.reasons.push(tag)
  failures[tag]=(failures[tag]??0)+1
}
// Duplicate detection for training only. Never derives labels or scores.
const distinct=text=>digest(text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,''))
const decisions=[]
for(const [i,writer] of pending.entries()){
  const {id,p}=writer
  const t=raw[i]
  const reader=readers.get(id)
  assert.equal(t.id,id)
  assert.equal(t.parent,p.id)
  assert.equal(t.code,p.code)
  assert.deepEqual(t.writer,writer.receipt)
  assert.equal(t.policy,'none')
  assert.equal(t.decisions,0)
  assert.equal(t.split,'train')
  const row={id,round,plan:p.id,code:p.code,part:writer.receipt.part,key:writer.receipt.key,
    written:usable(writer),valid:t.valid,matched:false,accepted:false,reasons:[],record:digest(t)}
  if(!row.written){
    assert(!reader&&!t.valid)
    reason(row,'author')
  }else{
    assert.equal(writer.answer.say,t.say)
    row.message=digest(t.say)
    row.distinct=distinct(t.say)
    assert.deepEqual(reader.request,{key:reader.receipt.key,request:t.say})
    row.reader=reader.receipt
    if(reader.error)reason(row,'reader')
    else{
      const a=reader.answer
      try{
        const read=graph(a.nodes,a.arrows)
        const goal=graph(p.labels,p.arrows)
        if(!equal(read.nodes,goal.nodes))reason(row,'blind-labels')
        if(!equal(read.arrows,goal.arrows))reason(row,'blind-arrows')
        if(a.unclear!==false)reason(row,'unclear')
        if(a.extra!==false)reason(row,'extra-effects')
        row.matched=!row.reasons.length
      }catch(e){
        reason(row,'reader-format')
        row.error=e.message
      }
    }
    if(seen.has(row.distinct))reason(row,'duplicate')
  }
  if(t.valid){
    assert.deepEqual(t.after,t.goal)
    assert.equal(t.context.history,0)
    assert.equal(t.targets.at(-1)[1],0)
    assert.equal(t.targets.length,t.calls.length+1)
    assert(t.reply&&t.syntax&&t.replySyntax)
    assert.deepEqual(t.history,[])
    assert.deepEqual(t.dialogue.map(r=>[r.speaker,r.text,r.syntax]),[
      ['user',t.say,t.syntax],['assistant',t.reply,t.replySyntax]])
    const labels=new Map(t.after.objects.filter(o=>o.kind==='node').map(o=>[o.id,o.label]))
    const links=t.after.objects.filter(o=>o.kind==='edge').map(o=>[labels.get(o.start),labels.get(o.end)])
    assert.deepEqual(graph([...labels.values()],links),graph(p.labels,p.arrows))
  }else{
    assert(t.failure)
    if(row.written)reason(row,'execution-'+t.failure.stage)
  }
  row.accepted=!row.reasons.length
  if(row.accepted){
    assert(row.matched&&t.valid)
    seen.add(row.distinct)
  }
  decisions.push(row)
}
const combined=[...earlier,...decisions]
assert.equal(new Set(combined.map(d=>d.id)).size,combined.length)
const groups=plans.map(p=>{
  const all=combined.filter(d=>d.plan===p.id).sort((a,b)=>attempt(a.id)-attempt(b.id))
  assert.deepEqual(all.map(d=>attempt(d.id)),Array.from({length:all.length},(_,i)=>i))
  assert(all.length>=5&&all.length<=10)
  const good=all.filter(t=>t.accepted)
  assert(good.length<=5)
  return {id:p.id,code:p.code,attempts:all.length,accepted:good.map(t=>t.id),
    rejected:all.filter(t=>!t.accepted).map(t=>t.id),remaining:Math.min(10-all.length,5-good.length)}
})
const report={round,plans:digest(load(original+'plans.jsonl')),attempted:decisions.length,
  written:decisions.filter(d=>d.written).length,readable:decisions.filter(d=>d.valid).length,
  matched:decisions.filter(d=>d.matched).length,admitted:decisions.filter(d=>d.accepted).length,failures,
  total:combined.length,accepted:seen.size,covered:groups.filter(g=>g.accepted.length>0).length,
  complete:groups.filter(g=>g.accepted.length===5).length,remaining:groups.reduce((n,g)=>n+g.remaining,0)}
store(base+'decisions.jsonl',decisions)
store(base+'groups.jsonl',groups)
store(base+'report.json',[report])
console.log(report)
