// Offline inspection of public development logs. No model, reader or executor is run.
// Replay only the deterministic literal projection from the archived SOP syntax.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {gunzipSync, gzipSync} from 'node:zlib'
import {resolve, relative} from 'node:path'
import {unpack} from '../../../models/common/archive.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {perception, get} from '../../../wireVMTools/common/wires.mjs'

const root=resolve(import.meta.dirname,'../../..')
const demo=resolve(root,'../nlu-demo/benchmarks/webmeet')
const out=resolve(root,'tests/lineage/simulation/names86')
const panel=demo+'/results/context/parameters79'
const stages=['prefix73','base77','reading77','order74']
const hash=buf=>createHash('sha256').update(buf).digest('hex')
const sources={}
function bytes(path) {
  const data=readFileSync(path)
  sources[relative(resolve(root,'..'),path)]=hash(data)
  return data
}
const json=path=>JSON.parse(bytes(path))
const lines=body=>body.toString().trimEnd().split('\n').map(JSON.parse)
const sum=(rows,test)=>rows.filter(test).length
const by=(rows,field)=>Object.fromEntries([...new Set(rows.map(field))].sort().map(v=>[v,sum(rows,r=>field(r)===v)]))
const rename='tool.draw-rename'
const runtime=bytes(root+'/models/common/assets/runtime.zip')
const menu=(await unpack(Uint8Array.from(runtime).buffer)).get('menu')
const {host}=JSON.parse(new TextDecoder().decode(menu))
for(const file of ['models/common/training/translate.mjs','wireVMTools/common/parser.mjs'])
  bytes(root+'/'+file)
const cases=bytes(demo+'/cases/context/parameters79/properties.jsonl')
const boards=lines(cases)
const short=bytes(demo+'/cases/context/clutter/requests.jsonl')
const six=lines(short)
const inputs={},reports={},ledger=[]
let common

function readPanel(stage,version) {
  const assertMain=version==='main84'
  const set=version==='off'?'off':assertMain?'name-arrow-property':'arrow-name-property-size'
  const folder=version==='off'?panel:panel+'/revisions/'+version
  const path=folder+'/'+stage+'/'+set+'/properties'
  const meta=json(path+'.json')
  assert.equal(meta.mode,'wireVSS')
  assert.equal(meta.stage,stage)
  assert.equal(meta.setting,set)
  assert.equal(meta.fixtures,hash(cases))
  const body=gunzipSync(bytes(path+'.jsonl.gz'))
  assert.equal(meta.raw,hash(body))
  if(version!=='off'){
    const impl=json(path+'-implementation.json')
    assert.equal(impl.results,hash(body))
    if(version==='size85')for(const file of ['common/wires.mjs','common/source-order.mjs']){
      assert.equal(hash(bytes(root+'/wireVMTools/'+file)),impl.files[file])
    }
  }
  const header={grader:meta.grader,script:meta.script,reader:meta.readerId}
  common??=header
  assert.deepEqual(header,common)
  const rows=lines(body)
  assert.deepEqual(rows.map(r=>r.id),boards.map(r=>r.id))
  assert.equal(rows.length,100)
  assert(rows.every(r=>r.decisions>0))
  return {meta,rows}
}

// Use decoded literal hints and receipt status. The projection is audited against
// every logged literal pointer in the selected messages before counting availability.
function extract(row,opts) {
  const {syntax,sourceOrder}=row.reading
  const reading=sentences(syntax,sourceOrder)
  const offered=new Map(perception(opts,reading,0).filter(w=>w.type==='vm.value').map(w=>[w.id,get(w,'text')]))
  const calls=row.calls.map(({type,args},i)=>{
    const hint=row.hints[i],receipt=row.receipts[i]
    assert.equal(type,receipt.type)
    for(const [slot,value] of Object.entries(args)){
      if(value.startsWith('literal.'))assert.equal(hint[slot],offered.get(value))
    }
    const entry={op:type.slice(5),hint,status:receipt.status}
    if(receipt.matches)entry.matches=receipt.matches
    if(type===rename){
      const r=receipt.resolution
      if(r){
        assert.equal(r.rule,'name')
        assert.deepEqual(r.hint,hint)
        entry.resolution={decision:r.decision,confidence:r.confidence,override:r.overrode,
          label:r.resolved.name,reason:r.reason,segment:r.segment,used:r.used}
      }
    }
    return entry
  })
  return {calls,values:new Set(offered.values())}
}

