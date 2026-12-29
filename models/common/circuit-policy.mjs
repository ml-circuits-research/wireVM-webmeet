// Each partition requests a complete prediction from the selected policy.
// Only its committed state can reach a later partition. The UI adopts the
// aggregate once, after its normal gesture and reset approval checks.
import {syntaxCircuits} from './circuits.mjs'
import {chunkProjector} from '../../wireVMTools/common/chunker-input.mjs'
import {get} from '../../wireVMTools/common/wires.mjs'
import {untouchedNodes} from '../../wireVMTools/diagram/untouched.mjs'
import {activeModules,dialogStart,dialogStartPart,dialogReply} from '../../wireVMTools/common/dialog.mjs'
import {changeState,recordExchange} from '../../wireVMTools/common/state.mjs'
import {buildWorkingMemory} from '../../wireVMTools/common/working-memory/index.mjs'

const lines=items=>items.filter(Boolean).join('\n')
const lookup=(mapping,value)=>mapping.get(value)??value
// Where nothing was done, the visitor reads a sentence and not the decoder's own words ("Missing argument for
// question" reached a reply of a replay story on 25 December, "Unfinished program" one of 26 December).
const lost='I could not work out what to do with that.'
// A message of one part: the same sentence, with the decoder's words kept as the cause.
const plain=r=>r.error&&r.silent&&!r.response?{...r,error:lost,cause:r.error}:r

// Reindex only the display trace. The executor, transcript and per-circuit
// log all retain the real local IDs and arguments, including failed calls.
function display(steps){
  const calls=[],receipts=[],observations=[]
  let produced=0
  for(const [i,r] of steps.entries()){
    const circuit=i+1,offset=calls.length
    const ids=new Map()
    const add=key=>ids.set(key,'t'+(offset+Number(key.slice(1))))
    for(let j=0;j<r.calls.length;j++)add('t'+(j+1))
    for(const w of r.observations){
      if(/^d[0-9]+$/.test(w.id))ids.set(w.id,'d'+(++produced))
      else if(w.type==='knowledge.answer'||w.type==='knowledge.batch'||w.type==='knowledge.fact'){
        const parts=w.id.split('.')
        parts[1]=lookup(ids,parts[1])
        ids.set(w.id,parts.join('.'))
      }else if(w.type==='host.rejection'&&!ids.has(w.id))ids.set(w.id,'incomplete.'+circuit+'.'+w.id)
    }
    const id=v=>lookup(ids,v)
    for(const c of r.calls){
      calls.push({...c,circuit,args:Object.fromEntries(Object.entries(c.args).map(([k,v])=>[k,id(v)]))})
    }
    for(const t of r.receipts??[])receipts.push({...t,circuit,local:t.position,
      position:t.position+offset,rows:t.rows.map(id)})
    for(const w of r.observations)observations.push({...w,id:id(w.id),slots:w.slots.map(
      ([k,t,v])=>[k,t,t==='ref'?id(v):v])})
  }
  return {calls,receipts,observations}
}

