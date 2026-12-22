// Offline labelled replay. The original labels are replayed, never predicted.
// No author, policy weights, or held-out examples are loaded.
import assert from 'node:assert/strict'
import {createReadStream,createWriteStream,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {pipeline} from 'node:stream/promises'
import {once} from 'node:events'
import {createGunzip,createGzip} from 'node:zlib'
import {isDeepStrictEqual} from 'node:util'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {withInitialQuestion,initialLength} from '../connections86/context.mjs'
import {policy} from '../arms.mjs'
import {aligned,readReply,readerId,close} from '../contrasts74/reader.mjs'
import {rekey,mapped,image,translate,construct,placement,ordinal,sha,digest} from './position.mjs'

const [input,output,which]=process.argv.slice(2)
const index=Number(which)
assert(input&&output&&Number.isSafeInteger(index)&&index>=0)
const header=readFileSync(join(input,'manifest.json'))
const manifest=JSON.parse(header),lane=manifest.lanes[index]
assert.equal(manifest.stage,'position98')
assert.equal(manifest.split,'train')
assert.deepEqual(manifest.reader,readerId)
const shard=join(input,lane.file)
assert.equal(sha(readFileSync(shard)),lane.sha256)
const code=Object.fromEntries(['replay.mjs','position.mjs','../contrasts74/reader.mjs',
  '../connections86/context.mjs','../../../wireVMTools/common/inference.mjs',
  '../../../wireVMTools/diagram/scene.mjs','../../../wireVMTools/diagram/draw.mjs',
  '../../../wireVMTools/diagram/lookup.mjs','../../../models/common/exchanges.mjs',
  '../../../models/common/encoder.mjs','../fit31/encode.mjs']
  .map(name=>[name,sha(readFileSync(new URL(name,import.meta.url)))]))
const base=join(output,'lane-'+index)
mkdirSync(output,{recursive:true})
const dest=base+'.jsonl.gz'
const stream=createGzip({level:3})
const completed=pipeline(stream,createWriteStream(dest,{flags:'wx'}))
const tally={groups:0,rows:0,reproduced:0,admitted:0,placements:{},failures:{}}
const count=(t,k,n=1)=>{t[k]=(t[k]??0)+n}
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true})
const bank=[...policyConfig.bank]
const active=exchangeProjection(await policy(runtime,'frozen',bank),'input4',readReply)
const cfg=active.lib.config
const profile=s=>active.interview.snapshot(s.interview??active.interview.initial)
const changed=ops=>ops.filter(t=>['tool.draw-node','tool.draw-arrow','tool.draw-set','tool.draw-scale','tool.draw-rename'].includes(t))
const cleanReceipt=r=>({position:r.position,type:r.type,status:r.status,
  ...(r.basis?{basis:r.basis}:{}),...(r.description?{description:r.description}:{}),
  ...(r.matches?{matches:r.matches}:{})})
const projectReceipt=(r,change)=>r.matches?{...r,matches:r.matches.map(id=>mapped(change,id))}:r
const reportError=e=>({reason:e.message.split('\n')[0].slice(0,200),detail:e.message.slice(0,800),
  line:e.stack?.split('\n').find(t=>t.includes('/position98/'))?.split('/position98/').at(-1)})
const observed=(typed,kind)=>typed.observations.filter(w=>w.type===kind)
const objectKeys=['target','from','to']
const digestFields=r=>Object.fromEntries(['say','syntax','sourceOrder','reply','replySyntax'].map(k=>[k,digest(r[k])]))

function links(calls,lookups,before){
  // A target may reference an earlier immutable handle even after another
  // successful lookup. Record the matching lookup positions, never infer one.
  let index=0
  const used=[],seen=[]
  for(const [i,c] of calls.entries()){
    if(c.type==='tool.draw-find')seen.push({position:i,object:lookups[index++].objects[0]})
    for(const role of objectKeys){
      const id=c.args[role]
      if(!id)continue
      const prior=seen.filter(w=>w.object===id).map(w=>w.position)
      used.push({call:i,role,id,stored:before.scene.objects.findIndex(o=>o.id===id),
        ordinal:ordinal(before.scene,id),layout:before.scene.layout.order.indexOf(id),
        focused:id===before.focus,prior,last:seen.at(-1)?.object===id})
    }
  }
  return used
}

