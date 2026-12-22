// Training-only intervention. Move each node label to the next node.
// Measure the first requested roles. Do not change any benchmark data.
import assert from 'node:assert/strict'
import {readFileSync,createReadStream,writeFileSync,existsSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {gzipSync,gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {loadCandidate} from '../load.mjs'

const mode=process.argv[2]
assert(['wireVSS','toolVSS'].includes(mode))
const dir=new URL('../../../tests/lineage/simulation/lookup41/balanced45/',import.meta.url)
const root=new URL('../../../runs/',import.meta.url)
const sha=b=>createHash('sha256').update(b).digest('hex')
const zip=new URL('mass38/'+mode+'-mass38-balanced45-731.zip',root)
const read=name=>readFileSync(new URL(name,dir))
const before=gunzipSync(read('reuse-'+mode+'.jsonl.gz'))
const base=JSON.parse(read('reuse-'+mode+'.json'))
const ledger=JSON.parse(read('similar.json')).ledger
assert.equal(sha(before),base.raw)
assert.equal(sha(readFileSync(zip)),base.weights)
const selection=new Map()
for(const r of before.toString().trimEnd().split('\n').map(JSON.parse)){
  if(!selection.has(r.source))selection.set(r.source,new Map())
  selection.get(r.source).set(r.id,r.original)
}
const {model,runtime}=await loadCandidate(mode,zip.pathname,undefined,undefined,{reusePrefix:false})
const results=[]
const first=calls=>calls.find(c=>c.type!=='tool.draw-find')
async function measure(r,old){
  assert(!r.focus&&!r.history.length&&r.split==='train')
  const scene=structuredClone(r.scene)
  const nodes=scene.objects.filter(o=>o.kind==='node'&&o.label)
  const labels=nodes.map(o=>o.label)
  const ref=first(r.calls),roles=ref.type==='tool.draw-arrow'?['from','to']:['target']
  const source=roles.map(k=>nodes.findIndex(o=>o.id===ref.args[k]))
  if(nodes.length<2||new Set(labels).size!==labels.length||source.includes(-1))return {excluded:'ambiguous labels or target outside nodes'}
  const next=i=>(i+1)%nodes.length
  for(const [i,label] of labels.entries())nodes[next(i)].label=label
  const current=source.map(i=>nodes[next(i)].id)
  const previous=source.map(i=>nodes[i].id)
  const tx=request(runtime,start(scene),sentences(r.syntax))
  const input=sha(JSON.stringify(tx.enc.features))
  assert.notEqual(input,old.input)
  const p=await tx.predict(model)
  function hit(calls,ids){
    const c=first(calls)
    return c?.type===ref.type&&roles.every((k,i)=>c.args[k]===ids[i])
  }
  const reachable=request(runtime,start(scene),sentences(r.syntax))
  let effect
  try{
    const action=structuredClone(ref)
    for(const [i,k] of roles.entries())action.args[k]=current[i]
    await reachable.step(action)
    const end=reachable.finish().session
    effect=!end.pending&&JSON.stringify(end.scene.objects)!==JSON.stringify(scene.objects)
  }catch{effect=false}
  return {input,labels,previous,current,ref,effect,original:hit(old.calls,previous),follows:hit(p.calls,current),
    stays:hit(p.calls,previous),calls:p.calls,error:p.error}
}
try{
  for(const [name,rows] of selection){
    const file=new URL(name.split('/')[1]+'/scene.jsonl',root)
    assert.equal(sha(readFileSync(file)),ledger[name].materialized)
    for await(const line of createInterface({input:createReadStream(file)})){
      const r=JSON.parse(line)
      if(!rows.has(r.id))continue
      results.push({source:name,id:r.id,...await measure(r,rows.get(r.id))})
    }
  }
}finally{await runtime.lib.close()}
assert.equal(results.length,base.n)
const raw=results.map(r=>JSON.stringify(r)+'\n').join('')
function report(rows){
  const n=f=>rows.filter(f).length
  return {n:rows.length,original:n(r=>r.original),after:n(r=>r.follows),sameId:n(r=>r.stays),
    both:n(r=>r.original&&r.follows),stale:n(r=>r.original&&r.stays)}
}
const valid=results.filter(r=>!r.excluded)
const counts={mode,weights:base.weights,reference:base.raw,raw:sha(raw),excluded:results.length-valid.length,
  all:report(valid),changed:report(valid.filter(r=>r.effect)),single:report(valid.filter(r=>r.effect&&r.previous.length===1)),
  arrow:report(valid.filter(r=>r.effect&&r.previous.length===2))}
for(const [name,b] of [['.json',Buffer.from(JSON.stringify(counts,null,2)+'\n')],['.jsonl.gz',gzipSync(raw)]]){
  const path=new URL('rotate-'+mode+name,dir)
  if(existsSync(path))assert.deepEqual(readFileSync(path),b)
  else writeFileSync(path,b,{flag:'wx'})
}
console.log(counts)
