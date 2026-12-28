// Dialogue module host for dialog-start and dialog-reply (owner, 28 December 2026).
// A module has a name and may define start(ctx) and/or reply(ctx).
// Every state change runs through the ordinary tools with their validation and carries origin: module.name.
// No module sees raw message words outside syntactic-chunk readings, the drawing scene, runtime, or another module.
import {request} from './inference.mjs'
import {groupsOf} from './chunks.mjs'
import {get} from './wires.mjs'
import {clock} from './state.mjs'
import {emptyWorld,view as worldView} from '../profiling/facts.mjs'

const PREPARE_OPS=new Set(['tool.frame-set','tool.profile-infer'])
const REPLY_OPS=new Set(['tool.frame-set','tool.profile-infer','tool.draw-sketch'])
const CHUNKER_HOST=Object.freeze({
  sourceOrder:true,nominalSpans:true,adjacentValues:true,saidValues:true,literalParts:true,valueOrder:'text',syntacticChunker:true
})

const lower=x=>String(x??'').trim().toLowerCase()
const joinLines=items=>items.filter(Boolean).join('\n')

function validName(name){
  if(typeof name!=='string'||!name.length)return false
  for(let i=0;i<name.length;i++){
    const c=name.charCodeAt(i)
    const alpha=(c>=65&&c<=90)||(c>=97&&c<=122)
    const digit=c>=48&&c<=57
    if(i===0?!alpha:!(alpha||digit||c===45))return false
  }
  return true
}

export function activeModules(runtime){
  const list=Array.isArray(runtime?.dialog)?runtime.dialog:
    runtime?.host?.smallTalk&&runtime?.smallTalk&&typeof runtime.smallTalk==='object'?[runtime.smallTalk]:[]
  if(!list.length)return []
  const seen=new Set()
  for(const mod of list){
    if(!mod||typeof mod!=='object'||!validName(mod.name))throw Error('Invalid dialogue module name')
    if(seen.has(mod.name))throw Error('Duplicate dialogue module '+mod.name)
    if(typeof mod.start!=='function'&&typeof mod.reply!=='function')throw Error('Dialogue module needs start or reply: '+mod.name)
    seen.add(mod.name)
  }
  return list
}

function readChunks(reading){
  return Array.isArray(reading)?reading.map(rows=>groupsOf(rows)):[]
}

function buildContext(state,reading,chunks,extra){
  return {
    reading,
    chunks,
    world:state?.world??emptyWorld(),
    talk:state?.talk??{},
    index:state?.index??0,
    interview:state?.interviewView??null,
    pending:Boolean(state?.pending||state?.world?.waiting?.length),
    ...extra
  }
}

export function classifyOutcome(result,policyCalls){
  const calls=policyCalls??result?.calls??[]
  const receipts=result?.receipts??[]
  const obs=result?.observations??[]
  const error=Boolean(result?.error)
  const refused=error||Boolean(result?.consent)||receipts.some(r=>Boolean(r?.issue))
  const unchanged=Boolean(result?.untouched?.length)||
    obs.some(w=>w.type==='draw.result'&&get(w,'status')==='unchanged')||
    receipts.some(r=>r?.status==='unchanged')
  const question=Boolean(result?.interviewQuestion)||Boolean(result?.session?.pending)||
    Boolean(result?.session?.world?.waiting?.length)||
    obs.some(w=>(w.type==='draw.result'||w.type==='vm.result')&&get(w,'status')==='question')||
    receipts.some(r=>r?.status==='question'||r?.resolution?.decision==='ask')
  const changed=Boolean(result?.changed)||
    obs.some(w=>w.type==='draw.result'&&get(w,'status')==='changed')
  const answered=!changed&&!error&&(calls.some(c=>c.type!=='tool.dialog-reply')||question||unchanged||refused)
  const nothing=!changed&&!answered&&!refused&&!error
  const outcome=error?'refused':changed?'changed':answered?'answered':'nothing'
  return {outcome,changed,answered,refused,nothing,unchanged,question,error,protectedReply:unchanged||question||refused||error}
}