export function assembleCircuits(before,steps,links){
  if(!steps.length)throw Error('Missing circuit predictions')
  const committed=steps.filter(r=>!r.error&&!r.cancelled)
  const last=committed.at(-1)
  const ok=!!last
  let session=last?.session??before
  const trace=display(steps)
  const controls=trace.calls.some(c=>c.type==='tool.draw-undo'||c.type==='tool.draw-redo')
  const changed=committed.some(r=>r.changed)
  if(changed&&!controls)session={...session,back:[...before.back,[before.scene,before.focus]],forward:[]}
  // The question of the interview is said once, after everything else: a message asks one.
  const asked=committed.findLast(r=>r.interviewQuestion)?.interviewQuestion
  // A refusal in a tool's own words is said once in a reply, in whichever parts of the message it fell.
  const refusals=new Set(steps.flatMap(r=>(r.receipts??[]).filter(t=>t.resolution?.decision==='refuse').map(t=>t.issue)))
  // Opus Q2: clear lastEdit after undo, refusal, or any turn that drew nothing.
  if((!changed||refusals.size>0||!ok)&&'lastEdit' in session){session={...session};delete session.lastEdit}
  const heard=new Set()
  const once=part=>String(part??'').split('\n').filter(line=>!refusals.has(line)||!heard.has(line)&&heard.add(line)).join('\n')
  // A part where the decoder could not complete a decision says nothing beside parts that did something.
  const mute=r=>r.silent&&committed.length>0
  const text=lines([...steps.map(r=>once(r.error?mute(r)?'':r.response||(r.silent?lost:r.error):asked&&r.interviewQuestion?r.presentation.body:r.presentation.text)),asked])
  const sources=steps.flatMap((r,i)=>(r.presentation?.sources??[]).map(s=>'Part '+(i+1)+' · '+s))
  const citations=committed.flatMap(r=>r.presentation.citations??[])
  const knowledge=committed.some(r=>r.presentation.knowledge)
  const spoken=committed.findLast(r=>r.reply)
  const presentation={text,sources,citations,knowledge,speech:spoken?.presentation.speech}
  const consent=committed.filter(r=>r.consent)
  const targets=consent.flatMap(r=>r.consent.targets??[])
  // There may be several exchanges in the transcript. Never append an
  // artificial exchange or an inferred visitor reply after composition.
  const circuits=steps.map(({calls,decisions,observations,receipts,response,error,partial,interrupted,
      replySyntax,interviewQuestion,session,presentation,origin,closedBy,workingMemory,inferred,partReading},i)=>({
    index:i+1,calls,decisions,observations,receipts,response,error,partial,interrupted,
    replySyntax,interviewQuestion,turn:session.index/2,presentation,
    ...(origin?{origin}:{}),...(closedBy?{closedBy}:{}),
    ...(workingMemory!==undefined?{workingMemory}:{}),
    ...(inferred!==undefined?{inferred}:{}),
    ...(partReading!==undefined?{partReading}:{})}))
  return {...trace,session,circuits,links,changed,presentation,reply:spoken?.reply,
    ...(ok?{}:{error:text||'All circuits failed'}),
    ...(consent.length?{consent:{type:consent.every(r=>r.consent.type==='bulk-delete')?'bulk-delete':'unknown',targets}}:{}),
    decisions:steps.reduce((n,r)=>n+r.decisions,0),
    partial:steps.some(r=>r.error||r.partial||r.cancelled||r.interrupted),
    interrupted:lines(steps.map(r=>r.interrupted))||undefined,
    interviewQuestion:last?.interviewQuestion,
    response:lines(steps.map(r=>r.response||r.error))}
}

// The reply names the nodes of the drawing that the message named and nothing acted on. Only where the message
// went to the drawing or to no tool at all, no question is left open and the reply does not speak of the node.
function withUntouched(runtime,state,reading,result){
  if(!runtime?.host?.statesUntouched||result.error||!state.scene||!result.session?.scene||result.session.pending)return result
  const calls=result.calls??[]
  if(calls.some(c=>!c.type.startsWith('tool.draw-')&&!c.type.startsWith('tool.dialog-')))return result
  const said=result.presentation?.text??result.response??''
  const left=untouchedNodes(state.scene,result.session.scene,calls,reading,result.receipts).filter(o=>!said.includes(o.label))
  if(!left.length)return result
  const names=left.map(o=>'“'+o.label+'”')
  const note='I left '+(names.length>1?names.slice(0,-1).join(', ')+' and '+names.at(-1):names[0])+' as '+(names.length>1?'they were':'it was')+'.'
  return {...result,untouched:left.map(o=>o.id),response:lines([result.response,note]),
    ...(result.presentation?{presentation:{...result.presentation,text:lines([result.presentation.text,note])}}:{})}
}

// A message whose only effect is an observation in the profile had an empty reply.
export function withNoted(result){
  if(result.error||result.cancelled||(result.presentation?.text??result.response))return result
  if(!result.calls?.some((c,i)=>c.type==='tool.profile-infer'&&!result.receipts?.[i]?.issue))return result
  const text='I noted that for your profile.'
  return {...result,response:text,...(result.presentation?{presentation:{...result.presentation,text}}:{})}
}

// Dialogue module hooks (dialog-start before the policy, dialog-reply after it ends).
// When no module is enabled, results are returned untouched, byte for byte.
async function withDialog(runtime,state,reading,runPolicy){
  if(!activeModules(runtime).length)return runPolicy(state)
  const wm=runtime?.host?.groundedContext===true?await buildWorkingMemory(runtime,state,reading):null
  const rt=wm?{...runtime,workingMemory:wm,grounded:wm}:runtime
  const started=await dialogStart(rt,state,reading)
  if(started.closed){
    const r=started.result
    return {...r,presentation:{text:r.response,sources:[r.origin],citations:[],knowledge:false}}
  }
  const base=await runPolicy(started.session,rt)
  const prior=base?.presentation?.text??base?.response
  const out=await dialogReply(rt,started.session,reading,base,started,prior)
  if(out===base)return base
  return {
    ...out,
    ...(base?.presentation&&out.dialogSpoke?{presentation:{...base.presentation,text:out.response}}:{})
  }
}