function detail(c,row,i,opts) {
  const g=c.goals[i]
  const obj='obj'+(g.target+1)
  const old=c.objects[g.target].label
  const {calls,values}=extract(row,opts)
  const renames=calls.filter(a=>a.op==='draw-rename')
  const target=renames.filter(a=>a.hint.target===obj)
  const found=calls.filter(a=>a.op==='draw-find')
  const label=row.after.objects.find(o=>o.id===obj)?.label
  const hit=row.result.hits[i]
  assert.equal(hit,label===g.value)
  const correct=target.some(a=>a.hint.name===g.value)
  const saved=target.some(a=>a.resolution?.override&&a.resolution.label===g.value)
  const damaged=target.some(a=>a.resolution?.override&&a.hint.name===g.value&&a.resolution.label!==g.value)
  const fail=hit?'hit':!renames.length?'no rename':!target.length?'no rename on target':
    correct?'correct hint failed':target[0].hint.name===old?'old name':'other name'
  return {hit,fail,exact:row.result.exact,asked:row.result.asked,refused:row.result.refused,
    offered:values.has(g.value),offeredOld:values.has(old),candidateCount:values.size,correct,saved,damaged,label,
    soughtNew:found.some(a=>a.hint.query===g.value),
    foundTarget:found.some(a=>a.status==='found'&&a.matches?.includes(obj)),calls}
}

function summarize(rows) {
  const misses=rows.filter(r=>r.fail==='no rename')
  const selected=rows.filter(r=>r.focus===r.target)
  return {goals:rows.length,outcomes:by(rows,r=>r.fail),
    messages:new Set(rows.map(r=>r.id)).size,exactBoards:new Set(rows.filter(r=>r.exact).map(r=>r.id)).size,
    selectedTarget:selected.length,selectedHits:sum(selected,r=>r.hit),
    offered:sum(rows,r=>r.offered),bothNames:sum(rows,r=>r.offered&&r.offeredOld),
    correctHint:sum(rows,r=>r.correct),
    hintFixed:sum(rows,r=>r.saved),hintDamaged:sum(rows,r=>r.damaged),
    absent:{count:misses.length,asked:sum(misses,r=>r.asked),searchedNew:sum(misses,r=>r.soughtNew),
      foundTarget:sum(misses,r=>r.foundTarget)}}
}
function diff(before,after,key) {
  assert.deepEqual(before.map(key),after.map(key))
  const ids=test=>after.flatMap((r,i)=>test(before[i],r)?[key(r)]:[])
  const lost=after.filter((r,i)=>before[i].hit&&!r.hit)
  return {gained:ids((a,b)=>!a.hit&&b.hit),lost:ids((a,b)=>a.hit&&!b.hit),
    reasons:by(lost,r=>r.fail)}
}

function properties(stage,version) {
  const {rows,meta}=readPanel(stage,version)
  const weights=json(root+'/models/wireVSS/weights/candidates/mass38/wireVSS-mass38-'+stage+'-731.json')
  assert.equal(weights.sha256,meta.weights)
  assert.equal(!!weights.params.sourceOrder,meta.options.sourceOrder)
  assert.equal(weights.params.nominalSpans,true)
  const opts={...host,nominalSpans:true,sourceOrder:meta.options.sourceOrder}
  const goals=[]
  for(const [j,c] of boards.entries()){
    const r=rows[j]
    for(const [i,g] of c.goals.entries()){
      if(g.action!=='rename')continue
      const key=c.id+'/'+(i+1)
      goals.push({suite:'properties',stage,version,id:c.id,key,single:c.goals.length===1,
        focus:c.focus===null?null:'obj'+(c.focus+1),target:'obj'+(g.target+1),
        old:c.objects[g.target].label,wanted:g.value,...detail(c,r,i,opts)})
    }
  }
  ledger.push(...goals)
  return {meta,goals,inputs:rows.map(r=>[r.id,r.input,r.orig])}
}