function resolveLiteral(inputWires,id){
  const w=inputWires.find(x=>x.id===id&&x.type==='vm.value')
  return w?get(w,'text'):null
}

function factExists(session,subjectId,fieldId,val){
  const fieldName=fieldId.startsWith('field.')?fieldId.slice(6):fieldId
  const subjectKey=subjectId==='party.user'?'user':subjectId
  const old=worldView(session?.world??emptyWorld()).facts.get(JSON.stringify([subjectKey,fieldName]))
  return {old,same:Boolean(old?.positive&&val!=null&&lower(old.value)===lower(val))}
}

function prepareCall(session,call,inputWires){
  if(call.type==='tool.frame-set'){
    const val=resolveLiteral(inputWires,call.args?.value)
    if(val==null)return {skip:false,mapped:call}
    const {old,same}=factExists(session,call.args.subject,call.args.field,val)
    if(same)return {skip:true}
    if(call.args.act)return {skip:false,mapped:call}
    const act=old?.positive?'act.correct':'act.write'
    return {skip:false,mapped:{type:'tool.frame-set',args:{subject:call.args.subject,field:call.args.field,act,value:call.args.value}}}
  }
  return {skip:false,mapped:call}
}

function mergePrepared(base,next){
  const merged={
    ...base,
    world:next.world,
    names:next.names,
    ...(next.interview?{interview:next.interview,interviewView:next.interviewView}:{})
  }
  if(next.current)merged.current=next.current.replace('clock',[clock(merged)])
  return merged
}

async function runCalls(runtime,session,reading,proposed,origin,{allowSketch=false,stage='start',turnIndex}={}){
  if(!Array.isArray(proposed)||!proposed.length){
    return {session,calls:[],receipts:[],observations:[],changed:false,sketchResponse:''}
  }
  const allowed=allowSketch?REPLY_OPS:PREPARE_OPS
  for(const call of proposed){
    if(!call||!allowed.has(call.type)){
      throw Error('Dialogue module '+origin+' is not allowed to call '+String(call?.type)+' at '+stage)
    }
  }
  const execRuntime=reading?.fromChunker?{...runtime,host:{...runtime.host,...CHUNKER_HOST}}:runtime
  let current=session,changed=false,sketchResponse=''
  const calls=[],receipts=[],observations=[]
  const seenFacts=new Set()
  const baseIndex=turnIndex??(session?.index??0)
  for(const raw of proposed){
    const runState=current.index===baseIndex?current:{...current,index:baseIndex,
      ...(current.current?{current:current.current.replace('clock',[clock({...current,index:baseIndex})])}:{})}
    const tx=request(execRuntime,runState,reading)
    const {skip,mapped}=prepareCall(current,raw,tx.inputWires)
    if(skip)continue
    if(mapped.type==='tool.frame-set'){
      const val=resolveLiteral(tx.inputWires,mapped.args.value)
      const fk=JSON.stringify([mapped.args.subject,mapped.args.field,lower(val)])
      if(seenFacts.has(fk))continue
      seenFacts.add(fk)
    }
    let step=0
    const execCall=mapped.type==='tool.profile-infer'?{...mapped,byTool:true}:mapped
    const res=await tx.predict({begin:()=>()=>step++===0?execCall:null})
    const taggedCall={...mapped,origin}
    calls.push(taggedCall)
    if(res.receipts?.length)receipts.push(...res.receipts.map(r=>({...r,origin})))
    if(res.observations?.length)observations.push(...res.observations)
    if(!res.error&&!res.cancelled&&res.session){
      if(stage==='prepare'){
        current=mergePrepared(current,res.session)
      }else{
        const targetIndex=stage==='close'?baseIndex+2:(session?.index??res.session.index)
        current=res.session.index===targetIndex?res.session:{
          ...res.session,
          index:targetIndex,
          ...(res.session.current?{current:res.session.current.replace('clock',[clock({...res.session,index:targetIndex})])}:{})
        }
      }
      if(res.changed){
        changed=true
        if(mapped.type==='tool.draw-sketch'&&res.response)sketchResponse=res.response
      }
    }
  }
  return {session:current,calls,receipts,observations,changed,sketchResponse}
}