function withHistoryReading(runtime,state,reading,result){
  if(runtime?.host?.groundedContext!==true)return result
  if(!result||result.error||result.cancelled||!result.session)return result
  if(!Array.isArray(reading)||!reading.length)return result
  const prev=Array.isArray(state?.talk?.historyReadings)?state.talk.historyReadings:[]
  const nextHistory=[...prev,reading].slice(-12)
  const talk={...(result.session.talk??{}),historyReadings:nextHistory}
  return {...result,session:{...result.session,talk}}
}

// Cognitive architecture §3 (Opus #9 §2a + Astra #9 §3):
// Record every real page exchange (including refusals/errors, excluding cancellations)
// into session.history with a monotonic exchangeSeq and scene diff (renames, additions, deletions).
// Leaves pure legacy module-less runs with groundedContext !== true byte-for-byte untouched.
function diffSceneObjects(beforeScene,afterScene){
  const beforeObjs=Array.isArray(beforeScene?.objects)?beforeScene.objects:[]
  const afterObjs=Array.isArray(afterScene?.objects)?afterScene.objects:[]
  const beforeById=new Map(beforeObjs.filter(o=>o?.id).map(o=>[o.id,o]))
  const afterById=new Map(afterObjs.filter(o=>o?.id).map(o=>[o.id,o]))
  const renames=[]
  const outcomes=[]
  for(const [id,oldObj] of beforeById.entries()){
    const newObj=afterById.get(id)
    if(!newObj){
      outcomes.push({op:'delete',id,kind:oldObj.kind??'node',label:String(oldObj.label??id)})
    }else if(String(oldObj.label??'')!==String(newObj.label??'')){
      renames.push({id,kind:newObj.kind??oldObj.kind??'node',from:String(oldObj.label??''),to:String(newObj.label??'')})
    }
  }
  for(const [id,newObj] of afterById.entries()){
    if(!beforeById.has(id)){
      outcomes.push({op:'add',id,kind:newObj.kind??'node',label:String(newObj.label??id)})
    }
  }
  return {renames,outcomes}
}

function collectOffered(result){
  const offered=[]
  if(Array.isArray(result?.consent?.targets)){
    for(const t of result.consent.targets){
      if(t&&typeof t==='object')offered.push({id:t.id??'',label:String(t.label??t.name??'')})
      else if(t)offered.push({id:String(t),label:String(t)})
    }
  }
  for(const r of (Array.isArray(result?.receipts)?result.receipts:[])){
    if(r?.resolution?.decision==='ask'&&Array.isArray(r?.resolution?.candidates)){
      for(const c of r.resolution.candidates){
        if(c&&typeof c==='object')offered.push({id:c.id??'',label:String(c.label??c.name??'')})
        else if(c)offered.push({id:String(c),label:String(c)})
      }
    }
  }
  return offered
}

