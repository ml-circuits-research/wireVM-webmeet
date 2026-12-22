// Offline only. Validate candidate cuts against the actual editor and
// exchange history. No policy is scored and no author is contacted here.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {readFileSync,writeFileSync,existsSync,mkdirSync,createWriteStream} from 'node:fs'
import {join,basename,resolve} from 'node:path'
import {gzipSync,gunzipSync,createGzip} from 'node:zlib'
import {pipeline} from 'node:stream/promises'
import {createHash} from 'node:crypto'
import {openModel} from '../../../models/common/release.mjs'
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {editorExecution} from '../../../models/common/editor-execution.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {serialize} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {withInitialQuestion} from '../connections86/context.mjs'
import {policy} from '../arms.mjs'
import {readerId,close,readReply} from '../contrasts74/reader.mjs'

const [part,count]=process.argv.slice(2,4).map(Number)
const [dest='replay',selected]=process.argv.slice(4)
assert(part>=0&&part<count&&Number.isInteger(part)&&Number.isInteger(count))
assert(/^[a-z0-9-]+$/.test(dest))
const root=resolve(import.meta.dirname,'../../..')
const workspace=join(root,'runs/circuit91',dest)
mkdirSync(workspace,{recursive:true})
const prefix=join(workspace,'part-'+part)
for(const ext of ['.json','.jsonl.gz'])assert(!existsSync(prefix+ext))
const sha=x=>createHash('sha256').update(x).digest('hex')
const hash=x=>sha(JSON.stringify(x))
const same=(a,b,msg)=>{if(!isDeepStrictEqual(a,b))throw Error(msg)}
const read=(p,sig)=>{
  const data=readFileSync(p)
  if(sig)assert.equal(sha(data),sig)
  return data
}
const audit=join(root,'tests/lineage/simulation')
const report=JSON.parse(read(join(audit,'circuit91/order74.json')))
const schedule=JSON.parse(read(join(audit,'order74/schedule.json'),report.schedule))
const archive=read(join(audit,'circuit91/assignments.jsonl.gz'))
const assignments=new Map()
let assigned=0
for(const line of gunzipSync(archive).toString().trimEnd().split('\n')){
  const r=JSON.parse(line)
  if(selected==='digest'){
    if(!/^mass38\/order74-[A-Z]-contrast/.test(r.source))continue
  }else if(selected&&r.source!==selected)continue
  if(r.label!=='split'&&r.label!=='keep')continue
  if(assigned++%count!==part)continue
  if(!assignments.has(r.source))assignments.set(r.source,[])
  assignments.get(r.source).push(r)
}
assert(assigned>0)
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,editorExecution(),{nominalSpans:true,sourceOrder:true})
Object.assign(runtime,{inputCondition:'input4',readReply})
const bank=[...policyConfig.bank]
const active=await policy(runtime,'frozen',bank)
const config=active.lib.config
const meta={shard:part,shards:count,source:selected,script:sha(read(import.meta.filename)),
  assignments:sha(archive),sourceSchedule:report.schedule,reader:readerId,condition:'input4',
  parameterRules:active.host.parameterRules,menu:config.dataset,projection:report.projection,
  planned:assigned,rows:0,labels:{},accepted:{},errors:{},units:0,decisions:0,history:0,priorReplies:0}
