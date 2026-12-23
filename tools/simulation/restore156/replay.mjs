// Supervised training inventory. No new program is generated. Each recorded
// action, argument and STOP must be present in the authenticated numerical tape.
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
import {isDeepStrictEqual as eq} from 'node:util'
import {preceding,labelled} from './earlier.mjs'
import {fingerprint} from '../rounds131/transaction.mjs'
import {trainingSession} from '../live55/world.mjs'
import {coordinates} from '../position133/runtime.mjs'
import {environment,sha,digest,request,wireTarget,perception,get,handle,restore,start,dump,
        receipt,syntax,recover,hasher,parseProgram} from './runtime.mjs'

const key=([,a,b])=>a+':'+b
const reason=(condition,why)=>{if(!condition)throw Error(why)}
const position=({enc})=>enc.features.length-1
const controlFlags={
  nominal:{sourceOrder:false,nominalSpans:false,valueProjection:'nominal-v1'},
  linked:{sourceOrder:false,nominalSpans:false},
  subgroups:{sourceOrder:false,nominalSpans:true},
  ordered:{sourceOrder:true,nominalSpans:true}
}
const resetScene=k=>k.startsWith('openings86/paired/')||k.startsWith('trunk59/b/changed-')||k.startsWith('live50/')

function offers(rows,bins){
  const pair=hasher(bins)
  const values=[]
  for(const [at,w]of rows.entries())if(w.type==='vm.value'){
    const text=get(w,'text')
    assert.equal(w.id,'literal.'+handle(text))
    values.push([at,...pair('value',text).slice(1),w.id])
  }
  return values
}

function projection(env,q,reading,out){
  const {visitor:[offset,n],keys}=q
  const {config}=env
  const current=offers(perception(env.current.host,reading.parts,n),config.bins)
  const byKey=new Map()
  for(const item of current){
    const k=key(item)
    reason(!byKey.has(k),'colliding input values')
    byKey.set(k,item)
  }
  let mapped=0
  for(const [id,ranges]of reading.data.spans){
    const k=keys[mapped]
    assert.equal(k[0],id)
    const v=byKey.get(key(k))
    if(!v)break
    for(const [a,b]of ranges){
      const value=reading.order.slice(a,b).map(p=>p.value).join(' ')
      reason(v[3]==='literal.'+handle(value),'different literal identity')
    }
    mapped++
  }
  const modes=[]
  for(const [name,flags]of Object.entries(controlFlags)){
    const host=env.variant(flags).host
    const values=offers(perception(host,reading.parts,n),config.bins)
    if(eq(values.map(([i,a,b])=>[offset+config.public.length+i,a,b]),keys))modes.push(name)
  }
  out.projection={old:keys.length,current:current.length,mapped,modes,
    order:digest(reading.order),relative:digest(current)}
  reason(mapped===keys.length,'historical value unavailable in current projection')
  reason(modes.length,'unknown historical projection')
}

function consequence(session,host){
  return digest({document:dump(host,session),scene:session.scene,focus:session.focus,pending:session.pending,
    past:session.back,future:session.forward,interview:session.interview?.toSOP()??null,
    transcript:session.transcript,profile:session.interviewView})
}

async function prior(env,q,active,out){
  const {turn:t,entry:e}=q
  if(q.exchange){
    const state=await preceding(env,q.exchange,active,out,e.source)
    reason(state.index===q.visitor[1],'ancestor incoming index')
    return state
  }
  const {history,setup,context}=t
  const first=history[0]??t
  const live=resetScene(e.key)
  let state
  if(e.form==='scene'){
    state=live?trainingSession(first.scene,first.focus):{...start(first.scene),focus:first.focus??''}
  }else if(e.form==='episode'){
    const initial=setup.initial
    reason(initial?.scene,'missing conversation origin')
    state=live?trainingSession(initial.scene,initial.focus):
      {...start(initial.scene),focus:initial.focus??'',pending:initial.pending??null}
  }else if(e.form==='world'){
    reason(context.history===0,'external exchange prefix')
    state=restore(active.host,t.initial_world)
  }else throw Error('external exchange prefix')
  if(t.markers.liveOpening)state={...state,...trainingSession(),current:undefined}
  const exchanges=[]
  for(const h of history){
    if(h.scene)reason(eq(live?trainingSession(h.scene,h.focus).scene:h.scene,state.scene)&&state.focus===(h.focus??''),'past initial board')
    reason(h.calls?.length&&h.syntax,'unavailable preceding transaction')
    const tx=request(active,state,syntax(h.syntax,h.sourceOrder))
    for(const c of h.calls)await tx.step(c)
    const record={...tx.finish(),calls:h.calls,observations:tx.observations}
    const answer=await env.history(record,h)
    state=answer.session
    const after=h.after?.scene??h.after
    if(after&&typeof after==='object')reason(eq(state.scene,live?trainingSession(after).scene:after),'past final board')
    if(h.after?.scene)reason(state.focus===h.after.focus&&eq(state.pending,h.after.pending),'past final selection')
    const exchange=state.transcript.at(-1)
    if(h.exchange)reason((typeof h.exchange==='string'?digest(exchange)===h.exchange:eq(exchange,h.exchange)),'past exchange identity')
    exchanges.push(digest(exchange))
  }
  if(t.scene&&!live)reason(eq(state.scene,t.scene)&&state.focus===(t.focus??''),'incoming scene')
  reason(state.index===q.visitor[1],'incoming turn index')
  out.history=exchanges
  return state
}