export async function dialogStart(runtime,state,reading){
  const modules=activeModules(runtime)
  if(!modules.length)return {active:false,closed:false,session:state,calls:[],receipts:[],observations:[],events:[]}
  const chunks=readChunks(reading)
  let current=state
  const calls=[],receipts=[],observations=[],events=[]
  for(const mod of modules){
    if(typeof mod.start!=='function')continue
    const ctx=buildContext(current,reading,chunks)
    const decision=await mod.start(ctx)
    if(!decision||decision.action==='pass'){
      if(decision?.talk)current={...current,talk:decision.talk}
      if(decision?.doubt)events.push({module:mod.name,origin:mod.name,stage:'start',action:'pass',doubt:decision.doubt})
      continue
    }
    if(decision.action==='prepare'){
      const ran=await runCalls(runtime,current,reading,decision.calls,mod.name,{allowSketch:false,stage:'prepare',turnIndex:state?.index??0})
      current=decision.talk?{...ran.session,talk:decision.talk}:ran.session
      calls.push(...ran.calls)
      receipts.push(...ran.receipts)
      observations.push(...ran.observations)
      events.push({module:mod.name,origin:mod.name,stage:'start',action:'prepare',calls:ran.calls,receipts:ran.receipts,...(decision.doubt?{doubt:decision.doubt}:{})})
      continue
    }
    if(decision.action==='close'){
      if(typeof decision.reply!=='string'||!decision.reply.trim()){
        throw Error('Dialogue module '+mod.name+' closed without a reply')
      }
      const ran=await runCalls(runtime,current,reading,decision.calls??[],mod.name,{allowSketch:false,stage:'close',turnIndex:state?.index??0})
      const nextIndex=(state?.index??0)+2
      let closedSession=ran.session.index===nextIndex?ran.session:{
        ...ran.session,
        index:nextIndex,
        ...(ran.session.current?{current:ran.session.current.replace('clock',[clock({...ran.session,index:nextIndex})])}:{})
      }
      if(decision.talk)closedSession={...closedSession,talk:decision.talk}
      calls.push(...ran.calls)
      receipts.push(...ran.receipts)
      observations.push(...ran.observations)
      const entry={module:mod.name,origin:mod.name,stage:'start',action:'close',calls:ran.calls,receipts:ran.receipts,reply:decision.reply,
        ...(decision.say?{say:decision.say}:{}),...(decision.doubt?{doubt:decision.doubt}:{})}
      events.push(entry)
      const result={
        session:closedSession,
        decisions:0,
        calls,
        receipts,
        observations,
        changed:false,
        response:decision.reply,
        origin:mod.name,
        closedBy:mod.name,
        dialog:events,
        ...(mod.name==='smallTalk'?{smallTalk:entry}:{})
      }
      return {active:true,closed:true,session:closedSession,result,calls,receipts,observations,events}
    }
    throw Error('Invalid dialog-start action from '+mod.name+': '+String(decision.action))
  }
  return {active:true,closed:false,session:current,calls,receipts,observations,events}
}