assert.equal(sha(read(join(root,'models/common/circuits.mjs'))),meta.projection)
assert.deepEqual(readerId,schedule.reader)
const increment=(o,k)=>o[k]=(o[k]??0)+1
function declaredSteps(r){
  const receipts=r.receipts??[]
  return receipts.map(t=>{
    const own=new Set(t.rows)
    return r.observations.filter(w=>own.has(w.id)&&
      (w.type==='draw.result'||w.type==='draw.view'||w.type==='draw.outcome'||w.type==='draw.focus'))
      .map(w=>[w.type,w.slots.filter(([key])=>key!=='by'&&key!=='revision')])
  })
}
async function apply(state,inputs,calls,remember=true){
  const tx=request(active,state,inputs)
  const startHash=hash([tx.enc.features,tx.enc.handles])
  const targets=[]
  let i=0
  const result=await tx.predict({begin:()=>enc=>{
    const item=calls[i++]??null
    targets.push(wireTarget(config,enc,item))
    return item
  }})
  if(result.error||result.partial||result.interrupted||result.session.pending)
    throw Error(result.error||result.interrupted||'Failed transaction or unresolved question')
  if(i!==calls.length+1||result.receipts.length!==calls.length)throw Error('Incomplete teacher program')
  same(result.calls,calls,'Executed a different program')
  const committed=remember?await active.remember(result):result
  return {result:committed,startHash,targets,context:tx.enc.context,events:declaredSteps(result)}
}
async function verify(row,r,out){
  const axis=row.openingAxis
  bank.splice(0,bank.length,...policyConfig.bank.filter(x=>x.id===axis),...policyConfig.bank.filter(x=>x.id!==axis))
  const initial=row.history[0]??row
  let state={...start(initial.scene),focus:initial.focus??''}
  if(row.initialQuestion)state=withInitialQuestion(active,state,row.initialQuestion)
  out.phase='history'
  for(const past of row.history){
    if(!past.sourceOrder)throw Error('Unordered historical reading')
    same(past.scene,state.scene,'Unexpected history scene')
    same(past.focus??'',state.focus,'Unexpected history focus')
    const {result}=await apply(state,sentences(past.syntax,past.sourceOrder),past.calls)
    same(past.after,result.session.scene,'Different history scene')
    if(past.reply!==result.presentation.text&&past.reply!==result.response)throw Error('Different prior tool reply')
    state=result.session
  }
  same(row.scene,state.scene,'Unexpected initial scene')
  same(row.focus??'',state.focus,'Unexpected initial focus')
  out.phase='intact'
  const whole=sentences(row.syntax,row.sourceOrder)
  const reference=await apply(state,whole,row.calls,r.label==='keep')
  const expected=reference.result.session
  if(row.afterDigest)same(hash(expected.scene),row.afterDigest,'Whole request differs from the archived scene digest')
  else same(expected.scene,row.after,'Whole request differs from the archived board')
  if(selected==='digest')assert(row.afterDigest&&!row.after)
  if(row.expectedStart)same(reference.startHash,row.expectedStart,'Changed original input')
  const {parts}=syntaxCircuits(whole)
  same(parts.length,r.units,'Projection changed')
  out.reference={start:reference.startHash,after:hash(expected.scene),focus:expected.focus,
    decisions:reference.targets.length,events:hash(reference.events)}
  if(r.label==='split'){
    assert.equal(parts.length,r.goals.length)
    for(const [j,[unit]] of parts.entries()){
      out.phase='part'
      out.unit=j
      const indices=r.goals[j].calls
      const calls=indices.map(k=>row.calls[k])
      const syntax=unit.map(serialize).join('\n')
      const restored=sentences(syntax,unit.sourceOrder)
      same(restored,[unit],'Projected syntax round trip failed')
      const {result,startHash,targets,context,events}=await apply(state,restored,calls)
      const next=result.session
      same(events,indices.map(i=>reference.events[i]),'Different lookup or editing effect')
      if(next.transcript.length!==(state.transcript?.length??0)+1)throw Error('Missing transcript exchange')
      if(!next.transcript.at(-1).reply.length)throw Error('Empty assistant reading')
      out.units.push({syntax,sourceOrder:unit.sourceOrder,calls,indices,focus:state.focus,scene:hash(state.scene),
        after:hash(next.scene),afterFocus:next.focus,expectedStart:startHash,targets,context,
        reply:result.presentation.text,replySyntax:result.replySyntax,events:hash(events)})
      state=next
    }
    out.phase='end'
    same(state.scene,expected.scene,'Final board differs from intact')
    same(state.focus,expected.focus,'Final focus differs from intact')
    same(state.pending,expected.pending,'Final pending question differs from intact')
    same(state.interviewView,expected.interviewView,'Different profile')
  }
  delete out.unit
  out.phase='verified'
  out.accepted=true
}
const records=createGzip({level:3})
const completion=pipeline(records,createWriteStream(prefix+'.jsonl.gz',{flags:'wx'}))
const digest=createHash('sha256')
try{
  for(const [key,entries] of assignments){
    const source=schedule.sources[key]
    assert(source?.accepted)
    const bytes=read(join(root,'runs',basename(key),'scene.jsonl'),source.accepted)
    const rows=bytes.toString().trimEnd().split('\n')
    for(const r of entries){
      const line=rows[r.index]
      const row=JSON.parse(line)
      assert(row.id===r.id&&row.parent===r.parent&&row.split==='train'&&row.sourceOrder)
      const out={source:key,index:r.index,input:sha(line),id:r.id,family:r.parent,label:r.label,accepted:false,units:[]}
      try{await verify(row,r,out)}
      catch(error){
        out.error=error.message.slice(0,500)
        increment(meta.errors,out.phase+' / '+out.error.split('\n')[0].split(' literal.')[0].slice(0,80))
      }
      increment(meta.labels,r.label)
      if(out.accepted){
        increment(meta.accepted,r.label)
        meta.units+=out.units.length
        for(const u of out.units){
          meta.decisions+=u.targets.length
          if(u.context.history)meta.history++
          if(u.context.turns.includes('assistant'))meta.priorReplies++
        }
      }
      const encoded=JSON.stringify(out)+'\n'
      digest.update(encoded)
      if(!records.write(encoded))await new Promise(done=>records.once('drain',done))
      meta.rows++
      if(meta.rows%200===0)console.log(meta.rows,meta.accepted,meta.units,Object.entries(meta.errors).slice(0,4))
    }
  }
}finally{
  records.end()
  await completion
  await close()
  await active.lib.close()
}
meta.raw=digest.digest('hex')
writeFileSync(prefix+'.json',JSON.stringify(meta,null,2)+'\n',{flag:'wx'})
console.log('complete',meta.rows,meta.accepted,meta.units,meta.history,meta.priorReplies)