function oldMode(q,modes){
  if(q.turn.markers.replaced)return 'ordered'
  if(q.turn.markers.liveOpening||q.turn.markers.corrected)return modes.includes('subgroups')?'subgroups':'nominal'
  // Several modes can yield the same exact physical table. Use the archival
  // setup where known and still prove the complete linked hash below.
  const k=q.entry.key
  const prior=k.includes('bound54-')||k.includes('relabel54')?'nominal':
    resetScene(k)?'subgroups':'linked'
  return modes.includes(prior)?prior:modes[0]
}

function boundCalls(t){
  if(t.program)return t.program
  if(typeof t.calls==='string')return structuredClone(parseProgram(t.calls))
  if(t.steps)return t.steps.map(s=>s.call)
  return []
}

function control(env,q,frame,out){
  const {config}=env
  const y=q.targets
  const program=q.exchange&&!q.turn.program?
    {mode:q.exchange.turn.mode,labels:q.entry.labels,length:y.length-1}:
    boundCalls(q.turn)
  reason(program.length+1===y.length,'original call count')
  if(Array.isArray(program))reason(q.entry.labels===digest(program),'original label hash')
  reason(eq(q.turn.context,frame.enc.context),'recorded context')
  reason(q.visitor[0]+config.public.length===frame.enc.handles.indexOf('user'),'request address')
  out.prefix=fingerprint(config,frame.enc).sha256
  reason(q.prefix===out.prefix,'original input graph')
  return program
}

async function force(env,active,frame,program,expected){
  const {config}=env
  const targets=[],decoded=[]
  const result=await frame.predict({begin:()=>enc=>{
    const j=targets.length
    reason(j<=program.length,'additional decision')
    const call=j===program.length?null:Array.isArray(program)?program[j]:
      labelled(config,enc,expected[j],program.mode)
    if(call)decoded.push(call)
    const y=wireTarget(config,enc,call)
    if(expected)reason(eq(y,expected[j]),'different numerical target')
    targets.push(y)
    return structuredClone(call)
  }})
  if(result.error||result.partial||result.interrupted){
    const issue=Error('executor refused the transaction')
    issue.refusal={error:result.error?sha(result.error):null,decisions:result.decisions,
      receipts:(result.receipts??[]).map(r=>[r.type,r.status,r.issue?sha(r.issue):null])}
    if(result.error==='Missing independent call contract')throw Error(result.error)
    throw issue
  }
  reason(targets.length===program.length+1&&result.decisions===targets.length,'decision count')
  reason(targets.at(-1)[1]===0&&targets.at(-1)[0]===position(frame),'final STOP')
  reason(eq(result.calls,decoded),'executed calls changed')
  if(!Array.isArray(program))reason(digest(decoded)===program.labels,'decoded label hash')
  if(active.host.partialResults){
    reason(result.receipts?.length===program.length,'receipt count')
    reason(result.receipts.every((r,i)=>!r.issue&&r.position===i+1&&r.type===program[i].type),'unsuccessful receipt')
  }
  return {targets,result,receipt:{
    final:fingerprint(config,frame.enc).sha256,steps:targets.length,positions:frame.enc.features.length,
    target:digest(targets),effects:digest(frame.observations),
    state:consequence(result.session,active.host),scene:digest(result.session.scene),
    focus:digest(result.session.focus),pending:digest(result.session.pending),
    answer:digest([active.host.partialResults?result.teacherResponse:result.response,result.interviewQuestion]),
    presentation:digest([result.response,result.interviewQuestion]),
    receipts:result.receipts?digest(result.receipts):null}}
}

