// A post-grading control for the 25 historical rows only. Hold the original
// SOP, state, and typed values fixed. Rebuild projection inputs only.
// No reader, action policy, prediction, action execution or training here.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as equal} from 'node:util'
import {readFileSync} from 'node:fs'
import {validateSyntax} from '../../../../soplang-nlu/lib/syntax.mjs'
import {sourceOrder} from '../../../../soplang-nlu/lib/source-order.mjs'
import {preserveLiterals} from '../../../../soplang-nlu/lib/literal-spans.mjs'
import {coordinates} from '../position133/runtime.mjs'
import {lines} from '../restore147/linebreaks.mjs'
import {recover} from '../restore147/recover.mjs'
import {fingerprint} from '../rounds131/transaction.mjs'
import {open,read,sha,digest,line,save,tape,archive,panelSha,sampleSha,here} from './evidence.mjs'

const {base,panel}=open(process.argv[2])
const liveSha='ccb5da1a24be7a1cdf04f475045d67a4b87d7810ce4e76d8342247d2fa75b8df'
const selected=JSON.parse(read(base+'sample.json',sampleSha))
const live=JSON.parse(read(base+'live.json',liveSha))
const obs=tape(base+'live.jsonl.gz',live.rows,panel.size)
const raw=tape(base+'sources.jsonl.gz',panel.requests,panel.size)
const refs=tape(base+'expected.jsonl.gz',panel.expected,panel.size)
const docs=new URL('../../../../nlu-demo/docs/',import.meta.url)
const mount=new URL('model-comparison/wire-c4307b3d014008e0/',docs)
const app=new URL('model-comparison/',mount)
const moduleAt=f=>import(new URL(f,app))
for(const [f,h] of Object.entries(live.files))read(new URL(f,docs),h)
for(const [f,h] of Object.entries(live.code))read(here+f,h)
const {default:manifest}=await moduleAt('../build/manifest.mjs')
// Node fetch cannot read the portable module's local schema archive.
// Allow that one signed file, with no network or reader model access.
async function parser(){
  const previous=globalThis.fetch
  const assets=new URL('build/nlu/soplang-nlu-assets.zip',mount)
  globalThis.fetch=async url=>{
    const input=new URL(url)
    assert.equal(input.protocol,'file:')
    assert.equal(input.pathname,assets.pathname)
    return new Response(read(assets,live.files[assets.href.slice(docs.href.length)]))
  }
  try{return await moduleAt('../build/nlu/soplang-nlu.mjs')}
  finally{globalThis.fetch=previous}
}
const {parseCircuit}=await parser()
const {openRuntime}=await moduleAt('models/common/runtime.mjs')
const {default:initSQL}=await moduleAt('../../build/sql/sql.mjs')
const {lemmatiseWord}=await moduleAt('../../build/nlu/morph.mjs')
const {withAcknowledgement}=await moduleAt('wireVMTools/misc/acknowledgement.mjs')
const {editorExecution}=await moduleAt('models/common/editor-execution.mjs')
const {interviewPolicy}=await moduleAt('wireVMTools/profiling/sequence.mjs')
const {adjacent}=await moduleAt('models/profiling/interview/adjacent.mjs')
const {exchangeProjection}=await moduleAt('models/common/exchanges.mjs')
const {request}=await moduleAt('wireVMTools/common/inference.mjs')
const {reading,get,handle}=await moduleAt('wireVMTools/common/wires.mjs')
const {openState,restore}=await moduleAt('wireVMTools/common/state.mjs')
const {start}=await moduleAt('wireVMTools/diagram/scene.mjs')
const {hasher}=await moduleAt('models/common/encoder.mjs')

async function environment(){
  // Mirror the signed loader only through the input4 projection, with no
  // syntax reader for future answers and no action weights loaded.
  const item=manifest.active.wireVSS,{joint}=item,files=manifest.assets
  assert.equal(item.sha256,live.release.policy)
  const load=async f=>{
    assert(Object.hasOwn(files,f)&&f!==item.name+'.zip'&&f!=='nlu/rvss.zip'&&f!=='boundary92.json')
    return Uint8Array.from(read(new URL('../../build/'+f,app),files[f])).buffer
  }
  const openSQL=async()=>initSQL({wasmBinary:await load('sql/sql.wasm')})
  const source={name:item.name,mode:item.mode,arm:item.arm,variant:item.variant,dataset:joint.sourceMenu}
  const base=await openRuntime({item:source,files,load,parse:parseCircuit,lemmatiseWord,openSQL,tools:withAcknowledgement})
  Object.assign(base.host,editorExecution(['name','property','arrow','size','lookup']),
    {sourceOrder:true,nominalSpans:true,composeKnowledge:true})
  const settings=JSON.parse(new TextDecoder().decode(await load(joint.settings)))
  const runtime=adjacent(await interviewPolicy(base,settings,{positions:joint.positions,windowSize:joint.positions}))
  const config=runtime.lib.config
  config.dataset=sha(sha(config.dataset+'-'+joint.arm)+'-exchanges-v1-'+joint.inputCondition)
  assert.equal(config.dataset,item.dataset)
  config.limit=runtime.host.limit=joint.positions
  exchangeProjection(runtime,joint.inputCondition,()=>{throw Error('Unexpected reply')})
  return runtime
}

