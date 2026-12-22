// Diagnostic only. Use the selected policy on its own training neighbours.
// Reverse storage order on a copy. IDs, geometry, labels and SOP stay fixed.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as equal} from 'node:util'
import {readFileSync,createReadStream,writeFileSync,existsSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {gzipSync,gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {loadCandidate} from '../load.mjs'
const mode=process.argv[2]
assert(['wireVSS','toolVSS'].includes(mode))
const dir=new URL('../../../tests/lineage/simulation/lookup41/balanced45/',import.meta.url)
const root=new URL('../../../runs/',import.meta.url)
const sha=b=>createHash('sha256').update(b).digest('hex')
const zip=new URL('mass38/'+mode+'-mass38-balanced45-731.zip',root)
const sim=gunzipSync(readFileSync(new URL('similar.jsonl.gz',dir)))
const entries=sim.toString().trimEnd().split('\n').map(JSON.parse).filter(c=>c.panel==='short'&&c.near)
const selection=new Map(),index=new Map()
for(const c of entries){
  const {source,id}=c.near
  if(!selection.has(source))selection.set(source,new Set())
  selection.get(source).add(id)
  if(!index.has(id))index.set(id,[])
  index.get(id).push(c.id)
}
const {model,runtime}=await loadCandidate(mode,zip.pathname,undefined,undefined,{reusePrefix:false})
const result=[]
const ordering=scene=>({...scene,objects:[...scene.objects].sort((a,b)=>a.id.localeCompare(b.id))})
const ledger=JSON.parse(readFileSync(new URL('similar.json',dir))).ledger
async function measure(r,reverse){
  const scene=structuredClone(r.scene)
  if(reverse)scene.objects.reverse()
  const state={...start(scene),focus:r.focus??''}
  const syntax=sentences(r.syntax)
  const tx=request(runtime,state,syntax)
  const input=sha(JSON.stringify(tx.enc.features))
  const prediction=await tx.predict(model)
  const check=request(runtime,state,syntax)
  for(const step of r.calls){
    wireTarget(runtime.lib.config,check.enc,step)
    await check.step(step)
  }
  wireTarget(runtime.lib.config,check.enc,null)
  assert.deepEqual(ordering(check.finish().session.scene),ordering(r.after))
  const pass=!prediction.error&&!prediction.session.pending&&equal(ordering(prediction.session.scene),ordering(r.after))
  return {input,pass,error:prediction.error,calls:prediction.calls,decisions:prediction.decisions}
}
try{
  for(const [source,ids] of selection){
    const file=new URL(source.split('/')[1]+'/scene.jsonl',root)
    assert.equal(sha(readFileSync(file)),ledger[source].materialized)
    for await(const line of createInterface({input:createReadStream(file)})){
      const r=JSON.parse(line)
      if(!ids.has(r.id))continue
      assert.equal(r.history.length,0)
      assert.equal(r.split,'train')
      const original=await measure(r,false),reversed=await measure(r,true)
      result.push({source,id:r.id,tests:index.get(r.id),original,reversed})
      if(result.length%50===0)console.log(mode,result.length)
    }
  }
}finally{await runtime.lib.close()}
assert.equal(index.size,result.length)
const raw=result.map(r=>JSON.stringify(r)+'\n').join('')
const n=f=>result.filter(f).length
const counts={mode,weights:sha(readFileSync(zip)),selection:sha(sim),raw:sha(raw),n:result.length,
  differentInput:n(r=>r.original.input!==r.reversed.input),original:n(r=>r.original.pass),reversed:n(r=>r.reversed.pass),
  both:n(r=>r.original.pass&&r.reversed.pass),lost:n(r=>r.original.pass&&!r.reversed.pass),gained:n(r=>!r.original.pass&&r.reversed.pass)}
for(const [name,b] of [['.json',Buffer.from(JSON.stringify(counts,null,2)+'\n')],['.jsonl.gz',gzipSync(raw)]]){
  const path=new URL('reuse-'+mode+name,dir)
  if(existsSync(path))assert.deepEqual(readFileSync(path),b)
  else writeFileSync(path,b,{flag:'wx'})
}
console.log(counts)
