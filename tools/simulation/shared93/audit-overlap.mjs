// Independent development audit of typed subgraphs. No neural model,
// visitor text, editor menu, expected commands or scene is passed to shared93.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {compileState,validateWire} from '../../../wireVMTools/common/sop-world-instance.mjs'
import {shared93} from './project.mjs'

const root=new URL('../../../../',import.meta.url)
const archives=new URL('nlu-demo/benchmarks/webmeet/results/context/decomposition90/',root)
const load=(name,base=archives)=>readFileSync(new URL(name,base))
const sha=data=>createHash('sha256').update(data).digest('hex')
const rows=data=>data.toString().trimEnd().split('\n').map(JSON.parse)
const date='2026-12-22'
const schema=load('soplang-nlu/schemas/syntax/schema.sop',root)
const profile=compileState([schema.toString()],{syntax:['syntax.clause','syntax.relation','syntax.coordination','syntax.nominal']})
const metadata=JSON.parse(load('structure/summary.json'))
const raw=gunzipSync(load('structure/records.jsonl.gz'))
const reference=rows(raw)
assert.equal(sha(raw),metadata.raw)
const sources={schema:sha(schema),author:metadata.sources,structure:metadata.raw,
  base:sha(load('../../../models/common/circuits.mjs',import.meta.url)),
  decode:sha(load('../../../models/common/training/translate.mjs',import.meta.url)),
  projection:sha(load('project.mjs',import.meta.url)),audit:sha(readFileSync(import.meta.filename))}
assert.equal(sources.base,metadata.projection)
assert.equal(sources.decode,metadata.translate)
const count=(items,f)=>items.filter(f).length
const sum=(items,f)=>items.reduce((a,b)=>a+f(b),0)
const bins=values=>Object.fromEntries([...new Set(values)].sort().map(k=>[k,count(values,x=>k===x)]))
const group=rows=>rows.map(w=>w.id)
const refs=w=>w.slots.filter(t=>t[1]==='ref')
const descriptor=t=>[t.wires,t.last-t.first,!!t.boundary,!!t.literal,!!t.symbol]

// Verify all references, slot multiplicity, source ownership, occurrence
// order and inherited ellipsis. Missing material must never become a gain.
function validate(base,trial){
  const {origin}=base
  const seen=new Map()
  const inherited=base.joins.filter(t=>t.ellipsis)
  const ellipses=new Set(inherited.map(t=>t.ellipsis))
  const held=trial.joins.filter(t=>t.ellipsis)
  assert.deepEqual(held.map(t=>[t.ellipsis,t.head]),inherited.map(t=>[t.ellipsis,t.head]))
  for(const [i,u] of trial.units.entries()){
    const table=new Map(u.map(w=>[w.id,w]))
    assert.equal(u.length,table.size)
    for(const w of u){
      validateWire(profile,w,table)
      const candidates=base.units.flat().filter(x=>x.id===w.id)
      const kept=x=>x.slots.filter(t=>t[1]!=='ref')
      assert(candidates.some(p=>sha(JSON.stringify(kept(w)))===sha(JSON.stringify(kept(p)))))
      if(w.type==='syntax.coordination'){
        assert(refs(w).length>=2)
        assert.equal(new Set(refs(w).map(t=>t[2])).size,refs(w).length)
        assert.equal(new Set(refs(w).map(t=>table.get(t[2]).type)).size,1)
      }
      if(!seen.has(w.id))seen.set(w.id,[])
      seen.get(w.id).push(i)
    }
    for(const k of [...trial.overlap.ambiguous,...trial.overlap.unbound])assert(table.has(k))
    let cursor=0
    for(const t of u.sourceOrder){
      assert.equal(t.first,cursor)
      assert(t.last>=cursor&&t.wires.length&&t.wires.every(id=>table.has(id)))
      cursor=t.last+1
    }
    assert(cursor)
    const original=origin.sourceOrder.filter(t=>table.has(t.wires[0]))
    const carry=u.sourceOrder.length-original.length
    assert(carry>=0)
    for(const t of u.sourceOrder.slice(0,carry))assert(t.wires.every(k=>ellipses.has(k)))
    assert.deepEqual(u.sourceOrder.slice(carry).map(descriptor),original.map(descriptor))
  }
  const joins=trial.joins.flatMap(j=>j.wire?[j.wire.id]:[])
  const missing=group(origin).filter(id=>!seen.has(id)&&!joins.includes(id))
  assert.deepEqual(missing,[])
  const shared=Object.fromEntries([...seen].filter(([,members])=>members.length>1))
  return {shared,missing,ellipses:held.length,
    copies:sum(Object.values(shared),x=>x.length-1),wires:origin.length,
    joins,units:trial.units.map(group)}
}