const key=([,h,b])=>h+':'+b
function remap(from,to){
  const addresses=new Map(),reused=new Set()
  for(const item of to){
    const k=key(item)
    if(addresses.has(k))reused.add(k)
    addresses.set(k,item[0])
  }
  const original=new Set(from.map(key))
  assert.equal(original.size,from.length)
  const moved=[],lost=[],kept=[]
  for(const item of from){
    const k=key(item)
    if(reused.has(k)||!addresses.has(k))lost.push(item[0])
    else if(addresses.get(k)===item[0])kept.push(item[0])
    else moved.push([item[0],addresses.get(k)])
  }
  return {kept,moved,lost,extra:to.filter(t=>!original.has(key(t))).map(t=>t[0])}
}

function frame(runtime,q,sop,order,mode){
  const menu=runtime.lib.config
  const positions=menu.public.length
  const seed={...runtime,host:{...runtime.host,...mode}}
  const state=q.initial_world?restore(seed.host,q.initial_world):
    {...start(q.scene),focus:q.focus??'',pending:q.pending??null}
  state.current=openState(seed.host,state)
  const parts=[reading(parseCircuit,sop,order)]
  const {enc,inputWires}=request(seed,state,parts)
  const pair=hasher(menu.bins)
  const ids=[]
  const offered=inputWires.filter(w=>w.type==='vm.value').map(w=>{
    const addr=enc.handles.indexOf(w.id)
    assert(addr>=positions)
    const f=enc.features[addr-positions][4],name=get(w,'text')
    assert.deepEqual(f,pair('value',name))
    assert.equal(w.id,'literal.'+handle(name))
    ids.push(sha(w.id))
    return [addr,f[1],f[2]]
  })
  const c=order?coordinates(parts,enc,positions):null
  return {offered,ids,context:enc.context,coordinates:c,start:digest([enc.features,enc.handles]),
    fingerprint:fingerprint(menu,enc).sha256}
}

function against(initial,f,ref,live,pairs){
  const moved=remap(ref.offered,f.offered)
  const shifts=new Map([...moved.moved,...moved.kept.map(x=>[x,x])])
  const links=pairs.map(pair=>[pair,pair.map(id=>shifts.get(id)??null)])
  const originally=new Map(initial.offered.map((v,i)=>[key(v),initial.ids[i]]))
  const immutable=f.offered.every((v,i)=>!originally.has(key(v))||originally.get(key(v))===f.ids[i])
  return {offers:f.offered.length,unchangedRetainedIds:immutable,...moved,links,
    originalOffers:equal(f.offered,ref.offered),originalPhysical:f.fingerprint===ref.fingerprint,
    liveOffers:equal(f.offered,live.offered),liveIds:equal(f.ids,live.ids),
    liveContext:equal(f.context,live.context),liveFeatures:f.start===live.start,
    livePhysical:f.fingerprint===live.fingerprint,liveCoordinates:f.coordinates?equal(f.coordinates,live.coordinates):null,
    fingerprint:f.fingerprint,coordinates:f.coordinates?sha(line(f.coordinates)):null}
}