function withExchangeHistory(runtime,state,reading,result){
  const active=runtime?.host?.groundedContext===true||activeModules(runtime).length>0
  if(!active||!result||result.cancelled)return result
  const finalSession=result.session??state
  const prevSeq=Number.isInteger(state?.exchangeSeq)
    ?state.exchangeSeq
    :(Array.isArray(state?.history)?state.history.length:0)
  const nextSeq=prevSeq+1
  const {renames,outcomes:diffOutcomes}=diffSceneObjects(state?.scene,finalSession?.scene)
  const receiptOutcomes=(Array.isArray(result.receipts)?result.receipts:[]).map(r=>({
    type:r?.type??'',
    status:r?.status??(r?.issue?'refused':'done'),
    issue:r?.issue??'',
    decision:r?.resolution?.decision??''
  }))
  const outcomes=[...diffOutcomes,...receiptOutcomes]
  const reply=String(result.presentation?.text??result.response??'')
  const calls=Array.isArray(result.calls)?result.calls:[]
  const obs=Array.isArray(result.observations)?result.observations:[]
  const recs=Array.isArray(result.receipts)?result.receipts:[]
  const askedDiagram=Boolean(!state?.pending&&finalSession?.pending)||
    obs.some(w=>w?.type==='draw.result'&&get(w,'status')==='question')||
    recs.some(r=>String(r?.type??'').startsWith('tool.draw-')&&(r?.status==='question'||r?.resolution?.decision==='ask'))
  const askedMemory=Boolean(!(state?.world?.waiting?.length)&&finalSession?.world?.waiting?.length)||
    Boolean(!(state?.world?.clarification?.length)&&finalSession?.world?.clarification?.length)||
    obs.some(w=>w?.type==='vm.result'&&get(w,'status')==='question')
  const askedTalk=Boolean(result.smallTalk?.say?.move==='ask'||(finalSession?.talk?.askedQuestion&&
    finalSession?.talk?.askedTurn!==state?.talk?.askedTurn&&
    (finalSession?.talk?.askedTurn===(state?.index??0)||finalSession?.talk?.askedTurn===finalSession?.index)))
  const askedStatus=askedDiagram||askedMemory||askedTalk||
    recs.some(r=>r?.status==='question'||r?.resolution?.decision==='ask')
  const question=result.interviewQuestion??(askedStatus?(finalSession?.talk?.lastQuestion||reply||'question'):null)
  const questionKind=result.interviewQuestion?'interview':askedDiagram?'diagram':askedMemory?'memory':askedTalk?'talk':(question?'other':null)
  const questionField=askedMemory?(finalSession?.world?.waiting?.[2]??finalSession?.world?.clarification?.[0]??null):
    askedTalk?(finalSession?.talk?.lastField??result.smallTalk?.say?.field??null):null

  const openExchanges=Array.isArray(state?.history)?state.history.filter(ex=>ex?.question&&!ex?.answered&&!ex?.cancelled):[]
  const answeredExchangeIds=[]
  const cancelledExchangeIds=[]
  if(openExchanges.length&&!result.error){
    const okCall=(pred)=>calls.some((c,i)=>pred(c)&&!recs[i]?.issue)
    const drawCancelled=okCall(c=>c?.type==='tool.draw-cancel')||
      Boolean(state?.pending&&!finalSession?.pending&&okCall(c=>c?.type==='tool.draw-undo'||c?.type==='tool.draw-reset'))
    const pendingResolved=Boolean(state?.pending&&!finalSession?.pending&&!drawCancelled)
    const isReadDraw=t=>t==='tool.draw-find'||t==='tool.draw-inspect'||t==='tool.draw-inventory'||
      t==='tool.draw-count'||t==='tool.draw-help'||t==='tool.draw-examples'||t==='tool.draw-explain'||
      t==='tool.draw-cancel'||t==='tool.draw-ask'||t==='tool.draw-ask-link'
    const resolvedDrawAction=Boolean(result.changed)||okCall(c=>String(c?.type??'').startsWith('tool.draw-')&&!isReadDraw(c.type))
    const waitingResolved=Boolean(state?.world?.waiting?.length&&!finalSession?.world?.waiting?.length)||
      Boolean(state?.world?.clarification?.length&&!finalSession?.world?.clarification?.length)
    const wroteFrameField=field=>okCall(c=>{
      if(c?.type!=='tool.frame-set'&&c?.type!=='tool.dialog-write'&&c?.type!=='tool.dialog-correct'&&
        c?.type!=='tool.dialog-resolve'&&c?.type!=='tool.dialog-pick')return false
      if(!field)return true
      const cf=String(c?.args?.field??'')
      return !cf||cf===field||cf==='field.'+field
    })
    const isVisitorQuestion=Array.isArray(reading)&&reading.some(rows=>
      (rows?.sourceOrder??[]).some(p=>p?.ask||p?.value==='?')||
      (Array.isArray(rows?.chunks)&&rows.chunks.some(ch=>ch?.kind==='verb'&&ch.form==='interrogative')))
    const ranUnrelatedQuery=calls.some(c=>String(c?.type??'').startsWith('tool.knowledge-')||
      String(c?.type??'').startsWith('tool.reason-')||c?.type==='tool.frame-lookup'||c?.type==='tool.frame-confirm')

    for(const ex of openExchanges){
      const kind=ex.questionKind||(Array.isArray(ex.offered)&&ex.offered.length?'diagram':null)
      if(kind==='diagram'){
        if(drawCancelled)cancelledExchangeIds.push(ex.id)
        else if(pendingResolved||(resolvedDrawAction&&!askedDiagram))answeredExchangeIds.push(ex.id)
      }else if(kind==='memory'){
        if(waitingResolved||wroteFrameField(ex.questionField))answeredExchangeIds.push(ex.id)
      }else if(kind==='interview'){
        const closedAnswered=okCall(c=>c?.type==='tool.profile-close'&&(!c.args?.status||c.args.status==='status.answered'))||
          (!isVisitorQuestion&&okCall(c=>c?.type==='tool.profile-observe'||c?.type==='tool.profile-infer'))
        const closedCancelled=okCall(c=>c?.type==='tool.profile-close'&&c.args?.status&&c.args.status!=='status.answered')
        if(closedCancelled)cancelledExchangeIds.push(ex.id)
        else if(closedAnswered)answeredExchangeIds.push(ex.id)
      }else if(kind==='talk'){
        const wroteTalkTopic=wroteFrameField(ex.questionField)||(!ex.questionField&&okCall(c=>c?.type==='tool.profile-infer'))
        const talkConsumed=Boolean(state?.talk?.askedQuestion&&!finalSession?.talk?.askedQuestion&&!isVisitorQuestion&&!ranUnrelatedQuery)
        if(!ranUnrelatedQuery&&(wroteTalkTopic||talkConsumed))answeredExchangeIds.push(ex.id)
      }else if(!isVisitorQuestion&&!ranUnrelatedQuery&&(pendingResolved||waitingResolved||resolvedDrawAction)){
        answeredExchangeIds.push(ex.id)
      }
    }
  }
  const answersOpenExchange=answeredExchangeIds.length>0
  const cancelsOpenExchange=cancelledExchangeIds.length>0
  const offered=collectOffered(result)
  const origin=result.origin??result.dialog?.findLast(d=>d?.replaced||d?.action==='reply')?.origin??''
  const history=recordExchange(state?.history,{
    seq:nextSeq,
    turn:finalSession?.index??((state?.index??0)+2),
    reading:Array.isArray(reading)?reading:null,
    question,
    questionKind,
    questionField,
    offered,
    answersOpenExchange,
    answeredExchangeIds,
    cancelsOpenExchange,
    cancelledExchangeIds,
    answered:question?false:Boolean(!result.error&&(result.changed||result.reply||reply)),
    outcomes,
    renames,
    reply,
    origin
  },prevSeq)
  const nextSession={...finalSession,history,exchangeSeq:nextSeq}
  return {...result,session:nextSession}
}