function redact(input){
  return Object.assign(input.map(w=>({...w,slots:w.slots.map(([k,t,v])=>[k,t,t==='str'?'_':v])})),
    {sourceOrder:input.sourceOrder.map(t=>({...t,value:'_'}))})
}

function analyze(origin){
  const [base]=syntaxCircuits([origin]).original
  const [trial]=shared93([origin]).original
  const proof=validate(base,trial)
  const [blind]=shared93([redact(origin)]).original
  assert.deepEqual(blind.overlap,trial.overlap)
  assert.deepEqual(blind.units.map(group),proof.units)
  return {...proof,originalCount:base.units.length,...trial.overlap}
}

// Additional typed controls cover graph shapes that can be absent from the
// visible reader corpus. Synthetic graphs never enter a model or its scores.
function fixtures(){
  const w=(id,type,...slots)=>({id,type:'syntax.'+type,slots})
  const str=(k,v)=>[k,'str',v],ref=(k,v)=>[k,'ref',v],atom=(k,v)=>[k,'atom',v]
  const c=(id,object)=>w(id,'clause',atom('form','imperative'),str('verb',id),ref('complement',object))
  const n=id=>w(id,'nominal',str('head',id))
  const r=(id,from,to,ambiguous=false)=>w(id,'relation',ref('from',from),ref('to',to),str('marker',id),
    ...ambiguous?[atom('attachment','ambiguous')]:[])
  const tests=[
    ['sharedSubgraph',[c('a','n'),n('n'),r('r','n','m'),n('m'),c('b','n')],['n','r','m']],
    ['crossedRoots',[c('a','n'),c('b','m'),n('n'),n('m')],['n']],
    ['unboundModifier',[c('a','n'),n('n'),w('f','clause',atom('form','fragment'),str('modifier','f')),
      c('b','m'),n('m')],['f']],
    ['ambiguousRelation',[c('a','n'),n('n'),r('r','n','m',true),n('m'),c('b','p'),n('p')],['n','r','m']],
    ['trailingGovernor',[
      w('a','clause',atom('form','imperative'),str('verb','a'),ref('complement','c'),str('modifier','z')),
      n('b'),r('r','b','m'),n('m'),
      w('c','coordination',ref('conjunct','b'),ref('conjunct','d'),str('conjunction','c')),n('d')
    ],['a']]
  ]
  return Object.fromEntries(tests.map(([key,rows,expected])=>{
    rows.sourceOrder=rows.map((v,i)=>({first:i,last:i,value:v.id,wires:[v.id]}))
    if(key==='trailingGovernor'){
      const k=rows.length
      rows.sourceOrder.push({first:k,last:k,value:'z',wires:['a']})
    }
    const result=analyze(rows)
    assert.equal(result.units.length,2)
    for(const value of expected)assert.deepEqual(result.shared[value],[0,1])
    return [key,result]
  }))
}