function transfers(q,frame,record,oldNow){
  const map=new Map()
  const count=frame.enc.handles.length-frame.enc.features.length
  for(const [id,locs]of oldNow.data.spans){
    const current=frame.enc.handles.indexOf('literal.'+handle(
      oldNow.order.slice(...locs[0]).map(p=>p.value).join(' ')))
    reason(current>=count&&current<frame.enc.handles.length-1,'new literal handle')
    map.set(id,current)
  }
  const position=coordinates(oldNow.parts,frame.enc,count)
  const bound=new Map(position.spans)
  for(const [id,ranges]of oldNow.data.spans)
    reason(eq(bound.get(map.get(id)),ranges),'new interval change')
  record.coordinate=digest(position)
  record.addresses=map.size
  record.current=position.spans.length
  record.mapping=digest([...map])
  record.moved=[...map].filter(([a,b])=>a!==b).length
  return map
}

function wireProof(oldFrame,frame,targets,current,ids){
  const links=[],counts={literal:0,changed:0,other:0}
  assert.equal(targets.length,current.length)
  for(const [n,prev]of targets.entries()){
    const now=current[n]
    assert.equal(prev[1],now[1])
    for(let j=2;j<prev.length;j++){
      const a=prev[j],b=now[j]
      if(a<0){assert.equal(a,b);continue}
      const id=oldFrame.enc.handles[a]
      reason(id&&id===frame.enc.handles[b],'argument identity changed')
      assert.equal(oldFrame.enc.types[a],frame.enc.types[b])
      if(ids.has(a)){assert.equal(ids.get(a),b);counts.literal++}
      else counts.other++
      if(a!==b)counts.changed++
      links.push([n,j-2,a,b,sha(id)])
    }
  }
  return {...counts,roles:digest(links)}
}

export async function run(env,q){
  const {entry:e,turn:t}=q
  const out={i:e.i,status:e.status,category:e.category,source:e.line,labels:e.labels,
    gold:e.gold,original:q.prefix,full:q.final,stage:'source'}
  try{
    const rd=recover(e,t,q.keys,env.config.bins)
    out.stage='projection'
    projection(env,q,rd,out)
    out.stage='state'
    out.mode=oldMode(q,out.projection.modes)
    const old=env.variant(controlFlags[out.mode])
    env.choose(t.setup.openingAxis??t.setup.axisFirst,t.setup.bankOrder)
    const state=await prior(env,q,old,out)
    const before=consequence(state,old.host)
    out.before=before
    out.stage='original prefix'
    const frame=request(old,state,syntax(rd.sop,out.mode==='ordered'?rd.order:null))
    const program=control(env,q,frame,out)
    out.stage='original transaction'
    const origin=await force(env,old,frame,program,q.targets)
    out.baseline=origin.receipt
    reason(q.final===origin.receipt.final,'original execution graph')
    reason(consequence(state,old.host)===before,'mutated old input')
    if(e.form==='scene'&&!resetScene(e.key)){
      if(e.before)reason(e.before===digest(state.scene),'recorded initial scene')
      if(e.after)reason(e.after===origin.receipt.scene,'recorded final scene')
      reason(eq(origin.result.session.scene,t.after),'recorded source effect')
      if(t.afterFocus!==undefined)reason(t.afterFocus===origin.result.session.focus,'recorded source focus')
      if(t.afterPending!==undefined)reason(eq(t.afterPending,origin.result.session.pending),'recorded source pending')
    }
    out.stage='current prefix'
    const live=request(env.current,state,rd.parts)
    reason(eq(frame.enc.context,live.enc.context),'live context change')
    out.current={prefix:fingerprint(env.config,live.enc).sha256}
    const ids=transfers(q,live,out.current,rd)
    out.stage='current transaction'
    const candidate=await force(env,env.current,live,origin.result.calls)
    Object.assign(out.current,candidate.receipt)
    out.renderChanged=origin.receipt.presentation!==candidate.receipt.presentation
    out.stage='argument proof'
    out.mapping=wireProof(frame,live,origin.targets,candidate.targets,ids)
    out.stage='effect proof'
    reason(consequence(state,old.host)===before,'mutated current input')
    for(const field of ['scene','focus','pending','state','effects','answer'])
      reason(origin.receipt[field]===candidate.receipt[field],'changed '+field)
    reason(!e.masks.length,'masked training step')
    out.stage='verified'
    out.remapped=candidate.targets
  }catch(error){
    if(error.refusal)out.refusal=error.refusal
    out.issue=String(error.message).split('\n')[0].slice(0,125)
    out.where=error.stack?.split('\n').find(s=>s.includes('/restore156/'))?.split('/restore156/').at(-1)
  }
  return out
}

if(import.meta.main){
  const env=await environment()
  try{
    const c=env.config
    console.log(JSON.stringify({receipt,constants:c.public.length,slots:c.slots,ops:c.ops,positions:c.positions,bins:c.bins}))
    for await(const line of createInterface({input:process.stdin})){
      const input=JSON.parse(line)
      const items=[]
      for(const row of input)items.push(await run(env,row))
      console.log(JSON.stringify(items))
    }
  }finally{await env.close()}
}