function cloneSafeWm(wm){
  if(!wm||typeof wm!=='object')return wm
  const out={}
  for(const [k,v] of Object.entries(wm)){
    if(typeof v!=='function')out[k]=v
  }
  return Object.freeze(out)
}

function cloneSafeResult(result){
  if(!result||!Array.isArray(result.circuits))return result
  let touched=false
  const circuits=result.circuits.map(c=>{
    if(!c||(c.workingMemory===undefined&&c.inferred===undefined))return c
    touched=true
    return {
      ...c,
      ...(c.workingMemory!==undefined?{workingMemory:cloneSafeWm(c.workingMemory)}:{}),
      ...(c.inferred!==undefined?{inferred:cloneSafeWm(c.inferred)}:{})
    }
  })
  return touched?{...result,circuits}:result
}

export function installCircuits(model,project=syntaxCircuits){
  if(model.circuitPolicy)throw Error('Circuits already installed')
  const run=model.run.bind(model)
  model.circuitPolicy=true
  model.run=async(runtime,state,reading,text)=>{
    if(!activeModules(runtime).length){
      const out=withNoted(withUntouched(runtime,state,reading,await parted(runtime,state,reading,text)))
      return cloneSafeResult(withExchangeHistory(runtime,state,reading,withHistoryReading(runtime,state,reading,out)))
    }
    const {parts}=runtime.host?.syntacticChunker&&reading?.fromChunker?chunkProjector(reading):project(reading)
    if(parts.length<=1){
      const out=await withDialog(runtime,state,reading,async(current,rt=runtime)=>withNoted(withUntouched(rt,current,reading,plain(await run(rt,current,reading,text)))))
      return cloneSafeResult(withExchangeHistory(runtime,state,reading,withHistoryReading(runtime,state,reading,out)))
    }
    const wmWhole=runtime?.host?.groundedContext===true?await buildWorkingMemory(runtime,state,reading):null
    const rtWhole=wmWhole?{...runtime,workingMemory:wmWhole,grounded:wmWhole}:runtime
    const whole=withNoted(withUntouched(rtWhole,state,reading,await parted(rtWhole,state,reading,text,{useDialogParts:false})))
    const prior=whole?.presentation?.text??whole?.response
    const out=await dialogReply(rtWhole,state,reading,whole,{calls:[],receipts:[],observations:[],events:[]},prior)
    const finalOut=out===whole?whole:{
      ...out,
      ...(whole?.presentation&&out.dialogSpoke?{presentation:{...basePresentation(whole),text:out.response}}:{})
    }
    return cloneSafeResult(withExchangeHistory(runtime,state,reading,withHistoryReading(runtime,state,reading,finalOut)))
  }
  function basePresentation(whole){return whole.presentation}
  async function parted(runtime,state,reading,text,{useDialogParts=false}={}){
    const {parts,original}=runtime.host?.syntacticChunker&&reading?.fromChunker?chunkProjector(reading):project(reading)
    if(parts.length<=1){
      const wm=runtime?.host?.groundedContext===true?await buildWorkingMemory(runtime,state,reading):null
      const rt=wm?{...runtime,workingMemory:wm,grounded:wm}:runtime
      return plain(await run(rt,state,reading,text))
    }
    const steps=[]
    const partReadings=[]
    // namedGroups: the nodes named together so far, those of the message before first (common/register.mjs).
    let current={...state,namedGroups:[state.mentions??[]]}
    for(const [pi,part] of parts.entries()){
      // Keep the full, already formalized message available to a selected
      // tool. Only the current part supplies argument pointers to the model.
      const input=Object.assign([],part,{completeReading:reading})
      partReadings.push(input)
      // Build THAT part's workingMemory strictly against latest committed sessionState (current).
      const wmPart=runtime?.host?.groundedContext===true?await buildWorkingMemory(runtime,current,input):null
      const rtPart=wmPart?{...runtime,workingMemory:wmPart,grounded:wmPart}:runtime
      if(useDialogParts){
        const ps=await dialogStartPart(rtPart,current,input,{partIndex:pi,partCount:parts.length,scene:current.scene??state.scene,workingMemory:wmPart})
        if(ps.closed){
          steps.push({...ps.result,partReading:input,...(wmPart?{workingMemory:wmPart,inferred:wmPart}:{})})
          rtPart.progress?.({part:steps.length,of:parts.length,result:ps.result})
          current=ps.session
          continue
        }
        current=ps.session
      }
      // The later parts know where the message began: the interview takes one turn a message.
      const result=await run(rtPart,steps.length?{...current,messageIndex:state.index}:current,input)
      if(!result.decisions&&!result.error)throw Error('Missing policy decision')
      steps.push(wmPart?{...result,partReading:input,workingMemory:wmPart,inferred:wmPart}:{...result,partReading:input})
      // A page may show each part when it is ready. The hook is told, never asked: nothing it does reaches the
      // policy, the tools or the session, which is adopted once for the whole message.
      runtime.progress?.({part:steps.length,of:parts.length,result})
      if(!result.error&&!result.cancelled)current=result.session
    }
    const whole=assembleCircuits(state,steps,original.map(p=>p.joins))
    whole.partReadings=partReadings
    // Where every part failed the session is the one before the message, untouched.
    if(whole.session&&whole.session!==state){
      const {messageIndex,namedGroups,...session}=whole.session
      // Keep the ordered union of nodes mentioned across all parts of this message so a later remark
      // ("Make Engineer a circle. Manager stays as is.") never drops the pair for a follow-up "the other".
      if(session.scene?.objects){
        const alive=new Set(session.scene.objects.filter(o=>o.kind==='node').map(o=>o.id))
        const union=[...new Set((namedGroups?.slice(1)??[]).flat())].filter(id=>alive.has(id))
        if(union.length>(session.mentions?.length??0))session.mentions=union
        // A non-editing trailing part should not steal focus away from the node edited earlier in the same message.
        const lastChanged=steps.findLast(r=>!r.error&&!r.cancelled&&r.changed)
        if(lastChanged&&lastChanged!==steps.findLast(r=>!r.error&&!r.cancelled)&&lastChanged.session?.focus&&alive.has(lastChanged.session.focus)){
          session.focus=lastChanged.session.focus
          if(session.current)session.current=changeState(runtime.host,session.current,'document',{scene:session.scene,focus:session.focus,pending:session.pending})
        }
      }
      whole.session=session
    }
    return whole
  }
}
