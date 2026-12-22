// 22 December 2026. Development syntax audit. No policy or reader inference.
// The user-supplied text, editor menu and board are never loaded here.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {compileState,validateWire} from '../../../wireVMTools/common/sop-world-instance.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {partition} from './project.mjs'

const date='2026-12-22'
const root=new URL('../../../../',import.meta.url)
const archive=new URL('nlu-demo/benchmarks/webmeet/results/context/decomposition90/',root)
const read=(path,base=archive)=>readFileSync(new URL(path,base))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const rows=bytes=>bytes.toString().trimEnd().split('\n').map(JSON.parse)
const metadata=JSON.parse(read('structure/summary.json'))
const evidence=gunzipSync(read('structure/records.jsonl.gz'))
assert.equal(sha(evidence),metadata.raw)
const records=rows(evidence)
const schema=read('soplang-nlu/schemas/syntax/schema.sop',root)
const profile=compileState([schema.toString()],{syntax:['syntax.clause','syntax.relation','syntax.nominal','syntax.coordination']})
const sources={
  schema:sha(schema),cases:metadata.sources,records:metadata.raw,
  baseline:sha(read('../../../models/common/circuits.mjs',import.meta.url)),
  decoder:sha(read('../../../models/common/training/translate.mjs',import.meta.url)),
  experiment:sha(read('project.mjs',import.meta.url)),audit:sha(readFileSync(import.meta.filename))
}
assert.equal(sources.baseline,metadata.projection)
assert.equal(sources.decoder,metadata.translate)
const variants=['nominal92','parallel92','lists']
const count=(items,f)=>items.filter(f).length
const sum=(items,f)=>items.reduce((n,v)=>n+f(v),0)
const bins=keys=>Object.fromEntries([...new Set(keys)].sort().map(k=>[k,keys.filter(x=>x===k).length]))

// A wire can be shared only through the explicit common prefix of a
// coordination. Every original ID, including each join, must survive.
function validate(projection,base){
  const seen=[]
  for(const unit of projection.units){
    const mem=new Map(unit.map(w=>[w.id,w]))
    assert.equal(unit.length,mem.size)
    for(const w of unit){
      validateWire(profile,w,mem)
      seen.push(w.id)
    }
    let cursor=0
    for(const t of unit.sourceOrder){
      assert.equal(t.first,cursor)
      assert(t.last>=cursor&&t.wires.length&&t.wires.every(id=>mem.has(id)))
      cursor=t.last+1
    }
    assert(cursor)
  }
  for(const join of projection.joins)if(join.wire)seen.push(join.wire.id)
  const original=base.origin.map(w=>w.id)
  for(const applied of projection.applied){
    for(const gap of applied.gaps)original.push(...applied.shared)
  }
  assert.deepEqual(seen.sort(),original.sort())
  assert.equal(projection.units.length,base.units.length+sum(projection.applied,c=>c.gaps.length))
}

function probe(origin,row){
  const {sourceOrder}=origin
  const missed=row.missed.map(m=>{
    const crossed=origin.filter(w=>{
      const coordinates=sourceOrder.filter(t=>t.wires.includes(w.id))
      return coordinates.some(t=>t.last<m.cut)&&coordinates.some(t=>t.first>=m.cut)
    })
    // This is an observation about role multiplicity. There is no slot
    // coordinate for the individual modifiers, so it introduces no cut.
    const repeated=crossed.some(w=>w.type==='syntax.clause'&&
      count(w.slots,([k])=>k==='modifier')>1&&w.slots.some(([k])=>k==='discourse'))
    return {cut:m.cut,reason:m.reason,path:m.path,crossed:crossed.map(w=>w.type),repeated}
  })
  const markers=sourceOrder.filter(t=>t.boundary&&!t.literal&&!t.symbol&&
    !row.cuts.some(c=>c.lo<=t.first&&t.first<=c.hi))
  return {missed,markers:markers.map(t=>({gap:t.first,matched:row.gold.includes(t.first)}))}
}

function compare(plan,row,base){
  validate(plan,base)
  const additions=plan.applied.flatMap(t=>t.gaps.map(({lo,hi})=>{
    assert(lo<=hi&&!row.cuts.some(c=>lo<=c.hi&&hi>=c.lo))
    const match=row.gold.filter(k=>lo<=k&&k<=hi)
    assert(match.length<=1)
    if(match.length)assert(row.missed.some(m=>m.cut===match[0]))
    return {lo,hi,family:t.family,matched:match[0]??null}
  }))
  const recovered=additions.filter(t=>t.matched!==null).map(t=>t.matched)
  assert.equal(new Set(recovered).size,recovered.length)
  const missing=row.missed.filter(m=>!recovered.includes(m.cut)).map(m=>m.cut)
  const extra=row.extra+additions.length-recovered.length
  return {n:plan.units.length,additions,recovered,missing,extra,aligned:extra===0&&!missing.length}
}

