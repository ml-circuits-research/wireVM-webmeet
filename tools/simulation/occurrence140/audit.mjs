// Join only saved networks115 observations. The regions134 record pins the
// original control and both alternatives without requiring a live registry.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {load,header,hash,sha,json,packets} from
  '../../../../nlu-demo/benchmarks/webmeet/scripts/context/networks115/io.mjs'
import {observe} from './measure.mjs'
import {summarize} from './tables.mjs'

const [root,output,check,...extra]=process.argv.slice(2)
assert(root&&output&&(!check||check==='--verify')&&!extra.length,
  'Usage: node audit.mjs NETWORKS_ROOT OUTPUT [--verify]')
const source='tests/lineage/simulation/regions134/full/summary.json'
const parent=new URL('../../../'+source,import.meta.url)
const pin='55043170420be43f02ebb9f210a2d8042c2ed665eb07706ebfb3bf3d4be8723c'
assert.equal(hash(parent),pin)
const reference=json(parent)
const {archive}=reference
const {control,scorer,inputProof,collection}=archive
const arms=['B','I','C']
const entries=fn=>Object.fromEntries(arms.map(k=>[k,fn(k)]))
const inputs=entries(k=>archive.runs[k])
const hashObject=x=>sha(JSON.stringify(x))
assert.equal(archive.split,'development')
assert(control.actualPredictions&&!control.teacherForcing&&control.mode==='wireVSS')
const helpers=Object.fromEntries(['networks115/io','order108/io','capacity117/trace'].map(name=>{
  const p='nlu-demo/benchmarks/webmeet/scripts/context/'+name+'.mjs'
  const value=hash(new URL('../../../../'+p,import.meta.url))
  assert.equal(value,reference.helpers[p])
  return [p,value]
}))
for(const [path,digest] of Object.entries({
  'tools/simulation/spans132/literals.mjs':'191bdf290c512d284baad7734cf5f3cffdb34c90daadd47c7973856cd0937442',
  'wireVMTools/common/wires.mjs':'4f36b8fcf5adab58333347e9ec5e88c50cb831bbd86663e805eab7cb16f32016'
})){
  assert.equal(hash(new URL('../../../'+path,import.meta.url)),digest)
  helpers['wireVM-webmeet/'+path]=digest
}

const reports=entries(k=>{
  const {run,policy,report}=inputs[k]
  const path=join(root,'report-'+run,'summary.json')
  assert.equal(hash(path),report)
  const s=json(path)
  assert.equal(s.collection,collection)
  assert.equal(s.split,'development')
  assert.deepEqual(s.source,scorer)
  assert(s.allPackets&&s.oneCurrent&&!s.incomplete)
  assert.equal(s.packets.length,100)
  assert.equal(hashObject(s.packets.map(p=>[p.input,p.label])),inputProof)
  const p=s.policies.current[policy]
  assert.equal(hashObject(p),policy)
  assert.equal(p.weights,control.weights)
  assert.deepEqual(p.rules,control.rules)
  assert.deepEqual(p.projection,inputs[k].projection)
  return s.packets
})

const seen=new Set(),rows=[],cache=join(root,'cache')
for(const i of packets()){
  const q=load(cache,i,'input'),p=load(cache,i,'grade')
  const ih=hash(header(cache,i,'input')),lh=hash(header(cache,i,'grade'))
  assert.equal(q.meta.grade,p.meta.raw)
  assert.deepEqual(q.rows.map(r=>r.id),p.rows.map(r=>r.id))
  const result=entries(k=>{
    const {run,policy}=inputs[k]
    const f=reports[k][i],a=join(root,run),s=join(root,'report-'+run)
    assert.equal(f.index,i)
    assert.equal(f.input,ih)
    assert.equal(f.label,lh)
    assert.equal(f.run,hash(header(a,i,'actual')))
    assert.equal(f.score,hash(header(s,i,'score')))
    const raw=load(a,i,'actual'),score=load(s,i,'score')
    assert.equal(raw.meta.input,ih)
    assert.equal(hashObject(raw.meta.policy),policy)
    assert.equal(score.meta.raw,f.raw)
    assert.equal(score.meta.run,f.run)
    assert.equal(score.meta.policy,policy)
    assert.equal(score.meta.label,lh)
    for(const batch of [raw,score])assert.deepEqual(batch.rows.map(r=>r.id),p.rows.map(r=>r.id))
    return {raw:raw.rows,score:score.rows}
  })
  for(const [offset,plan] of p.rows.entries()){
    const {id,kind,graph,layout}=plan
    assert(!seen.has(id))
    seen.add(id)
    const outcomes=entries(k=>{
      const {raw,score}=result[k],grade=score[offset].current
      assert.equal(grade.observed,grade.status==='observed')
      if(!plan.arrows.length)return {status:grade.status}
      return observe(q.rows[offset],plan,raw[offset].whole,grade)
    })
    assert.equal(new Set(arms.map(k=>outcomes[k].status)).size,1)
    rows.push({id,i,offset,kind,graph,layout,n:plan.arrows.length,...outcomes})
  }
}
assert.equal(seen.size,2307)
const results=summarize(rows)
assert.deepEqual(results.status,reference.status.B)
const code=Object.fromEntries(['measure','tables','audit'].map(name=>
  [name+'.mjs',hash(new URL('./'+name+'.mjs',import.meta.url))]))
const raw=rows.map(r=>JSON.stringify(r)+'\n').join('')
const summary={study:'occurrence140',visibility:'development',stage:control.stage,model:control.mode,
  weights:control.weights,source,pin,inputProof,inputs,code,helpers,records:{n:rows.length,raw:sha(raw)},...results}
const report=join(output,'summary.json'),evidence=join(output,'rows.jsonl.gz')
if(check){
  assert.deepEqual(summary,json(report))
  assert.equal(gunzipSync(readFileSync(evidence)).toString(),raw)
}else{
  mkdirSync(output)
  writeFileSync(evidence,gzipSync(raw,{level:9}),{flag:'wx'})
  writeFileSync(report,JSON.stringify(summary,null,2)+'\n',{flag:'wx'})
}
console.log(JSON.stringify({output,rows:rows.length,verified:!!check,sha:sha(raw)}))
