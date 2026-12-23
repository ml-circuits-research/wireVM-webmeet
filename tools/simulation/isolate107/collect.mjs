// Training labels only. No natural-language author text is used. The
// registry supplies packed target digests and exact admitted scene lines.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createWriteStream,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {once} from 'node:events'
import {finished} from 'node:stream/promises'
import {createGzip,gunzipSync} from 'node:zlib'
import {sentences} from '../../../models/common/training/translate.mjs'
import {unpack} from '../../../models/common/archive.mjs'
import {perception} from '../../../wireVMTools/common/wires.mjs'
import {islands,provenance} from './islands.mjs'

const root=resolve(import.meta.dirname,'../../..')
const [arg,...more]=process.argv.slice(2)
if(!arg||more.length)throw Error('Pass a new destination under runs/isolate107')
const dst=resolve(arg)
if(!dst.startsWith(join(root,'runs/isolate107')+'/'))throw Error('Expected runs/isolate107/<study>')
const sha=v=>createHash('sha256').update(v).digest('hex')
const token=v=>sha(JSON.stringify(v))
const pin=(file,hash)=>{
  const bytes=readFileSync(join(root,file))
  assert.equal(sha(bytes),hash,file)
  return bytes
}
const version='isolate107.v1'
const base='runs/order106/coverage/'
const registry='1893e34046912f112625ec0e8d69185daefd1b94b09135e24aae035623a17988'
const census=JSON.parse(pin(base+'manifest.json',registry))
assert(census.complete&&census.split==='train'&&census.study==='order106')
const stage=census.stages.blend86
assert.equal(stage.schedule,'919eae928db8458a9fb69a3babed7e6396d143c3b5c7f9bc1136b65fa2b05a46')
const source=JSON.parse(pin('tests/lineage/simulation/blend86/schedule.json',stage.schedule))
assert.equal(source.rows,217041)
assert.deepEqual(stage.sources,Object.keys(source.sources))
const menu='073c67869678346144c9e1ffd9c20e2dd921b75c5f49db03ff95c4bf6a8d3f90'
const asset=pin('models/common/assets/runtime.zip',menu)
const archive=await unpack(Uint8Array.from(asset).buffer)
const {host}=JSON.parse(new TextDecoder().decode(archive.get('menu')))
Object.assign(host,{nominalSpans:true,sourceOrder:true})
const files=Object.fromEntries(['tools/simulation/isolate107/collect.mjs','tools/simulation/isolate107/islands.mjs',
  'models/common/training/translate.mjs','models/common/archive.mjs','wireVMTools/common/wires.mjs',
  'wireVMTools/common/source-order.mjs','wireVMTools/common/parser.mjs'].map(p=>[p,sha(readFileSync(join(root,p)))]))
mkdirSync(join(root,'runs/isolate107'),{recursive:true})
mkdirSync(dst)
const gzip=createGzip({level:5}),dest=createWriteStream(join(dst,'records.jsonl.gz'),{flags:'wx'})
const done=finished(dest)
gzip.pipe(dest)
const counts={},sources={},writers={},families=new Set()
const add=(t,k,n=1)=>{t[k]=(t[k]??0)+n}
const stats=(out,reason,n=1)=>{add(counts,reason,n);add(out,reason,n)}
const pooled={}

for(const [serial,key] of stage.sources.entries()){
  const item=source.sources[key],input=census.sources[key]
  assert.equal(item.rows,input.rows)
  assert.equal(item.trace,input.trace)
  if(item.packed)assert.equal(item.packed,input.data)
  const outcomes={}
  sources[key]={file:input.file,hash:input.hash,source:input.accepted,rows:item.rows,outcomes}
  if(!input.scene){
    stats(outcomes,'noAdmittedScene',input.rows)
    continue
  }
  assert.equal(input.activeOperations,input.decisions)
  assert.equal(item.accepted,input.accepted)
  const ledger=gunzipSync(pin(base+input.file,input.hash)).toString().trimEnd().split('\n')
  const scene=pin(input.scene,input.accepted).toString().trimEnd().split('\n')
  assert.equal(ledger.length,item.rows)
  let previous=-1
  for(const [row,line] of ledger.entries()){
    const rec=JSON.parse(line)
    assert.equal(rec.row,row)
    assert(Number.isInteger(rec.sceneLine)&&rec.sceneLine>previous)
    previous=rec.sceneLine
    if(!rec.sourceOrder){stats(outcomes,'noCoordinates');continue}
    if(!(rec.mass>0)){stats(outcomes,'masked');continue}
    const point=JSON.parse(scene[rec.sceneLine])
    assert.equal(point.split,'train')
    for(const field of ['id','parent','writer'])assert.equal(point[field],rec[field])
    assert(typeof rec.parent==='string'&&rec.parent.length>0)
    assert.equal(token(point.syntax),rec.input)
    assert.equal(token(point.calls),rec.labels)
    assert.deepEqual(point.calls.map(c=>c.type.replace(/^tool\.draw-/u,'')),rec.ops)
    const reading=sentences(point.syntax,point.sourceOrder)
    const graph=islands(reading)
    if(graph.reason!=='candidate'){stats(outcomes,graph.reason);continue}
    const inputs=perception(host,reading,0)
    const owners=provenance(graph,inputs)
    const candidates=Array(graph.groups.length).fill(0)
    for(const owner of owners.values())if(owner!==null)candidates[owner]++
    if(candidates.some(n=>!n)){stats(outcomes,'emptyGroup');continue}
    const targets=new Set(),bindings=[]
    let missing=0,unresolved=0
    for(const [index,call] of point.calls.entries())for(const [slot,id] of Object.entries(call.args)){
      if(!owners.has(id)){
        if(id.startsWith('literal.'))missing++
        continue
      }
      const owner=owners.get(id)
      if(owner===null){unresolved++;continue}
      targets.add(owner)
      bindings.push([index,slot,owner])
    }
    if(missing||unresolved){stats(outcomes,missing?'missingPointer':'uncertainPointer');continue}
    const status=targets.size===1?'oneOwner':targets.size?'severalOwners':'noOwner'
    stats(outcomes,status)
    const type=point.calls.some(c=>c.type.startsWith('tool.draw-'))?
      (point.calls.every(c=>c.type.startsWith('tool.draw-'))?'drawing':'mixed'):'noDrawing'
    add(pooled,type+'/'+status)
    add(writers[rec.writer]??={},status)
    families.add(rec.parent)
    const fields={serial,row,id:rec.id,parent:rec.parent,writer:rec.writer,fold:parseInt(sha(rec.parent).slice(0,8),16)%5,
      trace:rec.traceLine,grade:rec.grade,labels:rec.labels,status,type,
      entries:graph.groups.map((g,i)=>({x:g.features,y:Number(targets.has(i)),n:candidates[i]})),
      separated:graph.separated,extra:graph.other,bindings}
    if(!gzip.write(JSON.stringify(fields)+'\n'))await once(gzip,'drain')
  }
  if(serial%10===0)console.log('Sources processed',serial+1,'of',stage.sources.length)
}
gzip.end()
await done
assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),source.rows)
const summary={version,split:'train',stage:'blend86',schedule:stage.schedule,registry,menu,files,
  rows:source.rows,families:families.size,counts,pooled,writers,sources,
  records:sha(readFileSync(join(dst,'records.jsonl.gz')))}
writeFileSync(join(dst,'inputs.json'),JSON.stringify(summary,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify({counts,pooled,families:families.size,records:summary.records}))
