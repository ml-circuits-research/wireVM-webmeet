// Training labels only. Verify both the endpoint of the first question and the
// diagram effect of the second turn on the actual editor and interview state.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync,gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {read,reader,readerInfo} from '../sopreader.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {file,load,digest,literal} from '../backward31/core.mjs'
import {answer} from '../author38/result.mjs'
import {policy} from '../arms.mjs'

const [writer,split,out,first='0',stride='1']=process.argv.slice(2)
const claude=['opus','haiku','sonnet'].includes(writer)
assert(claude||['luna','terra','sol'].includes(writer))
assert(['train','writer-transfer'].includes(split))
assert(+first>=0&&+first<+stride)
const retry=process.argv[7]==='refill'
const campaign=writer+(split==='train'?(retry?'mixfill72':'mixed72'):(retry?'mixcatch72':'mixdev72'))
const dir='subscription/'+campaign+'/'
const [proof]=load(dir+'allocation.json'),packets=load(dir+'inputs.jsonl')
const lock=JSON.parse(readFileSync(file('../mixed72/allocation.json')))
const raw=gunzipSync(readFileSync(file('../mixed72/plans.jsonl.gz'))).toString()
assert.equal(digest(raw),lock.sha256)
assert.equal(lock.sha256,proof.plans)
assert.equal(proof.inputs,digest(packets))
const plans=new Map(raw.trimEnd().split('\n').map(JSON.parse).filter(p=>p.split===split).map(p=>[p.id,p]))
const ids=packets.flatMap(p=>p.ids)
assert.equal(new Set(ids).size,proof.n)
assert.equal(ids.length,proof.n)
if(retry){
  const original=load('subscription/'+writer+(split==='train'?'mixed72':'mixdev72')+'/allocation.json')[0]
  assert.equal(original.inputs,proof.original)
  assert(ids.every(id=>plans.has(id)))
}else assert.deepEqual([...plans.keys()].sort(),ids.sort())
const questions=new Map(lock.questions.map(q=>[q.id,q]))
const bank=[...policyConfig.bank]
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
runtime.host.nominalSpans=true
const active=exchangeProjection(await policy(runtime,'frozen',bank),'input4',read)
const cfg=active.lib.config
const clean=s=>s.toLowerCase().replace(/\s+/gu,' ').trim()
function assign(call,tx,before,hints){
  const item=structuredClone(call)
  if(item.type==='tool.draw-find'){
    const hint=hints.shift()
    assert.equal(item.args.query,literal(hint.phrase))
    const phrase=clean(hint.phrase),options=[phrase,'the '+phrase,phrase+' one','the '+phrase+' one']
    const possible=tx.inputWires.filter(w=>w.type==='vm.value'&&options.includes(clean(get(w,'text'))))
    if(!possible.length)throw Error('unavailable description')
    item.args.query=possible.sort((a,b)=>get(b,'text').length-get(a,'text').length)[0].id
    return {item,hint}
  }
  for(const [key,slot] of Object.entries(item.args)){
    if(slot==='@question')item.args[key]=before.questions.find(q=>!q.status)?.id
    if(slot.startsWith('@evidence.')){
      const value=slot.slice('@evidence.'.length)
      const spans=tx.inputWires.filter(w=>w.type.startsWith('syntax.')&&w.slots.some(([,t,a])=>t==='str'&&a===value))
      if(spans.length!==1)throw Error('Missing or ambiguous explicit score source')
      item.args[key]=tx.markers.find(w=>w.type==='profile.live-source'&&get(w,'wire')===spans[0].id)?.id
    }
    assert(item.args[key])
  }
  return {item}
}
async function execute(state,syntax,plan,list,trace){
  const tx=request(active,state,sentences(syntax))
  verifyWorld(state,tx)
  const hints=list.flatMap(g=>g.hints)
  const calls=trace.calls=[]
  const before=active.interview.snapshot(state.interview??active.interview.initial)
  trace.start=digest([tx.enc.features,tx.enc.handles])
  trace.context=tx.enc.context
  for(const call of plan){
    const {item,hint}=assign(call,tx,before,hints)
    calls.push(item)
    wireTarget(cfg,tx.enc,item)
    await tx.step(item)
    if(hint){
      const w=tx.observations.at(-1)
      assert.equal(w.type,'draw.outcome')
      assert.equal(get(w,'status'),hint.status)
      assert.deepEqual(all(w,'object'),hint.objects)
    }
  }
  assert(!hints.length)
  wireTarget(cfg,tx.enc,null)
  const result=await active.remember({...tx.finish(),observations:tx.observations,calls})
  const prior=result.session.transcript.at(-1)
  trace.reply=result.presentation.text
  const q=result.interviewQuestion&&policyConfig.questions.readings.find(v=>v.prompt===result.interviewQuestion)
  if(result.interviewQuestion)assert(q)
  trace.replySyntax=[result.replySyntax,q?.syntax].filter(Boolean).join(' || ')
  assert(prior.reply.length&&trace.reply&&trace.replySyntax)
  trace.exchange=digest(prior)
  trace.after=digest(result.session.scene)
  return result
}
async function verify(row,plan){
  const {axis,score,method}=plan.profile
  const q=questions.get(axis)
  bank.splice(0,bank.length,...policyConfig.bank.filter(b=>b.id===axis),...policyConfig.bank.filter(b=>b.id!==axis))
  row.axis=axis
  row.method=method
  row.opening={}
  const state=trainingSession(plan.scene)
  const first=await execute(state,q.opening.syntax,q.opening.calls,[],row.opening)
  assert.deepEqual(state.scene,first.session.scene)
  assert.equal(first.interviewQuestion,q.question)
  assert.equal(row.opening.reply,q.opening.reply)
  assert.equal(row.opening.replySyntax,q.opening.replySyntax)
  const before=active.interview.snapshot(first.session.interview)
  const pending=before.questions.find(t=>!t.status)
  assert.equal(pending.axis,axis)
  if(!row.say)throw Error('Missing wording')
  row.syntax=await read(row.say)
  const done=await execute(first.session,row.syntax,plan.calls,plan.intents,row)
  assert.equal(row.after,plan.effect)
  const profile=active.interview.snapshot(done.session.interview)
  assert.equal(profile.questions.find(q=>q.id===pending.id)?.status,'answered')
  const observation=profile.observations.find(o=>o.axis===axis&&o.turn===2)
  assert.equal(observation?.score,score)
  assert.equal(observation.basis,method==='observe'?'stated':'inferred')
  assert(observation.answer&&get(done.session.interview.get(observation.answer),'question')===pending.id)
  assert(done.interviewQuestion&&profile.questions.find(q=>!q.status))
  assert(!done.session.pending)
  row.observation=observation
  row.next=done.interviewQuestion
  row.accepted=true
}
mkdirSync(out,{recursive:true})
try{
  for(const packet of packets){
    if(packet.i%Number(stride)!==Number(first))continue
    const path=file(dir+(claude?'part':writer)+'-'+packet.i+'.jsonl')
    const dest=join(out,writer+'-'+packet.i)
    if(!existsSync(path)||existsSync(dest+'.json'))continue
    const [receipt]=load(dir+(claude?'part':writer)+'-'+packet.i+'.jsonl')
    assert.equal(receipt.request,digest(packet.body))
    assert.deepEqual(receipt.ids,packet.ids)
    const valid=!claude||receipt.num_turns===1&&receipt.code===0&&receipt.model?.includes(writer)
    const {items}=valid?answer(receipt,packet.ids):{items:[]}
    const failures={},rows=[]
    for(const [index,parent] of packet.ids.entries()){
      const response=items[index]
      const row={id:parent+'-'+writer,parent,writer:receipt.model,split,packet:packet.i,index,say:response?.say}
      try{await verify(row,plans.get(parent))}
      catch(e){
        row.accepted=false
        row.error=e.message.slice(0,220)
        const key=row.error.split('\n')[0]
        failures[key]=(failures[key]??0)+1
      }
      rows.push(row)
    }
    const body=rows.map(r=>JSON.stringify(r)+'\n').join('')
    const info={writer,split,packet:packet.i,inputs:proof.inputs,receipt:digest(receipt),
      reader:readerInfo.model,bundle:readerInfo.bundle,n:rows.length,accepted:rows.filter(r=>r.accepted).length,
      raw:digest(body),failures}
    writeFileSync(dest+'.jsonl.gz',gzipSync(body),{flag:'wx'})
    writeFileSync(dest+'.json',JSON.stringify(info,null,2)+'\n',{flag:'wx'})
    console.log(packet.i,info.accepted,'of',rows.length,failures)
  }
}finally{await runtime.lib.close();await reader.close()}