function verifyHints(turn,calls,observations,change){
  const hints=turn?.intents.flatMap(g=>g.hints)??[]
  assert.equal(hints.length,observations.length,'lookup count')
  for(const [i,h] of hints.entries()){
    assert.equal(observations[i].status,h.status,'lookup status')
    assert.deepEqual(observations[i].objects,h.objects.map(id=>mapped(change,id)),'lookup identity')
  }
  if(!turn)return
  for(const [i,c] of turn.calls.entries()){
    assert.equal(c.type,calls[i].type,'typed operator')
    for(const role of objectKeys){
      if(c.args[role])assert.equal(calls[i].args[role],mapped(change,c.args[role]),'typed role owner')
    }
  }
}

async function run(before,turn,step,source,change,reference,note){
  const {syntax,sourceOrder}=await aligned(step.say)
  if(syntax!==step.syntax||!isDeepStrictEqual(sourceOrder,step.sourceOrder)){
    note.readingDrift={say:step.say,old:{syntax:step.syntax,sourceOrder:step.sourceOrder},current:{syntax,sourceOrder}}
    throw Error('reader drift')
  }
  assert.deepEqual(before.scene,image(step.scene,change),'scene before step')
  assert.equal(before.focus,mapped(change,step.focus),'focus before step')
  const tx=request(active,before,sentences(syntax,sourceOrder))
  verifyWorld(before,tx,initialLength(active,before))
  const expectedStart=digest([tx.enc.features,tx.enc.handles])
  if(!change)assert.equal(expectedStart,step.expectedStart,'source encoding changed')
  const calls=translate(step.calls,change)
  const labels=[]
  let next=0
  // Same teacher-forced transaction used to accept connections86 and pairs96.
  const typed=await tx.predict({begin:()=>enc=>{
    const c=calls[next++]??null
    labels.push(wireTarget(cfg,enc,c))
    return c
  }})
  if(typed.error||typed.partial||typed.interrupted)throw Error(typed.error||typed.interrupted||'partial receipt')
  assert.deepEqual(typed.calls,calls,'committed calls')
  assert.equal(typed.decisions,calls.length+1,'stop')
  assert(!typed.session.pending,'unexpected question')
  assert.equal(typed.receipts.length,calls.length,'missing editor receipt')
  assert(typed.receipts.every(r=>!r.issue&&!r.resolution),'unexpected editor recovery')
  if(source){
    assert.deepEqual(tx.enc.context,source.trace.context,'history or world size')
    assert.deepEqual(source.order,sourceOrder,'assigned token order')
    assert(source.mask.every(m=>m===1),'masked source')
    if(!change){
      assert.deepEqual(labels,source.gold,'training labels changed')
      assert.equal(digest(before.scene),source.trace.before,'source before bytes')
      assert.equal(digest(calls),source.trace.labels,'source calls')
    }
  }
  const lookups=observed(typed,'draw.outcome').map(w=>({status:get(w,'status'),objects:all(w,'object'),
    basis:all(w,'basis'),guessed:get(w,'guessed')||null,skipped:all(w,'skipped').length}))
  verifyHints(turn,calls,lookups,change)
  const receipts=typed.receipts.map(cleanReceipt)
  const done=await active.remember(typed)
  const after=done.session
  const question=done.interviewQuestion&&policyConfig.questions.readings.find(v=>v.prompt===done.interviewQuestion)
  if(done.interviewQuestion)assert(question,'missing fixed question')
  const reply=done.presentation.text
  const replySyntax=[done.replySyntax,question?.syntax].filter(Boolean).join(' || ')
  if(reply!==step.reply||replySyntax!==step.replySyntax){
    note.responseDrift={old:{reply:step.reply,replySyntax:step.replySyntax},current:{reply,replySyntax}}
    throw Error('changed reply')
  }
  const exchange=digest(after.transcript.at(-1))
  if(step.exchange)assert.equal(exchange,step.exchange,'exchange wires')
  if(turn){
    assert.deepEqual(profile(before),profile(after),'profile changed during drawing')
    assert.equal(after.focus,mapped(change,turn.focus),'final focus')
  }else{
    assert.equal(calls.length,1,'opening calls')
    assert.equal(calls[0].type,'tool.profile-ask','opening type')
    assert.equal(after.focus,before.focus,'opening focus')
    assert.deepEqual(after.scene,before.scene,'opening effect')
  }
  const ops=calls.map(c=>c.type)
  const edits=changed(ops).length
  assert.equal(edits,source?.edits??0,'edit count')
  assert.equal(after.scene.revision-before.scene.revision,edits,'revision count')
  if(!edits)assert.deepEqual(after.scene,before.scene,'non-edit changed diagram')
  const outcome=digest(after.scene)
  if(!change){
    assert.equal(outcome,step.afterDigest,'source receipt bytes')
    if(turn)assert.equal(outcome,turn.effect,'authored target')
  }else{
    assert.deepEqual(after.scene,image(reference.after,change),'mapped board differs')
    assert.equal(after.focus,mapped(change,reference.focusAfter),'mapped focus differs')
    assert.equal(exchange,reference.exchange,'different committed transcript')
    assert.equal(digest(profile(after)),reference.profileAfter,'pending profile prompt')
    assert.deepEqual(receipts,reference.receipts.map(v=>projectReceipt(v,change)),'editor receipts')
    assert.deepEqual(lookups,reference.lookups.map(q=>({...q,objects:q.objects.map(id=>mapped(change,id))})),
      'lookup evidence differs')
    assert.deepEqual(labels.map(a=>a.slice(0,2)),reference.labels.map(a=>a.slice(0,2)),'steps or operators')
  }
  const previous=profile(before).questions.filter(q=>!q.status)
  const proof={source:source?.source??null,ops,edits,prior:previous.map(q=>({axis:q.axis,id:q.id,prompt:digest(q.prompt)})),
    before:digest(before.scene),outcome,focusBefore:before.focus,focusAfter:after.focus,
    expectedStart,labels,context:tx.enc.context,receipts,lookups,links:links(calls,lookups,before),
    exchange,content:digestFields(step),profileAfter:digest(profile(after)),after:after.scene}
  const row={say:step.say,syntax,sourceOrder,scene:before.scene,focus:before.focus,expectedStart,calls,
    reply,replySyntax,afterDigest:outcome,exchange}
  return {row,proof,after}
}