export async function dialogReply(runtime,before,reading,result,started,priorReply){
  const modules=activeModules(runtime)
  if(!modules.length||result?.cancelled)return result
  const chunks=readChunks(reading)
  const policyCalls=result.calls??[]
  const startCalls=started?.calls??[]
  const startReceipts=started?.receipts??[]
  const startObs=started?.observations??[]
  const events=[...(started?.events??[])]
  const status=classifyOutcome(result,policyCalls)
  const unhandledParts=Array.isArray(result.circuits)&&result.circuits.length===reading.length
    ?result.circuits.flatMap((c,i)=>{
      const ps=classifyOutcome(c,c.calls)
      return ps.nothing&&!ps.protectedReply?[{index:i+1,reading:[reading[i]],chunks:[chunks[i]],calls:c.calls??[]}]:[]
    })
    :status.nothing&&!status.protectedReply
      ?[{index:1,reading,chunks,calls:policyCalls}]
      :[]
  let current=result.error?before:(result.session??before)
  const extraCalls=[],extraReceipts=[],extraObs=[]
  let changed=Boolean(result.changed)
  let response=result.error?'':(priorReply??result.response??'')
  let replaced=false
  let spoke=false
  let smallTalkEntry=events.find(e=>e.module==='smallTalk')
  const turnIndex=before?.index??0

  for(const mod of modules){
    if(typeof mod.reply!=='function')continue
    const ctx=buildContext(current,reading,chunks,{
      calls:[...startCalls,...policyCalls,...extraCalls],
      policyCalls:[...policyCalls],
      receipts:[...startReceipts,...(result.receipts??[]),...extraReceipts],
      unhandledParts:[...unhandledParts],
      hasReply:Boolean(response.trim()),
      replyState:current?.story?.reply??null,
      ...status
    })
    const decision=await mod.reply(ctx)
    if(!decision||decision.action==='pass'){
      if(decision?.talk)current={...current,talk:decision.talk}
      if(decision?.doubt){
        const entry={module:mod.name,origin:mod.name,stage:'reply',action:'pass',doubt:decision.doubt}
        events.push(entry)
        if(mod.name==='smallTalk')smallTalkEntry=entry
      }
      continue
    }
    if(decision.action==='close'){
      throw Error('Dialogue module '+mod.name+' may not close at reply')
    }
    if(decision.action!=='prepare'&&decision.action!=='reply'){
      throw Error('Invalid dialog-reply action from '+mod.name+': '+String(decision.action))
    }
    const ran=await runCalls(runtime,current,reading,decision.calls??[],mod.name,{
      allowSketch:status.nothing,stage:'reply',turnIndex
    })
    current=decision.talk?{...ran.session,talk:decision.talk}:ran.session
    if(ran.changed)changed=true
    extraCalls.push(...ran.calls)
    extraReceipts.push(...ran.receipts)
    extraObs.push(...ran.observations)
    const wording=decision.action==='reply'&&typeof decision.reply==='string'?decision.reply.trim():''
    let didReplace=false
    if(wording){
      const canReplace=Boolean(decision.replace)&&status.nothing&&!status.protectedReply&&!replaced
      if(canReplace){
        response=ran.sketchResponse?joinLines([ran.sketchResponse,wording]):wording
        replaced=true
        didReplace=true
        spoke=true
      }else if(!decision.replace&&!status.error){
        response=joinLines([response,ran.sketchResponse,wording])
        spoke=true
      }
    }else if(ran.sketchResponse){
      response=joinLines([response,ran.sketchResponse])
      spoke=true
    }
    const entry={
      module:mod.name,
      origin:mod.name,
      stage:'reply',
      action:decision.action,
      calls:ran.calls,
      receipts:ran.receipts,
      replaced:didReplace,
      reply:wording,
      ...(decision.say?{say:decision.say}:{}),
      ...(decision.doubt?{doubt:decision.doubt}:{})
    }
    events.push(entry)
    if(mod.name==='smallTalk')smallTalkEntry=entry
  }

  const allCalls=[...startCalls,...policyCalls,...extraCalls]
  const allReceipts=[...startReceipts,...(result.receipts??[]),...extraReceipts]
  const allObs=[...startObs,...(result.observations??[]),...extraObs]
  const modified=startCalls.length>0||extraCalls.length>0||spoke||current!==(result.error?before:(result.session??before))
  if(!modified&&!events.length)return result
  return {
    ...result,
    session:current,
    changed,
    calls:allCalls,
    receipts:allReceipts,
    observations:allObs,
    ...(spoke?{response}:{}),
    dialog:events,
    dialogReplaced:replaced,
    dialogSpoke:spoke,
    ...(smallTalkEntry?{smallTalk:smallTalkEntry}:{})
  }
}

export function ackFallbackModule(acknowledge){
  return {
    name:'ack-fallback',
    reply(ctx){
      if(typeof acknowledge!=='function'||!ctx.nothing||ctx.protectedReply||ctx.hasReply)return {action:'pass'}
      const ack=acknowledge(ctx.replyState?{reply:ctx.replyState}:{},ctx.reading)
      const wording=typeof ack?.wording==='string'?ack.wording.trim():''
      return wording?{action:'reply',reply:wording,replace:true}:{action:'pass'}
    }
  }
}
