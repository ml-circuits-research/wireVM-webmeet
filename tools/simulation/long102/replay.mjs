// Train-only replay with the current SOP reader. No language rules, policy weights
// or action generation. Only the registered teaching calls can be submitted.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {isDeepStrictEqual as equal} from 'node:util'
import {gzipSync,gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {aligned,readReply,readerId,close} from '../contrasts74/reader.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {withInitialQuestion,initialLength} from '../connections86/context.mjs'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../..')
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const digest=obj=>sha(JSON.stringify(obj))
const checksum=file=>sha(readFileSync(file))
const trace=s=>String(s).split('\n')[0].slice(0,250)
const [folder,number,output='replay']=process.argv.slice(2)
const base=resolve(root,folder)
assert(base.startsWith(join(root,'runs/long102')+sep))
assert(/^[a-z0-9-]+$/.test(output))
const lane=Number(number)
const index=join(base,'distribution.json')
const info=JSON.parse(readFileSync(index))
assert.equal(info.schedule,'919eae928db8458a9fb69a3babed7e6396d143c3b5c7f9bc1136b65fa2b05a46')
assert(Number.isInteger(lane)&&lane>=0&&lane<info.lanes)
assert.deepEqual(readerId,info.reader)
const input='input-'+lane+'.jsonl.gz'
const compressed=readFileSync(join(base,input))
assert.equal(sha(compressed),info.raw[input])
const jobs=gunzipSync(compressed).toString().trimEnd().split('\n').filter(Boolean)
assert.equal(jobs.length,info.groups.all.lanes[lane]??0)
const files=['tools/simulation/long102/replay','tools/simulation/paths100/recorded',
  'tools/simulation/arms','tools/simulation/live55/world','tools/simulation/connections86/context',
  'tools/simulation/contrasts74/reader','models/common/exchanges','models/common/committed-replies',
  'models/common/training/translate','models/common/encoder','models/common/release',
  'models/profiling/interview/policy-config','wireVMTools/misc/acknowledgement',
  ...['common/inference','common/policy-contract','common/state','common/vm','common/wires',
    'common/source-order','diagram/scene','diagram/draw','diagram/lookup'].map(p=>'wireVMTools/'+p)]
const tools=Object.fromEntries(files.map(n=>[n+'.mjs',checksum(join(root,n+'.mjs'))]))
const target=join(base,output)
mkdirSync(target,{recursive:true})
const dest=join(target,'part-'+lane)
assert(!existsSync(dest+'.json')&&!existsSync(dest+'.jsonl.gz'),'Choose a fresh replay folder')
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
const flags={sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true}
Object.assign(runtime.host,flags)
const order=[...policyConfig.bank]
const active=exchangeProjection(await policy(runtime,'frozen',order),'input4',readReply)
const cfg=active.lib.config
const counts={}
const bump=k=>counts[k]=(counts[k]??0)+1

// Legacy fixtures with no layout stored fixed spacing. Requiring equal labels
// alone would lose graph or geometry mistakes. Only automatic horizontal
// placement on a fresh single row can move. All other fields remain equal.
function compareScene(old,now,rolling,phase){
  if(!old)throw Error('Missing archived '+phase+' scene')
  if(equal(old,now))return {comparison:'exact'}
  const {layout,...body}=now
  assert(!old.layout&&layout,'Unexpected layout change in '+phase)
  if(equal(body,old))return {comparison:'layoutAdded'}
  assert(rolling&&layout.axis==='row'&&!layout.manual,'Changed non-automatic board in '+phase)
  const relabel=scene=>({...scene,objects:scene.objects.map(o=>o.kind==='node'?{...o,x:0}:o)})
  assert.deepEqual(relabel(old),relabel(body),'Changed archived board beyond horizontal spacing in '+phase)
  const before=old.objects.filter(o=>o.kind==='node')
  const after=now.objects.filter(o=>o.kind==='node')
  assert.deepEqual(layout.order,after.map(o=>o.id))
  assert(before.every((o,i)=>o.y===0&&o.x===320*i),'Archived scene does not use the legacy automatic row')
  assert(after.every((o,i)=>o.y===0&&(i===0?o.x===0:o.x>after[i-1].x)),'Changed horizontal order')
  return {comparison:'automaticSpacing',shifts:before.flatMap((o,i)=>o.x===after[i].x?[]:[[o.id,o.x,after[i].x]])}
}