function evaluate(runtime,r,q,ref,l){
  assert(r.rank===q.rank&&q.rank===ref.rank&&ref.rank===l.rank&&ref.text===sha(q.text))
  assert(!q.history?.length&&l.whole.complete)
  const sop=r.restore==='a'?ref.syntax:lines(ref.syntax)
  const record={rank:r.rank,key:r.key,row:r.row,tag:r.restore,original:sha(ref.syntax),
    declarations:sha(sop),liveSop:l.syntax,declaredSyntaxExact:sha(sop)===l.syntax}
  const outcome=recover(ref.bins,{text:q.text,sop,keys:ref.offered})
  assert.equal(outcome.result,r.features.recovery)
  record.status=outcome.result
  const initial=frame(runtime,q,sop,null,{nominalSpans:false,sourceOrder:false,valueProjection:'nominal-v1'})
  const test=f=>against(initial,f,ref,l.whole,r.pairs)
  record.nominal=test(initial)
  record.linked=test(frame(runtime,q,sop,null,{nominalSpans:false,sourceOrder:false}))
  record.subgroups=test(frame(runtime,q,sop,null,{nominalSpans:true,sourceOrder:false}))
  if(outcome.result!=='complete')return record
  assert.deepEqual(outcome.data,ref.coordinates)
  const check=validateSyntax(q.text,sop)
  assert(check.valid)
  const candidate=preserveLiterals(q.text,{check,sop})
  assert.equal(candidate.sop,sop)
  const order=sourceOrder(q.text,candidate)
  record.exactOrder=digest(order)===l.orderBytes
  // Only this arm uses the entire actual deployed projection. No adjustment
  // to addresses is applied. Collect a proof for each original typed value.
  const projected=frame(runtime,q,sop,order,{})
  record.current=test(projected)
  const lookup=new Map(projected.offered.map(([id],i)=>[id,projected.ids[i]]))
  const intervals=new Map(projected.coordinates.spans)
  const target=new Map([...record.current.moved,...record.current.kept.map(id=>[id,id])])
  const bindings=[]
  for(const [id,locs] of ref.coordinates.spans){
    const addr=target.get(id)
    const handles=new Set(locs.map(([a,b])=>sha('literal.'+handle(order.slice(a,b).map(p=>p.value).join(' ')))))
    const match=handles.size===1&&handles.has(lookup.get(addr))&&equal(locs,intervals.get(addr))
    bindings.push([id,addr??null,match])
  }
  record.verified=bindings.filter(([, ,ok])=>ok).length
  record.verifiable=bindings.length
  record.unknown=bindings.filter(([, ,ok])=>!ok)
  return record
}

function summarize(rows){
  const t={rows:rows.length,errors:rows.filter(r=>r.error).length,
    declaredSyntaxExact:rows.filter(r=>r.declaredSyntaxExact).length,
    exactOrder:rows.filter(r=>r.exactOrder).length,
    verifiable:rows.reduce((n,r)=>n+(r.verifiable??0),0),verified:rows.reduce((n,r)=>n+(r.verified??0),0)}
  for(const mode of ['nominal','linked','subgroups','current']){
    const frames=rows.flatMap(r=>r[mode]?[r[mode]]:[])
    const sum=fn=>frames.reduce((n,v)=>n+fn(v),0)
    const counts={rows:frames.length,offers:sum(r=>r.offers)}
    for(const k of ['kept','moved','lost','extra','links'])counts[k]=sum(r=>r[k].length)
    counts.transferredPairs=sum(r=>r.links.filter(([,p])=>p.every(v=>v!==null)).length)
    for(const k of ['originalOffers','originalPhysical','liveOffers','liveIds','liveContext',
        'livePhysical','liveCoordinates','liveFeatures','unchangedRetainedIds'])
      counts[k]=sum(v=>Number(v[k]))
    t[mode]=counts
  }
  return t
}

const runtime=await environment()
try{
  const rs=[]
  for(const [i,r] of selected.rows.entries())if(r.restore){
    try{rs.push(evaluate(runtime,r,raw[i],refs[i],obs[i]))}
    catch(e){
      console.log(r.key,r.row,e.message.slice(0,150))
      rs.push({key:r.key,row:r.row,rank:r.rank,tag:r.restore,status:r.features.recovery,
        error:{name:e.name,message:e.message.split('\n')[0].slice(0,130)}})
    }
  }
  assert.equal(rs.length,25)
  const valid=rs.filter(r=>r.status==='complete')
  const code=['legacy.mjs','../restore147/linebreaks.mjs','../restore147/recover.mjs',
    '../spans132/align.mjs','../../../../soplang-nlu/lib/syntax.mjs',
    '../../../../soplang-nlu/lib/source-order.mjs','../../../../soplang-nlu/lib/literal-spans.mjs']
  const scripts=Object.fromEntries(code.map(f=>[f,sha(readFileSync(here+f))]))
  const out={live:liveSha,sample:sampleSha,panel:panelSha,scripts,rows:archive(base+'legacy.jsonl.gz',rs),
    all:summarize(rs),complete:summarize(valid),a:summarize(valid.filter(r=>r.tag==='a')),
    b:summarize(valid.filter(r=>r.tag==='b')),unavailable:summarize(rs.filter(r=>r.status!=='complete'))}
  console.log(save(base+'legacy.json',line(out)),out.all.rows,out.all.errors,out.complete.current)
}finally{await runtime.lib.close?.()}
