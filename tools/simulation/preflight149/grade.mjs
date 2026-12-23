// Independent byte comparison over the frozen selection and the completed
// browser tape. There is no reader, policy or editor invocation here.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {open,read,sha,line,save,tape,archive,panelSha,sampleSha,here} from './evidence.mjs'
import {compare} from './compare.mjs'

function inc(a,key,n=1){a[key]=(a[key]??0)+n}
function summarize(rows){
  const attempts={},equal={},counts={},errors={},pairs={}
  for(const r of rows){
    for(const [k,v] of Object.entries(r.checks))if(v!==null){
      assert.equal(typeof v,'boolean')
      inc(attempts,k);inc(equal,k,Number(v))
    }
    for(const [k,n] of Object.entries(r.n))inc(counts,k,n)
    for(const e of r.errors)inc(errors,e.phase)
    for(const p of r.pairs){
      const cohort=['all',p.order,p.repeated?'repeated':'withoutRepeats']
      if(r.n.split)cohort.push('split')
      for(const label of cohort){
        const group=pairs[label]??={total:0,intact:{},first:{},projected:{},transition:{}}
        group.total++
        for(const action of ['intact','first','projected'])inc(group[action],p[action])
        inc(group.transition,p.intact+'-'+p.projected)
      }
    }
  }
  return {counts,equal,attempts,pairs,errors}
}

function slices(rows){
  const subsets=new Map()
  for(const row of rows){
    const f=row.features
    const keys=['all','family/'+row.family,'split/'+row.n.split]
    for(const k of ['populated','history','order','repeatedEndpoint','sharedNode','repeatedAny',
      'overlap','multipleWords','alternatives','literal','symbol','boundary','arrows','recovery']){
      if(f[k]!==null)keys.push(k+'/'+String(f[k]))
    }
    for(const key of keys){
      if(!subsets.has(key))subsets.set(key,[])
      subsets.get(key).push(row)
    }
  }
  return Object.fromEntries([...subsets.entries()].map(([key,row])=>[key,summarize(row)]))
}

const {base,panel}=open(process.argv[2])
const liveSha='ccb5da1a24be7a1cdf04f475045d67a4b87d7810ce4e76d8342247d2fa75b8df'
const registered=JSON.parse(read(base+'sample.json',sampleSha))
const header=JSON.parse(read(base+'live.json',liveSha))
assert.equal(header.panel,panelSha)
assert.deepEqual(header.requests,panel.requests)
assert.equal(header.size,registered.size)
assert.equal(header.currentDrawingPredictions,0)
for(const pins of [registered.code,panel.code,header.code])
  for(const [file,hash] of Object.entries(pins))read(here+file,hash)
const refs=tape(base+'expected.jsonl.gz',panel.expected,panel.size)
const obs=tape(base+'live.jsonl.gz',header.rows,panel.size)
const results=registered.rows.map((row,i)=>{
  assert.equal(refs[i].constants,header.release.constants)
  assert.equal(refs[i].bins,header.release.bins)
  return compare(row,refs[i],obs[i])
})
assert.equal(results.filter(r=>r.checks.intact&&r.checks.projected&&!r.errors.length).length,header.complete)
const primary=slices(results.filter(r=>!r.family.startsWith('restore-')))
const restored=slices(results.filter(r=>r.family.startsWith('restore-')))
const script=['grade.mjs','compare.mjs','../spans132/align.mjs']
const code=Object.fromEntries(script.map(f=>[f,sha(readFileSync(here+f))]))
const data=archive(base+'rows.jsonl.gz',results)
const headerReport={liveJob:'gpu-8a4894635b1e',sample:sampleSha,panel:panelSha,live:liveSha,code,data,
  selected:registered.selected,eligible:registered.eligible,release:header.release,primary,restored}
const summary=save(base+'report.json',line(headerReport))
for(const group of [primary.all,restored.all,restored['recovery/complete']]){
  console.log(JSON.stringify({inputs:group.counts.inputs,equal:group.equal,pairs:group.pairs.all}))
}
console.log(summary,data.compressed,data.bytes)