function inspect(suite){
  const raw=gunzipSync(read('reader/'+suite+'.jsonl.gz'))
  assert.equal(sha(raw),metadata.sources[suite].readings)
  const labels=records.filter(r=>r.suite===suite)
  assert.equal(labels.length,100)
  return rows(raw).map(({id,whole,slices},i)=>{
    const parsed=sentences(whole.syntax,whole.sourceOrder)
    assert.equal(parsed.length,1)
    const [base]=syntaxCircuits(parsed).original
    const projections=variants.map(k=>partition(parsed,k).original[0])
    // Redact every lexical slot and surface. Identical boundaries must still
    // be proposed on these readings. The test does not replace the originals.
    const blank=parsed.map(unit=>Object.assign(unit.map(w=>({...w,slots:w.slots.map(([k,t,v])=>
      [k,t,t==='str'?'_':v])})),{sourceOrder:unit.sourceOrder.map(t=>({...t,value:'_'}))}))
    for(const [j,k] of variants.entries()){
      const [masked]=partition(blank,k).original
      assert.deepEqual(masked.applied,projections[j].applied)
    }
    const row=labels[i]
    assert.equal(row.id,id)
    const offsets=[0]
    for(const s of slices)offsets.push(offsets.at(-1)+s.sourceOrder.at(-1).last+1)
    assert.equal(offsets.at(-1),whole.sourceOrder.at(-1).last+1)
    assert.deepEqual(offsets.slice(1,-1),row.gold)
    assert.equal(base.units.length,row.cuts.length+1)
    assert.equal(row.missed.length,row.gold.length-row.cuts.length+row.extra)
    return {suite,id,gold:row.gold,priorCuts:row.cuts.length,priorExtra:row.extra,priorAligned:row.shape==='aligned',
      historical:{whole:row.whole.success,circuits:row.circuits.success,oracle:row.oracle.success},
      ...probe(parsed[0],row),choices:projections[0].choices,
      ...Object.fromEntries(variants.map((k,j)=>[k,compare(projections[j],row,base)]))}
  })
}

function outcome(records,k){
  const changed=records.filter(r=>r[k].additions.length)
  const gaps=changed.flatMap(r=>r[k].additions)
  const good=gaps.filter(t=>t.matched!==null),bad=gaps.filter(t=>t.matched===null)
  const affected=changed.map(r=>r.id)
  const lost=records.filter(r=>r.priorAligned&&!r[k].aligned)
  return {units:sum(records,r=>r[k].n),changed:changed.length,recovered:good.length,falseNew:bad.length,
    recoveredByFamily:bins(good.map(t=>t.family)),falseByFamily:bins(bad.map(t=>t.family)),
    recoveredByReason:bins(changed.flatMap(r=>r.missed.filter(m=>r[k].recovered.includes(m.cut)).map(m=>m.reason))),
    missed:sum(records,r=>r[k].missing.length),extra:sum(records,r=>r[k].extra),
    aligned:count(records,r=>r[k].aligned),alignmentGained:count(records,r=>!r.priorAligned&&r[k].aligned),
    alignmentLost:lost.length,lostIds:lost.map(r=>r.id),affected,
    falseCutIds:changed.filter(r=>r[k].additions.some(t=>t.matched===null)).map(r=>r.id),
    formerlySuccessfulAtRisk:changed.filter(r=>r.historical.circuits).map(r=>r.id)}
}
function summary(records){
  const missed=records.flatMap(r=>r.missed),markers=records.flatMap(r=>r.markers)
  return {messages:records.length,requested:sum(records,r=>r.gold.length),prior:{
    cuts:sum(records,r=>r.priorCuts),missed:missed.length,extra:sum(records,r=>r.priorExtra),
    aligned:count(records,r=>r.priorAligned),missedReasons:bins(missed.map(t=>t.reason)),
    crossingWires:bins(missed.flatMap(t=>t.crossed)),repeatedModifiersAndDiscourse:count(missed,t=>t.repeated),
    wholeToCircuitsGains:count(records,r=>!r.historical.whole&&r.historical.circuits),
    wholeToCircuitsLosses:count(records,r=>r.historical.whole&&!r.historical.circuits)},
    remainingBoundaryFlags:{requested:count(markers,t=>t.matched),other:count(markers,t=>!t.matched)},
    ...Object.fromEntries(variants.map(k=>[k,outcome(records,k)]))}
}

const suites=['independent','dependent','controls']
const analysis=Object.fromEntries(suites.map(k=>[k,inspect(k)]))
const all=Object.values(analysis).flat()
assert.equal(all.length,records.length)
const raw=all.map(r=>JSON.stringify(r)+'\n').join('')
const report={date,scope:'Visible development. Structural boundaries only. No new model outcomes.',
  sources,raw:sha(raw),suites:Object.fromEntries(suites.map(k=>[k,summary(analysis[k])]))}
function save(name,bytes){
  const path=new URL(name,import.meta.url)
  if(existsSync(path))assert.deepEqual(readFileSync(path),Buffer.from(bytes))
  else writeFileSync(path,bytes,{flag:'wx'})
}
save(date+'.jsonl.gz',gzipSync(raw))
save(date+'.json',JSON.stringify(report,null,2)+'\n')
for(const [suite,result] of Object.entries(report.suites)){
  console.log(suite,'prior',result.prior,'other coordinate flags',result.remainingBoundaryFlags)
  for(const k of variants){
    const x=result[k]
    console.log(k,'added',x.recovered,'false',x.falseNew,'aligned',x.aligned,'gained',x.alignmentGained,
      'lost',x.alignmentLost,'successful 3a runs at risk',x.formerlySuccessfulAtRisk.length)
  }
}