function inspect(suite){
  const data=gunzipSync(load('reader/'+suite+'.jsonl.gz'))
  assert.equal(sha(data),metadata.sources[suite].readings)
  const labels=reference.filter(t=>t.suite===suite)
  return rows(data).map(({id,whole,slices},i)=>{
    const input=sentences(whole.syntax,whole.sourceOrder)
    assert.equal(input.length,1)
    const projection=analyze(input[0])
    const row=labels[i]
    assert.equal(id,row.id)
    const offsets=[0]
    for(const r of slices)offsets.push(offsets.at(-1)+r.sourceOrder.at(-1).last+1)
    assert.deepEqual(offsets.slice(1,-1),row.gold)
    assert.equal(offsets.at(-1),whole.sourceOrder.at(-1).last+1)
    assert.equal(row.cuts.length+1,projection.originalCount)
    // On this frozen suite there are no standalone modifier-only units.
    // Such units are retired in the synthetic control, measured separately.
    assert.deepEqual(projection.retired,[])
    const unmatched=new Set(row.missed.map(m=>m.cut))
    const additions=projection.details.flatMap(d=>d.gaps.map(gap=>{
      const choices=[...unmatched].filter(k=>gap.lo<=k&&k<=gap.hi)
      assert(choices.length<=1)
      if(choices.length)unmatched.delete(choices[0])
      return {...gap,family:d.family,matched:choices[0]??null}
    }))
    assert.equal(projection.units.length,projection.originalCount+additions.length)
    const recovered=additions.filter(g=>g.matched!==null).map(g=>g.matched)
    const extra=row.extra+additions.length-recovered.length
    return {id,suite,priorAligned:row.shape==='aligned',priorSuccess:row.circuits.success,
      priorExtra:row.extra,required:row.gold,priorMisses:row.missed.map(m=>[m.cut,m.reason]),
      ...projection,additions,recovered,remaining:[...unmatched],extra,aligned:!extra&&!unmatched.size}
  })
}

function summarize(rows){
  const changes=rows.flatMap(t=>t.additions),hits=changes.filter(t=>t.matched!==null)
  const falseNew=changes.filter(t=>t.matched===null)
  const which=test=>rows.filter(test).map(t=>t.id)
  return {messages:rows.length,priorUnits:sum(rows,t=>t.originalCount),units:sum(rows,t=>t.units.length),
    required:sum(rows,t=>t.required.length),priorMisses:sum(rows,t=>t.priorMisses.length),
    priorExtra:sum(rows,t=>t.priorExtra),added:changes.length,recovered:hits.length,
    falseNew:falseNew.length,remaining:sum(rows,t=>t.remaining.length),extra:sum(rows,t=>t.extra),
    byFamily:{recovered:bins(hits.map(t=>t.family)),falseNew:bins(falseNew.map(t=>t.family))},
    byReason:bins(rows.flatMap(t=>t.priorMisses.filter(([k])=>t.recovered.includes(k)).map(([,why])=>why))),
    priorAligned:count(rows,t=>t.priorAligned),aligned:count(rows,t=>t.aligned),
    gains:which(t=>!t.priorAligned&&t.aligned),losses:which(t=>t.priorAligned&&!t.aligned),
    extraCutIds:which(t=>t.additions.some(v=>v.matched===null)),
    priorSuccessAtRisk:which(t=>t.priorSuccess&&(t.additions.length||t.copies)),
    wires:sum(rows,r=>r.wires),distinctShared:sum(rows,r=>Object.keys(r.shared).length),
    copies:sum(rows,r=>r.copies),sharingMessages:count(rows,r=>r.copies),
    ambiguous:sum(rows,r=>r.ambiguous.length),unbound:sum(rows,r=>r.unbound.length),
    missing:sum(rows,r=>r.missing.length),ellipsis:sum(rows,r=>r.ellipses),
    reachedFromSeveralRoots:sum(rows,r=>sum(r.details,d=>d.joint.length)),
    crossingDependents:sum(rows,r=>sum(r.details,d=>d.crossed.length)),
    crossingCuts:count(changes,c=>c.crossing),sharedInsideGap:count(changes,c=>c.context)}
}

const summaries={},records=[]
for(const name of ['independent','dependent','controls']){
  const items=inspect(name)
  assert.equal(items.length,100)
  summaries[name]=summarize(items)
  records.push(...items)
  console.log(name,JSON.stringify(summaries[name]))
}
const data=records.map(t=>JSON.stringify(t)+'\n').join('')
const report={date,scope:'Visible structural diagnosis only. Synthetic fixtures are excluded from suite counts.',
  sources,raw:sha(data),suites:summaries,fixtures:fixtures()}
function save(extension,bytes){
  const file=new URL('overlap-'+date+extension,import.meta.url)
  if(!existsSync(file))writeFileSync(file,bytes,{flag:'wx'})
  assert.deepEqual(readFileSync(file),Buffer.from(bytes))
}
save('.jsonl.gz',gzipSync(data))
save('.json',JSON.stringify(report,null,2)+'\n')