async function play(item,change,seed,original,note){
  const {plan,rows}=item
  const master=rows[0].row
  const axis=master.openingAxis
  bank.splice(0,bank.length,...policyConfig.bank.filter(b=>b.id===axis),...policyConfig.bank.filter(b=>b.id!==axis))
  let state=trainingSession(seed,mapped(change,plan.focus))
  if(master.initialQuestion){
    assert.equal(master.opening,'assistant')
    assert.equal(master.initialQuestion.axis,axis)
    state=withInitialQuestion(active,state,master.initialQuestion)
  }
  const history=[],proof=[],results=[]
  let position=0
  const advance=async(step,turn,source)=>{
    note.source=source?.source??plan.id
    note.turn=position
    const result=await run(state,turn,step,source,change,original?.proof[position],note)
    state=result.after
    proof.push(result.proof)
    position++
    return result.row
  }
  assert.equal(master.history.length,Number(master.opening==='visitor'),'initial context')
  for(const step of master.history){
    const row=await advance(step,null,null)
    history.push({...row,after:state.scene})
  }
  if(master.opening==='visitor'||master.opening==='assistant'){
    const pending=profile(state).questions.filter(q=>!q.status)
    assert.equal(pending.length,1,'pending question')
    assert.equal(pending[0].axis,axis,'pending axis')
  }
  for(const [i,pair] of rows.entries()){
    const {source,row}=pair
    assert.equal(row.history.length,history.length,'ordered transcript')
    assert.equal(row.openingAxis,axis,'opening axis')
    assert.deepEqual(row.initialQuestion,master.initialQuestion,'initial prompt')
    for(const [j,t] of row.history.entries()){
      const prior=history[j]
      for(const k of ['say','syntax','sourceOrder','reply','replySyntax'])assert.deepEqual(t[k],prior[k],'prior exchange')
      assert.deepEqual(translate(t.calls,change),prior.calls,'prior typed calls')
      assert.equal(mapped(change,t.focus),prior.focus,'prior focus')
      assert.deepEqual(image(t.after,change),prior.after,'prior result')
    }
    const step=await advance(row,plan.trail[i],source)
    const current={...row,...step,history:[...history]}
    if(change){
      current.id='position98-'+source.source
      current.position98={source:source.source,pack:source.pack,index:source.index,
        weight:source.weight/2,mask:source.mask,group:plan.pair??plan.id}
    }
    results.push(current)
    history.push({...step,after:state.scene})
  }
  return {proof,results}
}

