// Each partition requests a complete prediction from the selected policy.
// Only its committed state can reach a later partition. The UI adopts the
// aggregate once, after its normal gesture and reset approval checks.
import {syntaxCircuits} from './circuits.mjs'
import {chunkProjector} from '../../wireVMTools/common/chunker-input.mjs'
import {untouchedNodes} from '../../wireVMTools/diagram/untouched.mjs'
import {activeModules,dialogStart,dialogStartPart,dialogReply} from '../../wireVMTools/common/dialog.mjs'
import {changeState} from '../../wireVMTools/common/state.mjs'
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
      replySyntax,interviewQuestion,session,presentation,origin,closedBy},i)=>({
    index:i+1,calls,decisions,observations,receipts,response,error,partial,interrupted,
    replySyntax,interviewQuestion,turn:session.index/2,presentation,
    ...(origin?{origin}:{}),...(closedBy?{closedBy}:{})}))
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

export function installCircuits(model,project=syntaxCircuits){
  if(model.circuitPolicy)throw Error('Circuits already installed')
  const run=model.run.bind(model)
  model.circuitPolicy=true
  model.run=async(runtime,state,reading,text)=>{
    if(!activeModules(runtime).length){
      return withHistoryReading(runtime,state,reading,withNoted(withUntouched(runtime,state,reading,await parted(runtime,state,reading,text))))
    }
    const {parts}=runtime.host?.syntacticChunker&&reading?.fromChunker?chunkProjector(reading):project(reading)
    if(parts.length<=1){
      return withHistoryReading(runtime,state,reading,await withDialog(runtime,state,reading,async(current,rt=runtime)=>withNoted(withUntouched(rt,current,reading,plain(await run(rt,current,reading,text))))))
    }
    const wmWhole=runtime?.host?.groundedContext===true?await buildWorkingMemory(runtime,state,reading):null
    const rtWhole=wmWhole?{...runtime,workingMemory:wmWhole,grounded:wmWhole}:runtime
    const whole=withNoted(withUntouched(rtWhole,state,reading,await parted(rtWhole,state,reading,text,{useDialogParts:false})))
    const prior=whole?.presentation?.text??whole?.response
    const out=await dialogReply(rtWhole,state,reading,whole,{calls:[],receipts:[],observations:[],events:[]},prior)
    if(out===whole)return withHistoryReading(runtime,state,reading,whole)
    return withHistoryReading(runtime,state,reading,{
      ...out,
      ...(whole?.presentation&&out.dialogSpoke?{presentation:{...basePresentation(whole),text:out.response}}:{})
    })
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
          steps.push({...ps.result,...(wmPart?{workingMemory:wmPart,inferred:wmPart}:{})})
          rtPart.progress?.({part:steps.length,of:parts.length,result:ps.result})
          current=ps.session
          continue
        }
        current=ps.session
      }
      // The later parts know where the message began: the interview takes one turn a message.
      const result=await run(rtPart,steps.length?{...current,messageIndex:state.index}:current,input)
      if(!result.decisions&&!result.error)throw Error('Missing policy decision')
      steps.push(wmPart?{...result,workingMemory:wmPart,inferred:wmPart}:result)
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