// Preserve the archived short panel's pass criterion. Its logs expose typed calls
// but no rule receipts. Decode the saved literal pointer without reading user text.
const literal=id=>id.startsWith('literal.')?decodeURIComponent(id.slice(8).replaceAll('_','%')):id
function controls(stage,weights) {
  const path=demo+'/results/context/stories35/controls/wireVSS-mass38-'+stage+'-731/diagram.jsonl'
  const rows=lines(bytes(path)),records=[]
  assert.equal(rows.length,300)
  assert.deepEqual(rows.map(r=>r.id),six.map(r=>r.id))
  for(const [j,r] of rows.entries()){
    assert.equal(r.weights,weights)
    assert.equal(r.casesSha256,hash(short))
    if(r.group!=='rename')continue
    const c=six[j]
    assert.equal(c.expected.length,1)
    const {target:old,value:wanted}=c.expected[0]
    const ix=c.labels.indexOf(old)
    assert(ix>=0)
    // Same stable six-node IDs as scripts/context/clutter.mjs.
    const base=Number.parseInt(hash(c.id).slice(0,8),16)%32000
    const target='obj'+(1+(base+ix*7919)%32000)
    const calls=r.calls.map(a=>({op:a.type.slice(5),hint:Object.fromEntries(
      Object.entries(a.args).map(([s,value])=>[s,literal(value)]))}))
    const names=calls.filter(a=>a.op==='draw-rename')
    const own=names.filter(a=>a.hint.target===target)
    const correct=own.some(a=>a.hint.name===wanted)
    const hit=r.pass
    if(hit)assert(r.delta.updated.some(o=>o.id===target&&o.label===old&&o.fields.label[1]===wanted))
    const fail=hit?'hit':!names.length?'no rename':!own.length?'no rename on target':
      correct?'correct hint failed':own[0].hint.name===old?'old name':'other name'
    records.push({suite:'short',stage,id:r.id,old,target,wanted,hit,fail,correct,calls})
  }
  assert.equal(records.length,50)
  ledger.push(...records)
  return records
}

for(const stage of stages){
  const off=properties(stage,'off')
  const on=properties(stage,'size85')
  assert.deepEqual(off.inputs,on.inputs)
  const decisions=run=>run.goals.map(g=>g.calls.map(({op,hint})=>[op,hint]))
  assert.deepEqual(decisions(off),decisions(on))
  const short=controls(stage,on.meta.weights)
  inputs[stage]={goals:on.goals,short}
  const stats=rows=>({all:summarize(rows),isolated:summarize(rows.filter(r=>r.single)),
    multiple:summarize(rows.filter(r=>!r.single))})
  reports[stage]={weights:on.meta.weights,sourceOrder:on.meta.options.sourceOrder,
    off:stats(off.goals),size85:stats(on.goals),changes:diff(off.goals,on.goals,r=>r.key),
    short:by(short,r=>r.fail)}
  if(stage==='prefix73'||stage==='order74'){
    const earlier=properties(stage,'main84')
    assert.deepEqual(earlier.inputs,on.inputs)
    reports[stage].main84ToSize85=diff(earlier.goals,on.goals,r=>r.key)
  }
}
for(const [stage,other] of Object.entries(inputs)){
  if(stage==='order74')continue
  reports[stage].toOrder74={size85:diff(other.goals,inputs.order74.goals,r=>r.key),
    short:diff(other.short,inputs.order74.short,r=>r.id)}
}
const data=ledger.map(r=>JSON.stringify(r)+'\n').join('')
const summary={panel:'properties',shortPanel:'clutter',visibility:'inspected development',
  common,reports,ledger:{count:ledger.length,raw:hash(data)},sources}
mkdirSync(out,{recursive:true})
function emit(name,body){
  const path=resolve(out,name)
  if(!process.argv.includes('--check'))return writeFileSync(path,body)
  const unpacked=bytes=>name.endsWith('.gz')?gunzipSync(bytes):Buffer.from(bytes)
  assert.equal(hash(unpacked(readFileSync(path))),hash(unpacked(body)),name)
}
emit('summary.json',JSON.stringify(summary,null,2)+'\n')
emit('renames.jsonl.gz',gzipSync(data,{level:9}))
console.log(summary.visibility,summary.ledger)