function checkProfile(state,expected){
  if(!expected)return
  const view=active.interview.snapshot(state.interview??active.interview.initial)
  assert.deepEqual(view,expected,'Different prior profile or open question')
}

async function step(state,old,control){
  const {id,say,calls}=old
  const {rolling}=control
  const audit={id,scheduled:old.scheduledPrefix??true,priorSyntax:sha(old.syntax),priorReply:old.reply,
    priorAfter:digest(old.after??null),calls}
  control.steps.push(audit)
  audit.phase='prior'
  assert(calls.length&&id&&say)
  audit.before=compareScene(old.scene,state.scene,rolling,'before')
  assert.equal(state.focus,old.focus??'','Different starting focus')
  checkProfile(state,old.priorProfile)
  const snapshot=digest(state.scene)
  const prior=digest(state.transcript??[])
  audit.phase='reader'
  const reading=await aligned(say)
  const {syntax,sourceOrder}=reading
  audit.syntax=sha(syntax)
  audit.changedSyntax=old.syntax!==syntax
  audit.changedOrder=old.sourceOrder?!equal(old.sourceOrder,sourceOrder):null
  audit.phase='request'
  const tx=request(active,state,sentences(syntax,sourceOrder))
  verifyWorld(state,tx,initialLength(active,state))
  const expectedStart=digest([tx.enc.features,tx.enc.handles])
  const {context}=tx.enc
  audit.context=context
  const targets=audit.targets=[]
  const result=await tx.predict({begin:()=>enc=>{
    const call=calls[targets.length]??null
    assert(targets.length<=calls.length,'Extra teacher decision')
    audit.phase='pointer'
    const item=wireTarget(cfg,enc,call)
    const op=item[1]
    assert.equal(cfg.ops[op],call?.type??null,'Operation index')
    for(const [slot,key] of cfg.slots[op].entries())
      assert.equal(enc.handles[item[slot+2]],call.args[key],'Argument handle '+key)
    targets.push(item)
    audit.phase='transaction'
    return structuredClone(call)
  }})
  audit.receipts=result.receipts
  if(result.error||result.interrupted||result.partial||result.cancelled||result.session.pending)
    throw Error(result.error||result.interrupted||'Uncommitted or pending result')
  assert.equal(result.decisions,calls.length+1,'Wrong number of decisions')
  assert.equal(targets.length,calls.length+1,'Incomplete teacher sequence')
  assert.equal(targets.at(-1)[1],0,'STOP missing')
  assert.deepEqual(result.calls,calls,'Committed calls differ')
  assert.equal(result.receipts.length,calls.length,'Missing receipt')
  result.receipts.forEach((r,i)=>{
    assert(!r.issue&&!r.resolution&&r.position===i+1&&r.type===calls[i].type,'Teacher receipt issue or correction')
  })
  const lookups=result.observations.filter(w=>w.type==='draw.outcome')
  audit.matches=lookups.map(w=>({status:get(w,'status'),objects:all(w,'object'),skipped:all(w,'skipped'),
    guessed:!!get(w,'guessed')}))
  const finds=calls.filter(c=>c.type==='tool.draw-find')
  assert.equal(lookups.length,finds.length,'Mismatched lookup result count')
  if(finds.length){
    assert(audit.matches.every(m=>m.status==='found'&&m.objects.length===1&&!m.skipped.length&&!m.guessed),
      'Unverified lookup outcome')
    for(const [j,query] of finds.entries()){
      const selected=audit.matches[j].objects[0]
      const later=calls.slice(calls.indexOf(query)+1)
      assert(later.some(c=>Object.values(c.args).includes(selected)),'Lookup does not match a subsequent operand')
    }
  }
  audit.phase='effect'
  if(old.after)audit.after=compareScene(old.after,result.session.scene,rolling,'after')
  else{
    assert.equal(digest(result.session.scene),old.afterDigest,'Different expected final drawing')
    audit.after={comparison:'pinnedDigest'}
  }
  if(old.afterFocus!==undefined)assert.equal(result.session.focus,old.afterFocus,'Changed final focus')
  checkProfile(result.session,old.afterProfile)
  audit.phase='remember'
  const done=await active.remember(result)
  const next=done.session
  assert.equal(snapshot,digest(state.scene),'Mutated prior scene')
  assert.equal(prior,digest(state.transcript??[]),'Mutated prior transcript')
  assert.deepEqual(next.scene,result.session.scene,'Changed drawing on remember')
  const exchange=next.transcript.at(-1)
  assert(exchange.request.length&&exchange.reply.length,'Missing side of exchange')
  assert.equal(next.transcript.length,(state.transcript?.length??(state.interview?1:0))+1,'Truncated transcript')
  if(state.transcript)assert.deepEqual(next.transcript.slice(0,-1),state.transcript,'Changed earlier exchanges')
  const reply=done.presentation.text
  assert(reply&&(done.replySyntax||done.interviewQuestion),'Missing committed assistant reading')
  audit.changedReply=old.reply!==reply
  audit.reply=reply
  audit.exchange=digest(exchange)
  audit.replyWires=exchange.reply.length
  audit.afterDigest=digest(next.scene)
  audit.focus=next.focus
  audit.phase='verified'
  const item={id,say,syntax,sourceOrder,calls,scene:state.scene,focus:state.focus??'',expectedStart,context,
    targets,receipts:result.receipts,reply,replySyntax:done.replySyntax,afterDigest:audit.afterDigest,
    afterFocus:next.focus,exchange:audit.exchange}
  return {item,next}
}

