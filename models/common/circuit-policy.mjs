// Each partition requests a complete prediction from the selected policy.
// Only its committed state can reach a later partition. The UI adopts the
// aggregate once, after its normal gesture and reset approval checks.
import {syntaxCircuits} from './circuits.mjs'
import {chunkProjector} from '../../wireVMTools/common/chunker-input.mjs'
import {untouchedNodes} from '../../wireVMTools/diagram/untouched.mjs'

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
      replySyntax,interviewQuestion,session,presentation},i)=>({
    index:i+1,calls,decisions,observations,receipts,response,error,partial,interrupted,
    replySyntax,interviewQuestion,turn:session.index/2,presentation}))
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

// Optional smallTalk hook after the drawing part ends: off by default (host.smallTalk).
async function withSmallTalk(runtime,state,reading,result,text){
  if(!runtime?.host?.smallTalk||!runtime?.smallTalk||result?.cancelled)return result
  const drawn=result.error?'refused':result.changed?'changed':
    result.calls?.some(c=>c.type!=='tool.dialog-reply')?'answered':'nothing'
  const base=result.error?state:(result.session??state)
  const message=text??reading.flatMap(rows=>(rows.sourceOrder??[]).map(o=>String(o.value))).join(' ')
  const extra=await runtime.smallTalk.talk(base,message,drawn)
  if(!extra?.enabled||!extra.calls?.length)return extra?.doubt?{...result,smallTalk:extra}:result
  const replyText=extra.reply?lines([result.error?'':(result.presentation?.text??result.response),extra.reply]):(result.presentation?.text??result.response)
  return {
    ...result,
    session:extra.session,
    changed:Boolean(result.changed||extra.changed),
    calls:[...(result.calls??[]),...extra.calls],
    receipts:[...(result.receipts??[]),...(extra.receipts??[])],
    observations:[...(result.observations??[]),...(extra.observations??[])],
    smallTalk:extra,
    response:extra.reply?lines([result.error?'':result.response,extra.reply]):result.response,
    ...(result.presentation?{presentation:{...result.presentation,text:replyText}}:{})
  }
}

export function installCircuits(model,project=syntaxCircuits){
  if(model.circuitPolicy)throw Error('Circuits already installed')
  const run=model.run.bind(model)
  model.circuitPolicy=true
  model.run=async(runtime,state,reading,text)=>withSmallTalk(runtime,state,reading,withNoted(withUntouched(runtime,state,reading,await parted(runtime,state,reading))),text)
  async function parted(runtime,state,reading){
    const {parts,original}=runtime.host?.syntacticChunker&&reading?.fromChunker?chunkProjector(reading):project(reading)
    if(parts.length<=1)return plain(await run(runtime,state,reading))
    const steps=[]
    // namedGroups: the nodes named together so far, those of the message before first (common/register.mjs).
    let current={...state,namedGroups:[state.mentions??[]]}
    for(const part of parts){
      // Keep the full, already formalized message available to a selected
      // tool. Only the current part supplies argument pointers to the model.
      const input=Object.assign([],part,{completeReading:reading})
      // The later parts know where the message began: the interview takes one turn a message.
      const result=await run(runtime,steps.length?{...current,messageIndex:state.index}:current,input)
      if(!result.decisions&&!result.error)throw Error('Missing policy decision')
      steps.push(result)
      // A page may show each part when it is ready. The hook is told, never asked: nothing it does reaches the
      // policy, the tools or the session, which is adopted once for the whole message.
      runtime.progress?.({part:steps.length,of:parts.length,result})
      if(!result.error&&!result.cancelled)current=result.session
    }
    const whole=assembleCircuits(state,steps,original.map(p=>p.joins))
    // Where every part failed the session is the one before the message, untouched.
    if(whole.session&&whole.session!==state){
      const {messageIndex,namedGroups,...session}=whole.session
      whole.session=session
    }
    return whole
  }
}