const compactProof=events=>events.map(({after,...proof})=>proof)
const ref=({source})=>{
  const {order,gold,trace,...identity}=source
  return {...identity,orderHash:digest(order),goldHash:digest(gold),traceHash:digest(trace)}
}

async function handle(work){
  assert.equal(work.split,'train')
  const {project,family,group,cases}=work
  const casesSeen=cases.map(item=>item.plan.id)
  const record={project,family,group,split:'train',cases:casesSeen,source:cases.flatMap(c=>c.rows.map(ref)),
    accepted:false,reproduced:false,attempts:[],originals:[]}
  const originals=[],seed=cases[0].plan.scene
  const note={}
  try{
    for(const item of cases){
      assert.deepEqual(item.plan.scene,seed,'different boards in pair')
      assert.equal(item.plan.focus,cases[0].plan.focus,'different focus in pair')
      assert.equal(item.plan.family,family)
      assert(item.rows.every(r=>r.row.split==='train'&&r.row.parent===family))
      const result=await play(item,null,seed,null,note)
      originals.push(result)
      record.originals.push(compactProof(result.proof))
    }
    record.reproduced=true
  }catch(e){
    record.failure={...note,...reportError(e),stage:'original'}
    return record
  }
  record.placement=placement(work,originals)
  for(const move of (record.placement==='verified-nonspatial'?[true,false]:[false])){
    const attempt={move}
    const current={}
    record.attempts.push(attempt)
    try{
      const change=rekey(seed,[project,group],move)
      const board=construct(runtime.host,seed,change)
      const variants=[]
      for(const [i,item] of cases.entries()){
        variants.push(await play(item,change,board,originals[i],current))
      }
      record.change=change
      record.variants=variants.map(v=>compactProof(v.proof))
      record.rows=variants.flatMap(v=>v.results)
      assert.equal(record.rows.length,record.source.length)
      record.accepted=true
      return record
    }catch(e){
      attempt.failure={...current,...reportError(e),stage:move?'physical':'rekey'}
    }
  }
  record.failure=record.attempts.at(-1).failure
  return record
}

try{
  const lines=createInterface({input:createReadStream(shard).pipe(createGunzip()),crlfDelay:Infinity})
  for await(const line of lines){
    const entry=await handle(JSON.parse(line))
    tally.groups++
    const n=entry.source.length
    tally.rows+=n
    if(entry.reproduced)tally.reproduced+=n
    if(entry.accepted){
      tally.admitted+=n
      count(tally.placements,entry.change.move?'creation-and-placement':'creation-only',n)
    }else{
      const key=entry.failure.stage+'/'+entry.failure.reason
      if(!tally.failures[key])console.log(JSON.stringify({group:entry.group,stage:key,source:entry.failure.source,
        line:entry.failure.line,detail:entry.failure.detail}))
      count(tally.failures,key,n)
    }
    if(!stream.write(JSON.stringify(entry)+'\n'))await once(stream,'drain')
    if(tally.groups%250===0)console.log(index,tally.groups,tally.reproduced,tally.admitted)
  }
  assert.equal(tally.rows,lane.rows)
  assert.equal(tally.groups,lane.groups)
}finally{
  stream.end()
  await completed
  await runtime.lib.close()
  await close()
}
const report={index,prepared:sha(header),input:lane.sha256,archive:sha(readFileSync(dest)),tally,code,
  reader:readerId,weightsLoaded:false,selection:'archived labels only'}
writeFileSync(base+'.json',JSON.stringify(report)+'\n',{flag:'wx'})
console.log(JSON.stringify(tally))
