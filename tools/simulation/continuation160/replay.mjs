// Compare parameter handling on the same committed decisions. This is not
// a model run. No reference data reaches the resolver or the tool inputs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import {recover} from '../clause148/events.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {arrowParameters} from '../../../wireVMTools/diagram/parameters/arrow.mjs'
import {base,packets,load,document,hash,save} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/sketch139/io.mjs'
const dir=join(base,'runs/continuation160')
const source=join(base,'runs/sketch139')
const group=process.argv[2]
assert(group&&/^[A-Za-z0-9]+$/.test(group))
const results=[],counts={}
function count(t,k){t[k]=(t[k]??0)+1}
function inspect(input,actual){
  const run=actual.whole
  if(!run.scene||!run.steps?.length)return []
  const {original,parts}=recover(input.whole,run.regions??[[input.whole.sourceOrder]])
  const output=[]
  const scene={objects:[]}
  const lookup=id=>scene.objects.find(o=>o.id===id)?.label
  for(const [i,step] of run.steps.entries()){
    if(step.error)continue
    const sub=parts[i]
    if(parts.length>1)sub.completeReading=original
    const ctx=requestScope(sub)
    for(const c of step.receipts??[]){
      const r=c.resolution
      if(!r)continue
      if(c.type==='tool.draw-node'&&c.status==='changed'){
        const id=c.rows.find(k=>/^obj[0-9]+$/.test(k))
        assert(id)
        scene.objects.push({id,label:r.resolved.name,kind:'node'})
      }
      if(c.type==='tool.draw-find'&&c.status==='found'&&r.resolved?.objects?.length===1)
        ctx.references.push({id:r.resolved.objects[0],query:r.resolved.query})
      if(c.type==='tool.draw-arrow'&&c.status==='changed'){
        const a=r.hint,b=r.resolved
        if(a.from!==a.to&&lookup(a.from)&&lookup(a.to)){
          const names=x=>[lookup(x.from),lookup(x.to)]
          let note
          try{note=arrowParameters(scene,a,ctx)}catch(e){
            if(!e.resolution)throw e
            note=e.resolution
          }
          const v=note.resolved
          if(v)assert.deepEqual([v.from,v.to].sort(),[a.from,a.to].sort())
          output.push({part:i,position:c.position,hint:names(a),before:names(b),after:v?names(v):null,
            reason:r.reason,proposed:note.reason,used:note.used,source:note.source})
          ctx.notes.push(note)
          continue
        }
      }
      ctx.notes.push(r)
    }
  }
  return output
}
function grade(p,row,t){
  const hit=pair=>pair&&p.arrows.some(([a,b])=>pair[0]===a&&pair[1]===b)
  const correct=hit(row.before),after=hit(row.after)
  count(t,'calls')
  if(correct)count(t,'before')
  if(after)count(t,'after')
  if(!row.after)count(t,'question')
  if(!correct&&after)count(t,'gained')
  if(correct&&!after)count(t,'lost')
  if(row.before[0]!==row.after?.[0])count(t,'changed')
}
for(const i of packets()){
  const src=load(join(source,'cache'),i,'input').rows
  for(const stage of ['sketch127','whole']){
    const {rows}=load(stage==='whole'?join(dir,stage):join(source,stage),i,'actual')
    const outputs=rows.map((a,j)=>inspect(src[j],a))
    const labels=load(join(source,'cache/targets'),i,'grade').rows
    const totals=counts[stage]??={}
    for(const [j,actions] of outputs.entries()){
      const p=labels[j]
      assert.equal(p.id,rows[j].id)
      for(const item of actions)grade(p,item,totals)
      if(actions.length)results.push({stage,id:p.id,actions})
    }
    counts[stage]=totals
  }
}
const proof=save(join(dir,group+'.jsonl.gz'),gzipSync(results.map(x=>JSON.stringify(x)+'\n').join('')))
document(join(dir,group+'.json'),{counts,proof,runner:hash(new URL(import.meta.url)),tool:hash(join(base,'wireVMTools/diagram/parameters/arrow.mjs'))})
console.log(counts)
