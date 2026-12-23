// One CPU lane per frozen train shard. Teacher supervision only.
import assert from 'node:assert/strict'
import {appendFileSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gzipSync} from 'node:zlib'
import {align,compile} from './align.mjs'
import {sha,load,digest} from './source.mjs'
import {runtime} from './transaction.mjs'

const [root,folder,index]=process.argv.slice(2)
assert(root&&folder&&/^[0-4]$/.test(index),'Usage: node replay.mjs SOURCE_ROOT OUTPUT FOLD')
const fold=+index,output=join(resolve(folder),'lane-'+fold)
assert(!existsSync(output),'Choose a fresh lane')
const frozen=resolve(root),data=load(frozen,fold)
const rt=await runtime(frozen,data)
const outputs={},counts={},status={},reasons={}
const nCalls=rows=>rows.reduce((n,p)=>n+p.calls.length+1,0)
const count=(map,k,n=1)=>map[k]=(map[k]??0)+n
const snap=rows=>rows.map(r=>r.record)
const readout=r=>r.map(rows=>({syntax:rows,sourceOrder:rows.sourceOrder}))
const summarize=records=>records.map(x=>({id:x.trace.id,exchange:x.exchange,input:x.trace.input,
  query:x.trace.query,context:x.trace.context,labels:x.trace.labels,focus:x.focus,before:x.trace.before,
  after:x.trace.after,receipts:digest(x.receipts),lookups:x.lookups,created:x.created,
  decisions:x.targets.length,requestWires:x.requestWires,replyWires:x.replyWires}))
const plain=bytes=>appendFileSync(join(output,'evidence.jsonl.gz'),gzipSync(bytes))
const binary=bytes=>appendFileSync(join(output,'encoded.jsonl.gz'),gzipSync(bytes))
function save(doc,key){
  const value=JSON.stringify(doc)+'\n'
  writeFileSync(join(output,key),value,{flag:'wx'})
  outputs[key]=sha(value)
}

async function proposal(g,ref,info){
  if(!g.whole)return {reason:'missingWhole'}
  const whole=rt.read(g.whole),view=rt.project(whole),{parts}=view
  info.grouping={parts:parts.length,units:view.original[0].units.length,
    partitions:parts.map(group=>group.map(section=>section.map(w=>w.id))),
    scores:view.decisions.map(s=>s.logits)}
  if(parts.length===1){
    // This observation is already present once in the verified whole lane.
    const [only]=await rt.reference([g.whole])
    assert.equal(only.record.trace.after,ref.at(-1).trace.after)
    assert.equal(only.record.focus,ref.at(-1).focus)
    info.existingWhole=summarize([only.record])[0]
    return {status:'existingWhole',rows:[]}
  }
  const mapped=align(g.whole,g.pieces,parts)
  info.assignment=mapped
  if(mapped.reason)return {reason:mapped.reason}
  let state=rt.start(g.whole)
  const results=[]
  for(const [i,indices] of mapped.groups.entries()){
    const def=compile(indices,g.pieces,ref)
    Object.assign(def,{id:g.id+'-projected-'+i,parent:g.parent,writer:g.writer})
    const supplied=parts[i]
    const trace={index:i,indices,omitted:def.omitted,reading:readout(supplied),calls:def.calls,
      lookups:def.lookups,created:def.created,expectedEnd:def.end,expectedFocus:def.focus}
    info.attempts.push(trace)
    try{
      const {record,packed,after}=await rt.execute(state,supplied,def,i)
      trace.result=record
      results.push({record,packed})
      state=after
    }catch(error){
      trace.error={name:error.name,message:error.message,stack:error.stack?.split('\n').slice(0,5)}
      // Any discrepancy with a reference or an implementation assertion is
      // fatal. Only a genuinely unavailable typed pointer can block a new
      // trajectory nonfatally. All originals are retained in that case.
      if(error.message.startsWith('Unreachable pointer '))return {reason:'missingPointer'}
      throw error
    }
  }
  const actual=snap(results)
  assert.equal(actual.at(-1).trace.after,g.whole.afterDigest)
  assert.equal(actual.at(-1).focus,ref.at(-1).focus)
  const edits=items=>items.flatMap(r=>r.calls.filter(c=>c.type!=='tool.draw-find'))
  assert.deepEqual(edits(actual),edits(ref))
  return {status:results.length===ref.length?'aligned':'merged',rows:results}
}

try{
  mkdirSync(resolve(folder),{recursive:true})
  mkdirSync(output)
  save(rt.header,'header.json')
  for(const [j,g] of data.groups.entries()){
    const original=await rt.reference(g.pieces)
    const ref=snap(original)
    const info={id:g.id,parent:g.parent,writer:g.writer,program:g.program,goals:g.goals,
      whole:g.whole?.offset,original:g.pieces.map(r=>r.offset),reference:summarize(ref),attempts:[]}
    const plan=await proposal(g,ref,info)
    const selected=plan.rows??original
    const kept=plan.status??'retained'
    const old=nCalls(g.pieces),next=nCalls(snap(selected))
    const extra=g.whole?g.whole.calls.length+1:0
    const mass=kept==='existingWhole'?(old+extra)/extra:old/next
    assert(Number.isFinite(mass)&&mass>0)
    assert(kept==='existingWhole'?selected.length===0:selected.length>=2)
    const decisions=selected.map(r=>r.record.targets.length)
    assert.equal(next,decisions.reduce((a,b)=>a+b,0))
    Object.assign(info,{status:kept,reason:plan.reason,active:summarize(snap(selected)),
      mass:{old,extra,next,weight:mass,assignedTo:kept==='existingWhole'?'whole':'pieces',
        before:old+extra,after:kept==='existingWhole'?extra*mass:extra+next*mass}})
    assert(Math.abs(info.mass.before-info.mass.after)<=Number.EPSILON*info.mass.before*2)
    plain(JSON.stringify(info)+'\n')
    if(selected.length)binary(selected.map(({record,packed})=>JSON.stringify({
      id:record.trace.id,trace:record.trace,packed})+'\n').join(''))
    count(status,kept)
    if(plan.reason)count(reasons,plan.reason)
    count(counts,'originalSteps',original.length)
    count(counts,'activeSteps',selected.length)
    count(counts,'originalDecisions',old)
    count(counts,'activeDecisions',next)
    count(counts,'existingWholeDecisions',extra)
    count(counts,'originalMass',info.mass.before)
    count(counts,'matchedMass',info.mass.after)
    for(const row of selected)count(counts,'withHistory',Number(row.record.trace.turns>0))
    if(!j||j%100===99)console.log('fold',fold,'trajectories',j+1,status,reasons)
  }
  for(const name of ['encoded.jsonl.gz','evidence.jsonl.gz'])outputs[name]=sha(readFileSync(join(output,name)))
  assert.equal(counts.originalSteps,data.counts.originalParts)
  assert.deepEqual(load(frozen,fold).provenance,data.provenance)
  save({study:'refragment121',fold,provenance:data.provenance,reader:data.reader,
    input:data.counts,counts,status,reasons,outputs},'report.json')
  console.log('Verified',fold,counts,status,reasons)
}finally{
  await rt.close()
}
