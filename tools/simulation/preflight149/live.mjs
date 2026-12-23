// Read signed original visitor inputs only. The teacher can replay a *prior*
// exchange. No drawing action, label or candidate decision for the current
// request is loaded. Only the deployed reader and boundary model predict.
import assert from 'node:assert/strict'
import {readFileSync,realpathSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {coordinates} from '../position133/runtime.mjs'
import {fingerprint} from '../rounds131/transaction.mjs'
import {snapshot} from './binary.mjs'
import {open,read,sha,digest,line,save,tape,archive,panelSha,here} from './evidence.mjs'

const {base,panel}=open(process.argv[2])
const queries=tape(base+'sources.jsonl.gz',panel.requests,panel.size)
const tag=process.argv[3]??'live'
assert(/^[a-zA-Z0-9_-]+$/.test(tag))
const docs=new URL('../../../../nlu-demo/docs/',import.meta.url)
const mount=new URL('model-comparison/wire-c4307b3d014008e0/',docs)
const app=new URL('model-comparison/',mount)
const root=realpathSync(docs)+'/'
const path=file=>new URL(file,app)
const files={}
function bytes(url,expected){
  assert.equal(url.protocol,'file:')
  const name=realpathSync(fileURLToPath(url))
  assert(name.startsWith(root))
  const key=name.slice(root.length)
  const buffer=readFileSync(name)
  const hash=sha(buffer)
  if(expected)assert.equal(hash,expected,key)
  if(files[key])assert.equal(hash,files[key],key)
  files[key]=hash
  return buffer
}
const code=Object.fromEntries([
  'live.mjs','binary.mjs','evidence.mjs','../rounds131/transaction.mjs',
  '../edges143/features.mjs','../edges143/runtime.mjs','../position133/runtime.mjs',
  '../position133/geometry.mjs','../spans132/literals.mjs',
  '../../../models/common/encoder.mjs','../../../models/common/space.mjs',
  '../../../wireVMTools/common/wires.mjs'
].map(f=>[f,sha(readFileSync(here+f))]))
const previous=globalThis.fetch
globalThis.fetch=async url=>new Response(bytes(new URL(url)))

async function load(){
  bytes(new URL('session.mjs',mount),'e9d07c093727fd0a184d5be205c421d933f2af1b19032deeb735aac800a7c447')
  bytes(path('studio.mjs'),'b751b580c49c62886af0b6dc5fdd7341bf339f30654947328973f1ad5d74fb0c')
  bytes(path('loader.mjs'),'47328d967e96ea9d3e8c308927a45c293172babbd559ce9e6d25a578909e24f3')
  for(const f of readdirSync(app,{recursive:true}).sort())if(f.endsWith('.mjs'))bytes(path(f))
  const url=new URL('build/manifest.mjs',mount)
  bytes(url,'d76d2d220fb73759780e5cbead8dcf33c20a3c7d6a104b4ef2a9639df86e8ed9')
  const {default:manifest}=await import(url)
  const item=manifest.active.wireVSS
  const {joint}=item
  const bundle=new URL('build/nlu/soplang-nlu.mjs',mount)
  bytes(bundle,joint.reader.bundle)
  const zip=bytes(new URL('build/nlu/rvss.zip',docs),joint.reader.model)
  assert.equal(manifest.files['nlu/rvss.zip'].sha256,joint.reader.model)
  const boundary=bytes(path('../../build/boundary92.json'),manifest.assets['boundary92.json'])
  for(const f of ['sql/sql.mjs','nlu/morph.mjs'])bytes(path('../../build/'+f))
  const nlu=await import(bundle)
  const {loadPolicy}=await import(path('loader.mjs'))
  const {space}=await import(path('models/common/space.mjs'))
  const {seed,hasher}=await import(path('models/common/encoder.mjs'))
  const {boundaryModel}=await import(path('tools/simulation/boundary92/scorer.mjs'))
  const {request}=await import(path('wireVMTools/common/inference.mjs'))
  const {reading,get,handle}=await import(path('wireVMTools/common/wires.mjs'))
  const {openState,restore}=await import(path('wireVMTools/common/state.mjs'))
  const {start}=await import(path('wireVMTools/diagram/scene.mjs'))
  const reader=await nlu.createReader({strategy:nlu.rvss,readings:1,includeSourceOrder:true,
    modelUrl:Uint8Array.from(zip).buffer})
  const {runtime,model}=await loadPolicy(item.name,nlu.parseCircuit,()=>{},item.sha256)
  const config=runtime.lib.config,constants=config.public.length
  assert.equal(config.dataset,item.dataset)
  assert.equal(config.positions,joint.positions)
  assert.equal(runtime.host.sourceOrder,true)
  assert.equal(runtime.host.nominalSpans,true)
  const spec={release:item.name,policy:item.sha256,dataset:item.dataset,reader:joint.reader,
    condition:joint.inputCondition,partition:joint.partition,constants,bins:config.bins,
    positions:config.positions,declared:joint.parameterRules}
  const {project}=boundaryModel(JSON.parse(boundary))
  const parse=(syntax,order)=>[reading(nlu.parseCircuit,syntax,order)]
  const close=async()=>{await model.close?.();await runtime.lib.close?.();await reader.close?.()}
  return {runtime,config,constants,convert:space(config),seed,pair:hasher(config.bins),project,
    reader,parse,request,get,handle,restore,openState,start,spec,close}
}

async function incoming(tool,q,prior){
  const {runtime,start,restore,openState,request,parse}=tool
  if(q.initial_world){
    assert(!q.scene&&!q.history?.length)
    return restore(runtime.host,q.initial_world)
  }
  const first=q.history?.[0]??q
  let state={...start(first.scene),focus:first.focus??'',pending:first.pending??null}
  state.current=openState(runtime.host,state)
  for(const past of q.history??[]){
    const witness={id:past.id,before:digest(state.scene)}
    prior.push(witness)
    assert.deepEqual(state.scene,past.scene)
    assert.equal(state.focus,past.focus??'')
    const tx=request(runtime,state,parse(past.syntax,past.sourceOrder))
    witness.input=digest([tx.enc.features,tx.enc.handles])
    assert.equal(witness.input,past.expectedStart)
    // Exactly the saved earlier transaction including STOP, never the current one.
    let i=0
    const result=await tx.predict({begin:()=>()=>structuredClone(past.calls[i++]??null)})
    assert.equal(i,past.calls.length+1)
    assert.equal(result.decisions,i)
    assert(!result.error&&!result.partial&&!result.interrupted&&!result.session.pending)
    assert.deepEqual(result.calls,past.calls)
    assert.equal(result.receipts.length,past.calls.length)
    for(const [j,r] of result.receipts.entries())assert(!r.issue&&r.type===past.calls[j].type&&r.position===j+1)
    const done=await runtime.remember(result)
    state=done.session
    Object.assign(witness,{after:digest(state.scene),exchange:digest(state.transcript.at(-1)),
      reply:sha(done.presentation.text),syntax:sha(done.replySyntax),receipts:digest(result.receipts)})
    assert.equal(witness.after,past.afterDigest)
    assert.deepEqual(state.scene,past.after)
    assert.equal(done.presentation.text,past.reply)
    assert.equal(done.replySyntax,past.replySyntax)
    assert.equal(witness.exchange,past.exchange)
    assert.equal(state.transcript.length,prior.length)
    witness.complete=true
  }
  assert.deepEqual(state.scene,q.scene)
  assert.equal(state.focus,q.focus??'')
  return state
}

function measure(t,state,parts,record){
  const {runtime,config,constants,request,get,handle,pair,seed,convert}=t
  const {enc,inputWires}=request(runtime,state,parts)
  const {features,handles}=enc
  assert.equal(features.at(-1).length,1)
  assert.equal(features.length+constants,handles.length)
  record.context=enc.context
  record.fingerprint=fingerprint(config,enc).sha256
  record.start=digest([features,handles])
  const ids=[],offered=[]
  const current=new Map(inputWires.filter(w=>w.type==='vm.value').map(w=>[w.id,get(w,'text')]))
  for(const [i,f] of features.entries()){
    if(f[0][1]!==seed('vvm.value')||f[1]?.[1]!==seed('vinput'))continue
    const address=constants+i,id=handles[address],text=current.get(id)
    assert.equal(typeof text,'string')
    assert.equal(id,'literal.'+handle(text))
    assert.deepEqual(f[4],pair('value',text))
    offered.push([address,f[4][1],f[4][2]])
    ids.push(sha(id))
  }
  assert.equal(current.size,offered.length)
  assert.equal(ids.length,new Set(ids).size)
  record.offered=offered
  record.ids=ids
  const order=coordinates(parts,enc,constants)
  record.coordinates=order
  record.coordinateBytes=sha(line(order))
  const linked=Array(constants).concat(features.map(convert))
  record.arrays=snapshot(linked,{...enc,order133:order},constants)
  record.complete=true
}

const failure=(phase,error)=>({phase,name:error.name,message:String(error.message).split('\n')[0].slice(0,180)})
async function one(t,q){
  const r={rank:q.rank,text:sha(q.text),prior:[]}
  let phase='reader'
  try{
    assert(q.text.trim().length&&q.text.length<=1400)
    const prediction=await t.reader.propose(q.text.trim())
    const answer=prediction.candidates?.[0]
    if(!answer?.sop)throw Error(prediction.error||'Unavailable syntax reading')
    r.syntax=sha(answer.sop)
    r.order=answer.sourceOrder
    r.orderBytes=Array.isArray(r.order)?digest(r.order):null
    phase='parser'
    const parts=t.parse(answer.sop,answer.sourceOrder)
    phase='history'
    const state=await incoming(t,q,r.prior)
    r.before=digest(state.scene)
    r.whole={}
    try{measure(t,state,parts,r.whole)}catch(e){r.whole.error=failure('intact input',e)}
    phase='projection'
    const projected=t.project(parts)
    r.gaps=projected.decisions
    r.parts=Math.max(1,projected.parts.length)
    if(r.parts>1){
      r.isolated=[]
      for(const p of projected.parts){
        const arm={}
        r.isolated.push(arm)
        try{measure(t,state,p,arm)}catch(e){arm.error=failure('isolated circuit',e)}
      }
    }
    assert.equal(digest(state.scene),r.before,'Incoming scene changed')
  }catch(e){r.error=failure(phase,e)}
  return r
}

let tool
try{
  tool=await load()
  const data=[]
  for(const q of queries){
    assert(Object.keys(q).every(k=>['rank','text','initial_world','scene','history','focus','pending'].includes(k)))
    const row=await one(tool,q)
    data.push(row)
    if(row.error||row.whole?.error||row.isolated?.some(p=>p.error))
      console.log(q.rank.slice(0,16),row.error??row.whole.error??row.isolated.find(p=>p.error).error)
  }
  const rows=archive(base+tag+'.jsonl.gz',data)
  const complete=data.filter(r=>!r.error&&r.whole?.complete&&(!r.isolated||r.isolated.every(p=>p.complete))).length
  const header={panel:panelSha,requests:panel.requests,code,files,release:tool.spec,rows,
    size:data.length,complete,currentDrawingPredictions:0}
  console.log(save(base+tag+'.json',line(header)),data.length,complete,rows.bytes)
}finally{
  try{await tool?.close()}finally{globalThis.fetch=previous}
}