async function replay(job){
  const {previous,id,parent,writer,split}=job
  const out={id,parent,writer,previous,accepted:false,steps:[]}
  assert(split==='train'&&id&&parent&&writer&&Array.isArray(job.history))
  assert.equal(digest(job.calls),previous.labels,'Altered training program')
  active.host.composeKnowledge=!!job.composeKnowledge
  const first=job.openingAxis
  if(first)assert(policyConfig.bank.some(b=>b.id===first))
  order.splice(0,order.length,...policyConfig.bank.filter(b=>b.id===first),...policyConfig.bank.filter(b=>b.id!==first))
  try{
    const orig=job.history[0]??job
    out.rolling=!orig.scene.layout&&!orig.scene.objects.length&&!orig.scene.bars.length
    let state=trainingSession(orig.scene,orig.focus??'')
    if(job.initialQuestion)state=withInitialQuestion(active,state,job.initialQuestion)
    const history=[]
    for(const old of job.history){
      const {item,next}=await step(state,old,out)
      history.push({...item,after:next.scene})
      state=next
    }
    const {item}=await step(state,job,out)
    out.row={...item,history,parent,writer,split}
    for(const key of ['opening','openingAxis','initialQuestion','composeKnowledge'])
      if(job[key]!==undefined)out.row[key]=job[key]
    out.accepted=true
  }catch(e){
    const failed=out.steps.at(-1)
    out.failure={id:failed?.id??id,index:out.steps.length-1,phase:failed?.phase??'setup',error:trace(e.message)}
  }
  return out
}

const results=[]
try{
  for(const line of jobs){
    const record=await replay(JSON.parse(line))
    results.push(JSON.stringify(record))
    bump(record.accepted?'accepted':'preserved')
    bump(record.previous.group+'.'+(record.accepted?'accepted':'preserved'))
    if(record.failure)bump('error.'+record.failure.phase+'.'+record.failure.error)
    const turn=record.steps.at(-1)
    if(record.accepted&&turn.changedSyntax)bump('changedSyntax')
    if(record.accepted&&turn.changedReply)bump('changedReply')
    if(results.length%100===0)console.log(lane,results.length,'of',jobs.length,'accepted',counts.accepted??0)
  }
  const text=results.join('\n')+'\n'
  const bytes=gzipSync(text)
  const meta={lane,reader:readerId,policyInference:false,forced:true,flags,input:sha(compressed),tools,
    index:checksum(index),rows:jobs.length,raw:sha(text),compressed:sha(bytes),counts}
  writeFileSync(dest+'.jsonl.gz',bytes,{flag:'wx'})
  writeFileSync(dest+'.json',JSON.stringify(meta,null,2)+'\n',{flag:'wx'})
  console.log(lane,counts)
}finally{await runtime.lib.close();await close()}
