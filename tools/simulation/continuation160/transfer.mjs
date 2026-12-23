// A separate population with populated diagrams. Freeze all other decisions.
// Only the original archived SOP and the selected IDs are visible to the resolver.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {recover} from '../clause148/events.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {arrowParameters} from '../../../wireVMTools/diagram/parameters/arrow.mjs'
import {base,packets,load,document,hash,save,header} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/networks115/io.mjs'

const root=join(base,'runs/continuation160'),src=join(root,'networks')
const output=[],tally={},verified=[]
const old=process.argv[2]==='before'
const tag=old?'transfer-before':'transfer'
const count=k=>tally[k]=(tally[k]??0)+1
const name='repair112-joint93-base145'
function changes(input,run){
  if(!run.steps?.length)return []
  const {parts,original}=recover(input.whole,run.regions)
  assert.equal(parts.length,run.steps.length)
  const nodes=new Map(input.scene.objects.filter(o=>o.kind==='node').map(o=>[o.id,o.label]))
  const calls=[]
  for(const [part,step] of run.steps.entries()){
    if(step.error)continue
    const scope=requestScope(parts[part])
    if(!old&&parts.length>1)scope.completeReading=original
    const log=new Map(step.observations.map(w=>[w.id,w]))
    for(const c of step.receipts??[]){
      let note=c.resolution
      if(c.type==='tool.draw-find'&&c.status==='found'&&note?.resolved?.objects?.length===1)
        scope.references.push({id:note.resolved.objects[0],query:note.resolved.query})
      if(c.type==='tool.draw-arrow'&&c.status==='changed'){
        count('changedArrows')
        const hint=note.hint
        if(hint.from===hint.to)count('duplicatedId')
        else{
          assert(nodes.has(hint.from)&&nodes.has(hint.to))
          const scene={objects:Array.from(nodes,([id,label])=>({id,label,kind:'node'}))}
          const labels=x=>[nodes.get(x.from),nodes.get(x.to)]
          const before=labels(note.resolved)
          try{note=arrowParameters(scene,hint,scope)}catch(e){
            if(!e.resolution)throw e
            note=e.resolution
          }
          const v=note.resolved
          if(v)assert.deepEqual([v.from,v.to].sort(),[hint.from,hint.to].sort())
          const after=v?labels(v):null
          if(old)assert.deepEqual(before,after,input.id)
          calls.push({part,position:c.position,before,after,hint:labels(hint),source:note.source,reason:note.reason})
        }
      }
      if(note)scope.notes.push(note)
      for(const w of (c.rows??[]).map(id=>log.get(id)).filter(Boolean)){
        if(w.type==='draw.node'&&!nodes.has(w.id))nodes.set(w.id,get(w,'label'))
        if(w.type==='draw.view'&&nodes.has(get(w,'object')))nodes.set(get(w,'object'),get(w,'label'))
        if(w.type==='draw.result'||w.type==='draw.changes')for(const id of all(w,'removed'))nodes.delete(id)
      }
    }
  }
  return calls
}
for(const i of packets()){
  const inputs=load(join(src,'cache'),i,'input')
  const actual=load(join(src,name),i,'actual')
  const {policy}=actual.meta
  assert.equal(policy.weights,'850429283a01207bc0bfbac30364a723a9b910ab122e565f413335e5e8368a1b')
  assert.equal(actual.meta.input,hash(header(join(src,'cache'),i,'input')))
  const records=inputs.rows.map((q,j)=>{
    const r=actual.rows[j]
    assert.equal(q.id,r.id)
    return {id:q.id,calls:changes(q,r.whole)}
  })
  const grades=load(join(src,'cache'),i,'grade')
  verified.push([inputs.meta.raw,actual.meta.raw,grades.meta.raw])
  for(const [j,r] of records.entries()){
    count('assigned')
    const g=grades.rows[j]
    assert.equal(r.id,g.id)
    const hit=x=>x&&g.arrows.some(([a,b])=>a===x[0]&&b===x[1])
    for(const a of r.calls){
      count('distinct')
      if(hit(a.before))count('before')
      if(hit(a.after))count('after')
      if(!hit(a.before)&&hit(a.after))count('gained')
      if(hit(a.before)&&!hit(a.after))count('lost')
      if(!hit(a.before)&&!hit(a.after)&&a.after?.[0]!==a.before[0])count('neither')
    }
    output.push(r)
  }
}
const raw=save(join(root,tag+'.jsonl.gz'),gzipSync(output.map(x=>JSON.stringify(x)+'\n').join('')))
document(join(root,tag+'.json'),{tally,raw,verified,code:hash(new URL(import.meta.url)),name,old})
console.log(tally)
