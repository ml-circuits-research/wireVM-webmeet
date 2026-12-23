// Compare every held Python gap decision with the portable JS implementation.
// Development labels are only passed to the counters and an isolated check
// of whether the original SOP can represent the assigned boundaries.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {cpus} from 'node:os'
import {join} from 'node:path'
import {performance} from 'node:perf_hooks'
import {pathToFileURL} from 'node:url'
import {gzipSync} from 'node:zlib'
import {crossFoldLedger,decode,hashFile,json,load,records,root,sha,sources,writeRecords} from './prepare.mjs'
import {spanModel} from './scorer.mjs'
import {projectCuts} from './project.mjs'

const modes=['tight','shared']
const count=(map,key)=>map[key]=(map[key]??0)+1
const metrics=()=>({messages:0,exact:0,gaps:0,assigned:0,selected:0,matched:0,extra:0,missed:0,
  messagesWithExtra:0,messagesWithMiss:0,wrongCount:0,allMissed:0})
export function compare(stats,entries,truth,chosen){
  const goals=truth.length+1
  const missed=truth.filter(i=>!chosen.includes(i)).length
  const extra=chosen.filter(i=>!truth.includes(i)).length
  for(const current of [stats.all??=metrics(),stats[goals]??=metrics()]){
    current.messages++
    current.gaps+=entries-1
    current.assigned+=truth.length
    current.selected+=chosen.length
    current.matched+=truth.length-missed
    current.missed+=missed
    current.extra+=extra
    if(!extra&&!missed)current.exact++
    if(extra)current.messagesWithExtra++
    if(missed)current.messagesWithMiss++
    if(truth.length!==chosen.length)current.wrongCount++
    if(truth.length&&missed===truth.length)current.allMissed++
  }
}
const latency=values=>{
  const sorted=values.slice().sort((a,b)=>a-b)
  const quantile=q=>sorted[Math.ceil(q*sorted.length)-1]
  return {n:sorted.length,median:quantile(.5),p95:quantile(.95),max:sorted.at(-1),
    mean:sorted.reduce((a,b)=>a+b,0)/sorted.length}
}
function summarize(result,ms){
  const {accepted,reason,effectiveCuts,spans,original}=result
  const groups=original.map(group=>({
    units:group.units.map(rows=>rows.map(w=>w.id)),positions:group.positions,
    joins:group.joins.map(({wire,units,offsets,changes})=>({id:wire.id,units,offsets,changes})),
    details:group.details
  }))
  return {accepted,reason,effectiveCuts,spans,groups,ms,
    inadmissible:result.decisions.filter(d=>d.cut&&!d.admissible).map(d=>d.offset)}
}

