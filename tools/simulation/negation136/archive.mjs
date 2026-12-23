// Open only the two visible development panels. Match the already recorded
// prediction, grade, exact source, assignment and SOP hashes for every ID.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {load,header,hash,json,sha} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/order108/io.mjs'

const pins={
  'order108-full':{
    before:'639232adb88c1c2214f7980ec959ad24d8ff913f777ee93f02250d1784a12b69',
    place:'22b59ead5cf82846b9009ed2342a4c5cbf8fc351cc6334e203061579825f1a6d',
    repair:'ebfb20c5e5de8caaa8ba2eda8e7209e388a094c741f9d2d8780737328af4e989',
    repairPlace:'f98e3e88469b808ca1c138ee7fbf7a471198776b755cdc1d0745768012004366'},
  networks115:{
    'blend86-joint93':'84b239b4317d9e2e030fcde86dfd8e3fb4b83c08e014504a07943527f4e3b60d',
    'repair112-joint93':'b400ebbca28dc185a4f819550fbf2cea3e4bf535a9f7f1ec8074f2bc70066b72'}
}
export const panels=Object.keys(pins)
export const schema='soplang-nlu/schemas/syntax/schema.sop'
export const sourceURL=path=>new URL('../../../../'+path,import.meta.url)
export const helperPaths=['wireVMTools/common/parser.mjs','wireVMTools/common/wires.mjs',
  'wireVMTools/common/source-order.mjs','models/common/circuits.mjs','models/common/assets/runtime.zip',
  'models/common/assets/manifest.json','models/common/archive.mjs'].map(path=>'wireVM-webmeet/'+path)
  .concat(['capacity117/offered.mjs','networks115/io.mjs','networks115/reference.mjs','order108/io.mjs']
    .map(path=>'nlu-demo/benchmarks/webmeet/scripts/context/'+path),schema)
export function sources(){
  const files=Object.fromEntries(helperPaths.map(path=>[path,hash(sourceURL(path))]))
  assert.equal(files[schema],'85994c0dbe9b57d8d4b3da096c080dcd8e13cdabb51694201a9984f55205f71d')
  return files
}

export function open(root,name,files){
  assert(panels.includes(name))
  const path=join(root,name),cache=join(path,'cache')
  const network=name==='networks115',count=network?100:120,assigned=network?2307:2767
  const runs={},proof={name,assigned,policies:{}}
  for(const [arm,digest] of Object.entries(pins[name])){
    const score=join(path,'report-'+arm)
    const summary=join(score,'summary.json')
    assert.equal(hash(summary),digest)
    const s=json(summary)
    assert.equal(s.split,'development')
    assert.equal(s.study,network?'networks115':'order108')
    assert.equal(s.families,69)
    assert(s.allPackets&&s.packets.length===count)
    assert(network?s.oneCurrent&&!s.incomplete:s.oneCandidate&&!s.incompleteRun)
    const variants=(network?s.policies:s.references).current
    assert.equal(Object.keys(variants).length,1)
    const [[key,p]]=Object.entries(variants)
    assert.equal(sha(JSON.stringify(p)),key)
    assert.equal(p.mode,'wireVSS')
    assert(p.circuits&&p.projection.base==='boundary'&&p.actualPredictions&&!p.teacherForcing)
    assert(p.nominalSpans&&!p.segmentValues&&!p.targetHints&&!p.endpointHints)
    for(const file of ['wireVMTools/common/wires.mjs','wireVMTools/common/source-order.mjs',
      'models/common/circuits.mjs','models/common/assets/runtime.zip'])
      assert.equal(files['wireVM-webmeet/'+file],p.sources[file])
    proof.reader??=p.reader
    assert.deepEqual(proof.reader,p.reader)
    proof.policies[arm]={summary:digest,key,stage:p.stage,variant:p.variant,weights:p.weights,
      rules:p.rules,source:sha(JSON.stringify(p.sources)),grade:sha(JSON.stringify(s.source))}
    runs[arm]={score,s,p,key,dir:join(path,arm)}
  }
  const keys=Object.keys(runs)
  function* rows(){
    const ids=new Set(),pairs=[]
    for(let i=0;i<count;i++){
      const q=load(cache,i,'input'),p=load(cache,i,'grade')
      const input=hash(header(cache,i,'input')),label=hash(header(cache,i,'grade'))
      pairs.push([input,label])
      assert.equal(q.meta.grade,p.meta.raw)
      assert.equal(q.rows.length,p.rows.length)
      assert.equal(q.meta.split,'development')
      assert.deepEqual(q.meta.reader,proof.reader)
      const outputs={}
      for(const [arm,run] of Object.entries(runs)){
        const packet=run.s.packets[i]
        assert.equal(packet.index,i)
        assert.equal(packet.n,q.rows.length)
        assert.equal(hash(header(run.score,i,'score')),network?packet.score:packet.proof)
        const g=load(run.score,i,'score')
        assert.equal(g.meta.raw,packet.raw)
        assert.equal(g.meta.input,input)
        assert.equal(g.meta.label,label)
        assert.equal(g.meta.policy,run.key)
        assert.deepEqual(g.meta.source,run.s.source)
        assert.equal(g.meta.run,hash(header(run.dir,i,'actual')))
        const a=load(run.dir,i,'actual')
        assert.equal(a.meta.input,input)
        assert.deepEqual(a.meta.policy,run.p)
        assert(a.rows.length===q.rows.length&&g.rows.length===q.rows.length)
        outputs[arm]={g:g.rows,a:a.rows}
      }
      for(const [j,query] of q.rows.entries()){
        const id=query.id,plan=p.rows[j]
        assert.equal(id,plan.id)
        assert(!ids.has(id))
        ids.add(id)
        const actual={},grades={}
        for(const arm of keys){
          const {g,a}=outputs[arm]
          assert.equal(id,g[j].id)
          assert.equal(id,a[j].id)
          assert.equal(plan.program,g[j].program)
          assert.equal(plan.kind,g[j].kind)
          actual[arm]=a[j].whole
          grades[arm]=network?g[j].current:g[j].whole
          if(grades[arm].observed)assert(actual[arm].invoked&&actual[arm].scene)
          if(!network)assert.deepEqual(grades[arm].markers.items,grades[keys[0]].markers.items)
        }
        yield {packet:i,offset:j,query,plan,actual,grades}
      }
    }
    assert.equal(ids.size,assigned)
    proof.input=sha(JSON.stringify(pairs))
  }
  const verify=table=>{
    for(const [arm,{s}] of Object.entries(runs)){
      const expected=network?s.current:s.aggregate.whole
      for(const k of ['remark','edit']){
        const e=expected[network&&k==='remark'?'noEdit':k],t=table[k].arms[arm]
        assert.equal(table[k].assigned,network?e.assigned:e.n)
        assert.equal(t.observed,e.observed)
        assert.equal(t.changed,network?e.observed-e.unchanged:e.changed)
        assert.equal(t.exact,e.exactBoard)
        assert.equal(t.complete,network?e.completeSemantic:e.complete)
      }
    }
  }
  return {network,proof,rows,keys,verify}
}