export async function verify(path,dir){
  assert(path&&dir,'verify.mjs SAMPLES.jsonl.gz OUT_DIR')
  const receipts=join(dir,'receipts.jsonl.gz'),report=join(dir,'parity.json')
  assert(!existsSync(receipts)&&!existsSync(report),'Preserve the original parity output')
  const fit=load(join(dir,'fit.json'))
  assert.equal(hashFile(path),fit.source)
  for(const [file,expected] of Object.entries(fit.featureFiles))assert.equal(hashFile(join(root,file)),expected,file)
  assert.equal(hashFile(join(import.meta.dirname,'train.py')),fit.method)
  const files=['scorer.mjs','verify.mjs','project.mjs','features.mjs']
  const implementation=sources(files)
  const raw=readFileSync(join(dir,'weights.json'))
  assert.equal(sha(raw),fit.weights)
  const parseStart=performance.now()
  const weights=JSON.parse(raw)
  const parseMs=performance.now()-parseStart
  assert.equal(weights.inputs,fit.inputs)
  assert.equal(weights.method,fit.method)
  const development=join(dir,'development.jsonl.gz')
  assert.equal(hashFile(development),fit.scores)
  const held=records(development)
  const variants={},ms={},summary={},decodeMs={}
  for(const mode of modes){
    const start=performance.now()
    variants[mode]=spanModel(weights,{mode})
    decodeMs[mode]=performance.now()-start
    assert.equal(variants[mode].metadata.tensorBytes,fit.tensorBytes)
    ms[mode]=[]
    summary[mode]={effective:{},projected:{},assignedRepresentability:{}}
  }
  const parity={messages:0,gaps:0,maxAbs:0,mismatches:[]}
  const assigned={},intact={},uniqueDevelopment={}
  const ledger=crossFoldLedger()
  const repeats=new Set(fit.crossFoldOccurrences.map(r=>r.other))
  async function* generate(){
    for await(const sample of records(path)){
      ledger.add(sample)
      if(sample.fold!=='development')continue
      const {id,parent,cuts}=sample
      const {value:expected}=await held.next()
      assert(expected&&expected.id===id&&expected.parent===parent)
      assert.deepEqual(expected.cuts,cuts)
      const input=decode(sample.reading)
      const n=sample.reading.sourceOrder.length
      assert.equal(expected.n,n)
      assert.equal(expected.logits.length,n-1)
      const row={id,parent,n,cuts,sharedTextAcrossFolds:repeats.has(id),modes:{}}
      const order=parity.messages%2?modes.slice().reverse():modes
      for(const mode of order){
        const start=performance.now()
        const result=variants[mode].project(input)
        const elapsed=performance.now()-start
        ms[mode].push(elapsed)
        const stats=summary[mode]
        assert(result.boundary.ran&&result.decisions.length===n-1)
        row.modes[mode]=summarize(result,elapsed)
        const gold=projectCuts(input,cuts,{mode})
        row.modes[mode].assignedProjection=gold.reason??'represented'
        count(stats.assignedRepresentability,row.modes[mode].assignedProjection)
        count(stats.projected,result.reason??'represented')
        compare(stats.effective,n,cuts,result.effectiveCuts)
        const logits=result.decisions.map(d=>d.logits)
        if(row.logits){
          assert.deepEqual(row.logits,logits)
          assert.deepEqual(row.predicted,result.cuts)
          continue
        }
        row.logits=logits
        row.coverage=result.boundary.coverage
        row.predicted=result.cuts
        for(const {offset,logits:[a,b],cut} of result.decisions){
          const [u,v]=expected.logits[offset-1]
          assert.equal(v>u,expected.predicted.includes(offset))
          const diff=Math.max(Math.abs(a-u),Math.abs(b-v))
          if(diff>parity.maxAbs){parity.maxAbs=diff;parity.peak={id,offset}}
          if(cut!==(v>u))parity.mismatches.push({id,offset,js:[a,b],torch:[u,v]})
        }
      }
      compare(intact,n,cuts,[])
      compare(assigned,n,cuts,row.predicted)
      if(!row.sharedTextAcrossFolds)compare(uniqueDevelopment,n,cuts,row.predicted)
      parity.messages++
      parity.gaps+=n-1
      yield JSON.stringify(row)+'\n'
    }
    assert((await held.next()).done)
    assert.equal(parity.messages,fit.inputsMeta.development.messages)
    assert.equal(parity.gaps,fit.inputsMeta.development.gaps)
  }
  await writeRecords(receipts,generate())
  const {occurrences,...crossFold}=ledger.report()
  assert.deepEqual(occurrences,fit.crossFoldOccurrences)
  assert.equal(repeats.size,crossFold.developmentRows)
  assert.equal((uniqueDevelopment.all?.messages??0)+crossFold.developmentRows,parity.messages)
  assert.deepEqual(implementation,sources(files))
  const latencyMs={parse:parseMs,decode:decodeMs,node:process.version,cpu:cpus()[0]?.model,
    description:'One process. Alternating mode order, SOP features through projection. Reader, file IO and drawing excluded.'}
  for(const mode of modes)latencyMs[mode]=latency(ms[mode])
  const result={implementation,source:fit.source,inputs:fit.inputs,weights:fit.weights,
    version:weights.version,lexical:weights.config.lexical,bytes:raw.length,compressedBytes:gzipSync(raw).length,
    tensorBytes:fit.tensorBytes,parameters:fit.parameters,receipts:hashFile(receipts),parity,
    latencyMs,baselineNoCuts:intact,rawPredictions:assigned,crossFold,withoutRepeatedInputs:uniqueDevelopment,summary}
  json(report,result)
  console.log(JSON.stringify({parity,latencyMs,selected:assigned.all,repeatedSurfaces:crossFold.groups.length,
    trainingRowsWithDevelopmentMatch:crossFold.trainingRows,crossFoldOccurrences:crossFold.developmentRows,
    tight:summary.tight.effective.all,
    shared:summary.shared.effective.all,bytes:result.bytes,compressedBytes:result.compressedBytes}))
  assert.equal(parity.mismatches.length,0,'Python and JavaScript made different decisions')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  await verify(...process.argv.slice(2))
