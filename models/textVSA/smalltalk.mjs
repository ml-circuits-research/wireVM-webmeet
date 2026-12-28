// smallTalk: second small textVSA policy over its own menu and conversation state wires
// (sop-llm-dataset, batch smalltalk181, briefs/contract.md). Reuses models/textVSA and models/common/network.mjs with no copy.
import {wire,str,atom,ref,get,handle} from '../../wireVMTools/common/wires.mjs'
import {compileMenu,argumentWidth} from '../../wireVMTools/common/policy-contract.mjs'
import {chunkCandidates} from '../../wireVMTools/common/chunker-input.mjs'
import {chunksOf} from '../../wireVMTools/common/chunks.mjs'
import {emptyWorld,view as worldView} from '../../wireVMTools/profiling/facts.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {record,rejection} from '../../wireVMTools/common/receipts.mjs'
import {composeReply} from '../../wireVMTools/misc/talk.mjs'
import {hash} from '../../wireVMTools/misc/acknowledge.mjs'
import {encodeCircuit} from '../common/encoder.mjs'
import {chunkReading} from '../common/chunker-reading.mjs'
import {createStrategy} from './inference.mjs'

export const smallTalkVersion='smalltalk-v3'
export const defaultThresholds=Object.freeze({sure:.112,sureTopic:.1,sureAbout:.15})
export const defaultBesideSure=0.18
export const defaultProfileSure=0.25
export const socialBesideActs=new Set(['thanks','praise','greeting','farewell','apology','sympathy','good-news','encouragement'])
export const directTalkActs=new Set(['greeting','farewell','thanks','praise','apology','complaint','about-assistant','no-answer'])
export const drawnValues=Object.freeze(['nothing','changed','answered','refused'])
export const defaultKinds=Object.freeze(['person','animal','place','thing','food','activity','event','work','subject','time','body','none'])
const chunkerConfig=Object.freeze({
  sourceOrder:true,nominalSpans:true,adjacentValues:true,saidValues:true,literalParts:true,valueOrder:'text'
})
const scores=Object.freeze([1,2,3,4,5])
const baseClasses=Object.freeze([
  null,'channel.turn','dialog.subject','dialog.predicate','profile.axis','profile.score','vm.value',
  'talk.act','talk.topic','talk.tone','talk.move','talk.kind','talk.fact','talk.state',
  'tool.frame-set','tool.profile-infer','tool.draw-sketch','tool.dialog-say','vm.result','host.rejection'
])
const menuOps=Object.freeze(['tool.frame-set','tool.profile-infer','tool.draw-sketch','tool.dialog-say'])

const entryValue=x=>typeof x==='string'?x:x.value
const lower=x=>String(x??'').trim().toLowerCase()

export function normalizeLabels(raw){
  const list=k=>(raw?.[k]??[]).map(entryValue)
  const act=list('act'),topic=list('topic'),tone=list('tone'),move=list('move'),field=list('field')
  const kind=list('kind').length?list('kind'):[...defaultKinds]
  if(!act.length||!topic.length||!tone.length||!move.length||!field.length)throw Error('Incomplete smallTalk labels.json')
  const sensitive=new Set(raw.sensitiveTopics??(raw.topic??[]).filter(x=>x?.sensitive).map(entryValue))
  return {act,topic,tone,move,field,kind,sensitive,movesAfterAct:raw.movesAfterAct??{}}
}

export function normalizeAxes(raw){
  if(!Array.isArray(raw)||!raw.length)throw Error('Missing profiling axes')
  if(raw[0]?.axes)return raw.flatMap(g=>g.axes.map(a=>({id:a.id,group:g.id})))
  return raw.map(a=>({id:a.id,group:a.group??''}))
}

export function dialogSayContract(labels){
  const norm=normalizeLabels(labels)
  const catalogues={
    act:new Set(norm.act.map(v=>'act.'+v)),
    topic:new Set(norm.topic.map(v=>'topic.'+v)),
    tone:new Set(norm.tone.map(v=>'tone.'+v)),
    move:new Set(norm.move.map(v=>'move.'+v)),
    field:new Set(norm.field.map(v=>'field.'+v)),
    kind:new Set(norm.kind.map(v=>'kind.'+v))
  }
  return {
    operation:'tool.dialog-say',
    slots:['act','topic','tone','move','field','kind','about'],
    catalogues,
    validate(args,inputWires){
      if(!catalogues.act.has(args.act))throw Error('Invalid dialog-say act '+args.act)
      if(!catalogues.topic.has(args.topic))throw Error('Invalid dialog-say topic '+args.topic)
      if(!catalogues.tone.has(args.tone))throw Error('Invalid dialog-say tone '+args.tone)
      if(!catalogues.move.has(args.move))throw Error('Invalid dialog-say move '+args.move)
      const ask=args.move==='move.ask'
      if(ask&&!catalogues.field.has(args.field))throw Error('Invalid dialog-say field '+args.field)
      if(!catalogues.kind.has(args.kind))throw Error('Invalid dialog-say kind '+args.kind)
      let kind=args.kind.slice(5),about=null
      if(kind!=='none'){
        if(!args.about||typeof args.about!=='string')throw Error('Invalid dialog-say about '+args.about)
        if(inputWires){
          const lit=inputWires.find(w=>w.id===args.about&&w.type==='vm.value')
          if(!lit)throw Error('Missing dialog-say about wire '+args.about)
          about=get(lit,'text')||null
          if(!about)kind='none'
        }else{
          about=args.about
        }
      }
      return {
        act:args.act.slice(4),
        topic:args.topic.slice(6),
        tone:args.tone.slice(5),
        move:args.move.slice(5),
        field:ask?args.field.slice(6):null,
        kind,
        about
      }
    }
  }
}

async function sha256(data){
  const bytes=new TextEncoder().encode(JSON.stringify(data))
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}

export async function talkMenu(rawLabels,rawAxes,{positions=4096,bins=16384,dim=1024,limit=8}={}){
  const labels=normalizeLabels(rawLabels),axes=normalizeAxes(rawAxes)
  const constants=[
    wire('party.user','dialog.subject',str('key','user'),str('category','person')),
    ...labels.field.map(f=>wire('field.'+f,'dialog.predicate',str('name',f))),
    ...axes.map(a=>wire('axis.'+a.id,'profile.axis',str('key',a.id),str('group',a.group))),
    ...scores.map(n=>wire('score.'+n,'profile.score',atom('value',n))),
    ...labels.act.map(a=>wire('act.'+a,'talk.act',str('name',a))),
    ...labels.topic.map(t=>wire('topic.'+t,'talk.topic',str('name',t),...labels.sensitive.has(t)?[atom('sensitive','true')]:[])),
    ...labels.tone.map(o=>wire('tone.'+o,'talk.tone',str('name',o))),
    ...labels.move.map(m=>wire('move.'+m,'talk.move',str('name',m))),
    ...labels.kind.map(k=>wire('kind.'+k,'talk.kind',str('name',k)))
  ]
  const refSlot=to=>({kind:['ref'],to:[to],required:['true']})
  const profile={
    fields:{
      'tool.frame-set':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate'),value:refSlot('vm.value')},
      'tool.profile-infer':{axis:refSlot('profile.axis'),score:refSlot('profile.score')},
      'tool.draw-sketch':{subject:refSlot('vm.value')},
      'tool.dialog-say':{
        act:refSlot('talk.act'),topic:refSlot('talk.topic'),tone:refSlot('talk.tone'),
        move:refSlot('talk.move'),field:refSlot('dialog.predicate'),kind:refSlot('talk.kind'),about:refSlot('vm.value')
      }
    },
    bases:Object.fromEntries(baseClasses.filter(Boolean).map(t=>[t,[t]]))
  }
  const compiled=compileMenu({bins,dim,positions,limit,classes:[...baseClasses],public:constants},[...menuOps],profile)
  const dataset=await sha256({
    version:smallTalkVersion,ops:compiled.ops,slots:compiled.slots,classes:compiled.classes,
    public:compiled.public,positions,dim,bins
  })
  return {...compiled,dataset,talk:true,optional:{'tool.dialog-say':['about']},labels,axes,dialogSay:dialogSayContract(rawLabels)}
}

// State wires seen by smallTalk (never the drawing): known and unknown visitor facts from
// wireVMTools/profiling/facts.mjs, topic/askedQuestion/askedField/lastAct/lastMove, did, and turns since drawing.
export function talkStateWires(session,drawn,rawLabels){
  if(!drawnValues.includes(drawn))throw Error('Invalid drawn status '+drawn)
  const labels=rawLabels?.sensitive instanceof Set?rawLabels:normalizeLabels(rawLabels)
  const {facts}=worldView(session?.world??emptyWorld())
  const wires=[]
  for(const f of labels.field){
    const known=facts.get(JSON.stringify(['user',f]))
    if(known?.positive){
      wires.push(wire('talk.fact.'+f,'talk.fact',ref('subject','party.user'),ref('field','field.'+f),atom('status','known'),str('value',known.value)))
    }else{
      wires.push(wire('talk.fact.'+f,'talk.fact',ref('subject','party.user'),ref('field','field.'+f),atom('status','unknown')))
    }
  }
  const t=session?.talk??{}
  const freshQuestion=t.askedTurn===undefined||t.askedTurn===(session?.index??0)
  const waitingField=session?.world?.waiting?.[0]==='user'?session.world.waiting[2]:null
  const askedField=(freshQuestion?t.lastField:null)??waitingField
  const hasQuestion=Boolean((freshQuestion&&(t.askedQuestion||(typeof t.lastQuestion==='string'&&t.lastQuestion.includes('?'))||askedField))||waitingField)
  const sinceDraw=Math.min(Math.max(0,Number(t.sinceDraw??0)|0),10)
  const slots=[atom('did',drawn),atom('sinceDraw',sinceDraw),atom('askedQuestion',hasQuestion?'yes':'no')]
  if(t.topic&&labels.topic.includes(t.topic))slots.push(ref('topic','topic.'+t.topic))
  if(t.lastAct&&labels.act.includes(t.lastAct))slots.push(ref('lastAct','act.'+t.lastAct))
  if(t.lastMove&&labels.move.includes(t.lastMove))slots.push(ref('lastMove','move.'+t.lastMove))
  if(askedField&&labels.field.includes(askedField))slots.push(ref('askedField','field.'+askedField))
  wires.push(wire('talk.context','talk.state',...slots))
  return wires
}

// Build vm.value spans and word order directly from a syntactic-chunk reading (no raw text, no second parser).
export function talkInputFromReading(reading,index=0){
  const raw=Array.isArray(reading)?reading:[]
  const list=raw.map(rows=>rows?.chunks?rows:Object.assign([...rows],{sourceOrder:rows?.sourceOrder??[],chunks:rows?.sourceOrder?.length?chunksOf(rows,undefined,{near:true}):[]}))
  const offered=list.length?chunkCandidates(list,chunkerConfig):new Map()
  const user=wire('user','channel.turn',atom('speaker','user'),atom('listener','assistant'),atom('index',index))
  const wires=[user]
  for(const value of offered.keys()){
    wires.push(wire('literal.'+handle(value),'vm.value',str('text',value),ref('source','user')))
  }
  const order=list.flatMap(rows=>(rows.sourceOrder??[]).map((o,k)=>[String(o.value),!k||!!o.boundary]))
  return {wires,words:order.map(([w])=>w),pauses:order.map(([,p])=>p),reading:list,offered}
}

// Divide the visitor's message with syntacticChunker's words (no syntax reader) and emit vm.value spans.
export function talkInputWires(message,chunker,index=0){
  const text=String(message??'')
  const chunked=chunker.read(text)
  const reading=chunkReading(text,chunked)
  if(reading.length)return {...talkInputFromReading(reading,index),chunked}
  const offered=new Map((chunked.words??[]).map(w=>[w,new Set(['user'])]))
  const user=wire('user','channel.turn',atom('speaker','user'),atom('listener','assistant'),atom('index',index))
  const wires=[user]
  for(const value of offered.keys()){
    wires.push(wire('literal.'+handle(value),'vm.value',str('text',value),ref('source','user')))
  }
  const order=(chunked.words??[]).map((w,k)=>[String(w),k===0])
  return {wires,words:order.map(([w])=>w),pauses:order.map(([,p])=>p),reading,offered,chunked}
}

export function normalizeTalkCall(call){
  if(!call)return null
  if(call.type==='tool.dialog-say'){
    const args={act:call.args.act,topic:call.args.topic,tone:call.args.tone,move:call.args.move}
    if(args.move==='move.ask'&&call.args.field)args.field=call.args.field
    if(call.args.kind){
      args.kind=call.args.kind
      if(args.kind!=='kind.none'&&call.args.about)args.about=call.args.about
      else if(args.kind!=='kind.none'&&!call.args.about)args.kind='kind.none'
    }
    return {type:call.type,args}
  }
  return {type:call.type,args:{...call.args}}
}

export function talkCallWires(stepNumber,call,rejectedIssue){
  const id='t'+stepNumber
  if(rejectedIssue){
    return [rejection(stepNumber,call,rejectedIssue,'failed')]
  }
  const clean=normalizeTalkCall(call)
  const callWire=wire(id,clean.type,...Object.entries(clean.args).map(([k,v])=>ref(k,v)))
  const resultWire=wire('r'+stepNumber,'vm.result',ref('by',id),atom('status','answer'))
  return [callWire,resultWire]
}

// Target vector for packing smallTalk training rows:
// for tool.dialog-say, field is -1 when move != ask, kind is -1 when unlabelled, about is -1 when kind is none/unlabelled.
export function talkTarget(config,enc,call){
  const width=argumentWidth(config),step=enc.features.length-1
  const result=[step,0,...Array(width).fill(-1)]
  if(!call)return result
  const op=config.ops.indexOf(call.type)
  if(op<=0)throw Error('Unknown smallTalk op '+call.type)
  result[1]=op
  const isSay=call.type==='tool.dialog-say'
  const skipField=isSay&&call.args.move!=='move.ask'
  const skipKind=isSay&&!call.args.kind
  const skipAbout=isSay&&(!call.args.kind||call.args.kind==='kind.none'||!call.args.about)
  for(const [i,key] of config.slots[op].entries()){
    if(skipField&&key==='field')continue
    if(skipKind&&key==='kind')continue
    if(skipAbout&&key==='about')continue
    const id=call.args[key]
    const at=enc.handles.indexOf(id)
    if(at<0||at>=enc.handles.length-1||!config.domain[op][i][enc.types[at]])
      throw Error('Unreachable smallTalk pointer '+call.type+'.'+key+'='+String(id))
    result[2+i]=at
  }
  return result
}

export function encodeTalkReading(config,session,reading,drawn){
  const stateWires=talkStateWires(session,drawn,config.labels)
  const input=talkInputFromReading(reading,session?.index??0)
  const enc=encodeCircuit(config,stateWires,input.wires)
  enc.message={wires:input.wires,words:input.words,pauses:input.pauses}
  enc.disabledOps=drawn==='nothing'?null:new Set(['tool.draw-sketch'])
  return {enc,stateWires,...input}
}

export function encodeTalkTurn(config,session,message,drawn,chunker){
  const stateWires=talkStateWires(session,drawn,config.labels)
  const input=talkInputWires(message,chunker,session?.index??0)
  const enc=encodeCircuit(config,stateWires,input.wires)
  enc.message={wires:input.wires,words:input.words,pauses:input.pauses}
  enc.disabledOps=drawn==='nothing'?null:new Set(['tool.draw-sketch'])
  return {enc,stateWires,...input}
}

export function findLiteralWire(inputWires,text){
  const raw=String(text??'').trim()
  if(!raw)return null
  const values=inputWires.filter(w=>w.type==='vm.value')
  const exact=values.find(w=>get(w,'text')===raw)
  if(exact)return exact
  const fold=lower(raw)
  const ci=values.find(w=>lower(get(w,'text'))===fold)
  if(ci)return ci
  const tight=fold.replace(/\s+/gu,'')
  return values.find(w=>lower(get(w,'text')).replace(/\s+/gu,'')===tight)??null
}

function nextTalkState(prevTalk,say,drawn,composed,nextIndex){
  const prev=prevTalk??{}
  const cs=composed?.state??{}
  const sinceDraw=drawn==='changed'?0:(Number(prev.sinceDraw??0)|0)+1
  const lastQuestion=cs.lastQuestion??composed?.question??(say.move==='ask'?say.field:null)
  const askedQuestion=Boolean((typeof lastQuestion==='string'&&lastQuestion.includes('?'))||say.move==='ask')
  const askedTurn=say.move==='ask'&&say.field&&askedQuestion&&nextIndex!==undefined?nextIndex:null
  return {
    topic:say.topic,
    lastAct:say.act,
    lastMove:say.move,
    lastField:say.move==='ask'?say.field:null,
    lastQuestion,
    askedQuestion,
    askedTurn,
    sinceDraw,
    said:cs.said??prev.said??[],
    turn:cs.turn??((Number(prev.turn??0)|0)+1),
    questionStreak:cs.questionStreak??prev.questionStreak??0,
    lastFactUse:cs.lastFactUse!==undefined?cs.lastFactUse:(prev.lastFactUse??null),
    seed:cs.seed??prev.seed??0
  }
}

function advanceTalkState(session,say,drawn,composed,nextIndex){
  return {...session,talk:nextTalkState(session?.talk,say,drawn,composed,nextIndex)}
}

async function executeOrdinaryCall(runtime,session,reading,call,inputWires){
  const execRuntime={
    ...runtime,
    host:{...runtime.host,...chunkerConfig,syntacticChunker:true}
  }
  let mapped=call
  if(call.type==='tool.frame-set'){
    const valueWire=inputWires.find(w=>w.id===call.args.value)
    if(!valueWire)throw Error('Missing value wire '+call.args.value)
    const fieldName=call.args.field.slice(6)
    const old=worldView(session?.world??emptyWorld()).facts.get(JSON.stringify(['user',fieldName]))
    const text=get(valueWire,'text')
    const act=old?.positive&&lower(old.value)!==lower(text)?'act.correct':'act.write'
    mapped={type:'tool.frame-set',args:{subject:call.args.subject,field:call.args.field,act,value:call.args.value}}
  }else if(call.type==='tool.draw-sketch'){
    mapped={type:'tool.draw-sketch',args:{subject:call.args.subject}}
  }else if(call.type==='tool.profile-infer'){
    mapped={type:'tool.profile-infer',args:{axis:call.args.axis,score:call.args.score}}
  }
  const tx=request(execRuntime,session,reading)
  let step=0
  const result=await tx.predict({begin:()=>()=>step++===0?mapped:null})
  return result
}

const sameCall=(a,b)=>a&&b&&a.type===b.type&&Object.keys(a.args).length===Object.keys(b.args).length&&
  Object.entries(a.args).every(([k,v])=>b.args[k]===v)

const ABSTRACT_TOPICS=new Set(['other','drawing','assistant'])

export function applyThresholds(rawSay,margins,{sure=defaultThresholds.sure,sureTopic=defaultThresholds.sureTopic,sureAbout=defaultThresholds.sureAbout}={}){
  if(!rawSay)return {sure:false,say:null,doubt:null}
  const actMargin=margins?.act??-Infinity
  if(actMargin<sure){
    return {sure:false,say:null,doubt:{act:rawSay.act,ahead:actMargin,sure}}
  }
  const say={...rawSay}
  const held={}
  const topicMargin=margins?.topic??-Infinity
  if(!ABSTRACT_TOPICS.has(say.topic)&&topicMargin<sureTopic){
    held.topic={from:say.topic,ahead:topicMargin,sure:sureTopic}
    say.topic='other'
  }
  const aboutMargin=margins?.about??-Infinity
  if(say.kind!=='none'&&say.about&&aboutMargin<sureAbout){
    held.about={kind:say.kind,about:say.about,ahead:aboutMargin,sure:sureAbout}
    say.kind='none'
    say.about=null
  }
  return {sure:true,say,doubt:Object.keys(held).length?held:null}
}

// Does the syntactic-chunk reading look like a command, question or operator expression?
function hasCommandOrQuestion(ctx){
  const reading=ctx.reading??[],chunks=ctx.chunks??[]
  for(const rows of reading)if((rows.sourceOrder??[]).some(p=>p.symbol))return true
  for(const list of chunks)for(const c of list){
    if(c.kind==='verb'&&(c.form==='imperative'||c.form==='interrogative'))return true
  }
  return false
}

// Decide from syntactic-chunk wires and smallTalk's own prediction whether this message is purely
// an answer to a fact question smallTalk itself asked on the immediately preceding turn,
// with no drawing request. No word lists, no raw-text parser; when in doubt, pass.
export function canCloseAtStart(ctx,calls,rawSay,thresholded){
  const t=ctx.talk??{}
  if(ctx.pending)return false
  if(t.lastMove!=='ask'||!t.lastField||!(t.askedQuestion||t.lastQuestion))return false
  if(t.askedTurn!==ctx.index)return false
  if(!ctx.reading?.length||ctx.reading.length!==1)return false
  const parts=ctx.reading[0].sourceOrder??[]
  if(!parts.length||parts.some(p=>p.symbol))return false
  const chunks=ctx.chunks?.[0]??[]
  const reqs=new Set(chunks.map(c=>c.request??1))
  if(reqs.size>1)return false
  const verbs=chunks.filter(c=>c.kind==='verb')
  if(verbs.length>1)return false
  if(verbs.some(v=>v.form&&v.form!=='declarative'))return false
  if(!thresholded.sure||!rawSay||rawSay.topic==='drawing')return false
  if(calls.some(c=>c.type==='tool.draw-sketch'))return false
  return calls.some(c=>c.type==='tool.frame-set'&&c.args.field==='field.'+t.lastField)
}

function dedupModuleCalls(calls,wires,ctx,{allowSketch=false,allowFacts=true,allowProfile=false,thresholds,profileSure=defaultProfileSure}={}){
  const facts=worldView(ctx.world??emptyWorld()).facts
  const priorCalls=ctx.calls??[]
  const priorFields=new Set(priorCalls.filter(c=>c.type==='tool.frame-set').map(c=>c.args.field))
  const priorValues=new Set(priorCalls.filter(c=>c.type==='tool.frame-set').map(c=>c.args.value))
  const seenFacts=new Set()
  const seenAxes=new Set(priorCalls.filter(c=>c.type==='tool.profile-infer').map(c=>c.args.axis))
  const out=[],held=[]
  for(const call of calls){
    if(call.type==='tool.dialog-say')continue
    if(call.type==='tool.draw-sketch'){
      if(allowSketch&&!out.some(c=>c.type==='tool.draw-sketch'))out.push(call)
      continue
    }
    if(call.type==='tool.frame-set'){
      if(!allowFacts)continue
      if(priorFields.has(call.args.field)||priorValues.has(call.args.value))continue
      if(thresholds&&call.margins){
        const fm=call.margins.field??Infinity,vm=call.margins.value??Infinity
        if(fm<thresholds.sureTopic||vm<thresholds.sureAbout){
          held.push({type:call.type,field:call.args.field,ahead:{field:fm,value:vm}})
          continue
        }
      }
      const lit=wires.find(w=>w.id===call.args.value&&w.type==='vm.value')
      const val=lit?get(lit,'text'):null
      if(!val)continue
      const fieldName=call.args.field.slice(6)
      const old=facts.get(JSON.stringify(['user',fieldName]))
      if(old?.positive&&lower(old.value)===lower(val))continue
      const key=fieldName+'='+lower(val)
      if(seenFacts.has(key))continue
      seenFacts.add(key)
      priorFields.add(call.args.field)
      priorValues.add(call.args.value)
      out.push(call)
      continue
    }
    if(call.type==='tool.profile-infer'){
      if(!allowFacts||!allowProfile)continue
      if(call.margins){
        const am=call.margins.axis??-Infinity,sm=call.margins.score??-Infinity
        if(am<(thresholds?.sureTopic??0)||sm<profileSure){
          held.push({type:call.type,axis:call.args.axis,ahead:{axis:am,score:sm}})
          continue
        }
      }
      if(seenAxes.has(call.args.axis))continue
      const scoreNum=Number(call.args.score.slice(6))
      if(ctx.interview?.axes?.[call.args.axis.slice(5)]===scoreNum)continue
      seenAxes.add(call.args.axis)
      out.push(call)
    }
  }
  return {calls:out,held}
}

function factsWithPending(world,calls,wires){
  const facts=new Map(worldView(world??emptyWorld()).facts)
  for(const call of calls){
    if(call.type!=='tool.frame-set')continue
    const lit=wires.find(w=>w.id===call.args.value&&w.type==='vm.value')
    const val=lit?get(lit,'text'):null
    if(!val)continue
    const field=call.args.field.slice(6)
    facts.set(JSON.stringify(['user',field]),{subject:'user',field,value:val,positive:true})
  }
  return facts
}

// Build a dialogue module ({name:'smallTalk', start, reply}) from a prediction runner.
export function smallTalkModule({config,predictReading,compose=composeReply,sure=defaultThresholds.sure,sureTopic=defaultThresholds.sureTopic,sureAbout=defaultThresholds.sureAbout,besideSure=defaultBesideSure,allowProfile=false,profileSure=defaultProfileSure,requireAbout=true,seedOffset=0}){
  const thresholds={sure,sureTopic,sureAbout,besideSure,allowProfile,profileSure,requireAbout}
  let convCounter=0
  const runCompose=async(ctx,say,drawn,calls,wires)=>{
    const initSeed=ctx.talk?.seed!==undefined?ctx.talk.seed:
      (hash(((ctx.reading??[]).flatMap(rows=>(rows.sourceOrder??[]).map(o=>o.value)).join(' '))+'#'+(++convCounter))+(Number(seedOffset)||0))%1000003
    const composed=typeof compose==='function'?await compose({
      session:{world:ctx.world,talk:ctx.talk,index:ctx.index},
      say,drawn,labels:config.labels,facts:factsWithPending(ctx.world,calls,wires),seed:initSeed
    }):null
    const reply=typeof composed==='string'?composed:(composed?.text??composed?.reply??'')
    return {reply,composed:typeof composed==='object'?composed:null}
  }
  async function start(ctx){
    if(!ctx.reading?.length||hasCommandOrQuestion(ctx))return {action:'pass'}
    const session={world:ctx.world,talk:ctx.talk,index:ctx.index}
    const {calls,wires,margins}=predictReading(session,ctx.reading,'nothing')
    const sayCall=calls.find(c=>c.type==='tool.dialog-say')
    const rawSay=sayCall?config.dialogSay.validate(sayCall.args,wires):null
    if(rawSay?.topic==='drawing')return {action:'pass'}
    const thresholded=applyThresholds(rawSay,margins,thresholds)
    if(!thresholded.sure){
      return {action:'pass',...(thresholded.doubt?{doubt:thresholded.doubt}:{})}
    }
    const {calls:prepCalls,held:heldFacts}=dedupModuleCalls(calls,wires,ctx,{allowSketch:false,allowFacts:true,allowProfile,thresholds,profileSure})
    if(!calls.some(c=>c.type==='tool.draw-sketch')&&canCloseAtStart(ctx,prepCalls,rawSay,thresholded)){
      const {reply,composed}=await runCompose(ctx,thresholded.say,'nothing',prepCalls,wires)
      if(reply){
        const talk=nextTalkState(ctx.talk,thresholded.say,'nothing',composed,ctx.index+2)
        return {action:'close',calls:prepCalls,reply,say:thresholded.say,talk,
          ...(thresholded.doubt?{doubt:thresholded.doubt}:{})}
      }
    }
    // Never prepare dialog.claim into world before the selected policy runs (avoids "I remember that." overrides).
    return heldFacts.length?{action:'pass',doubt:{facts:heldFacts}}:{action:'pass'}
  }
  async function reply(ctx){
    if(!ctx.reading?.length||ctx.error||ctx.refused)return {action:'pass'}
    // Never append over factual answers.
    if(!ctx.nothing&&!ctx.changed)return {action:'pass'}
    if((ctx.nothing&&ctx.protectedReply)||(ctx.changed&&ctx.question))return {action:'pass'}
    const session={world:ctx.world,talk:ctx.talk,index:ctx.index}
    const drawn=ctx.nothing?'nothing':'changed'
    const {calls,wires,margins}=predictReading(session,ctx.reading,drawn)
    const sayCall=calls.find(c=>c.type==='tool.dialog-say')
    const rawSay=sayCall?config.dialogSay.validate(sayCall.args,wires):null
    const thresholded=applyThresholds(rawSay,margins,thresholds)
    if(!thresholded.sure){
      const doubt=sayCall?{call:sayCall,...(thresholded.doubt??{})}:null
      return {action:'pass',...(doubt?{doubt}:{})}
    }
    if(ctx.changed){
      const actMargin=margins?.act??-Infinity
      const minBeside=Math.max(sure,besideSure)
      if(!socialBesideActs.has(thresholded.say.act)||actMargin<minBeside){
        return {action:'pass'}
      }
    }
    const allowSketch=Boolean(ctx.nothing&&!ctx.protectedReply)
    const preparedHere=(ctx.calls??[]).some(c=>c.origin==='smallTalk')
    const allowFacts=!preparedHere&&!ctx.changed&&!hasCommandOrQuestion(ctx)
    const {calls:extraCalls}=dedupModuleCalls(calls,wires,ctx,{allowSketch,allowFacts,allowProfile,thresholds,profileSure})
    const {reply:wording,composed}=await runCompose(ctx,thresholded.say,drawn,extraCalls,wires)
    if(!wording){
      return {action:'pass'}
    }
    if(requireAbout&&ctx.nothing&&!directTalkActs.has(thresholded.say.act)&&!config.labels.sensitive.has(thresholded.say.topic)&&!composed?.parts?.template&&!extraCalls.length){
      return {action:'pass',doubt:{generic:thresholded.say.act,...(thresholded.doubt??{})}}
    }
    const talk=nextTalkState(ctx.talk,thresholded.say,drawn,composed,ctx.index)
    return {
      action:'reply',
      calls:extraCalls,
      reply:wording,
      replace:Boolean(ctx.nothing&&!ctx.protectedReply),
      say:thresholded.say,
      talk,
      ...(thresholded.doubt?{doubt:thresholded.doubt}:{})
    }
  }
  return {name:'smallTalk',start,reply,thresholds}
}

// Open a fitted smallTalk archive using the shared textVSA strategy (no copy of textVSA code).
// `sure`: how far the chosen act must stand before the next best for smallTalk to answer; below it the page keeps the reply it has.
// `sureTopic`: how far the chosen topic must stand ahead of the next best to emit a topic line (otherwise topic -> other).
// `sureAbout`: how far the chosen about span must stand ahead of the next best to use an {about} template (otherwise general reply).
export async function openSmallTalk({runtime,item,load,shared,labels,axes,chunker,compose=composeReply,reusePrefix=false,trace,
  sure=defaultThresholds.sure,sureTopic=defaultThresholds.sureTopic,sureAbout=defaultThresholds.sureAbout,
  besideSure=defaultBesideSure,allowProfile=false,profileSure=defaultProfileSure,requireAbout=true,seedOffset=0}={}){
  const config=await talkMenu(labels,axes)
  const talkItem=item??{name:'smallTalk',mode:'textVSA',variant:'twice',dataset:config.dataset}
  let seen=null
  const {model}=await createStrategy({
    runtime:{host:config},
    item:{...talkItem,mode:'textVSA',variant:talkItem.variant??'twice'},
    load,
    shared,
    config,
    reusePrefix,
    trace:Object.assign(x=>{seen=x;trace?.(x)},trace?.snapshot?{snapshot:trace.snapshot}:{},trace?.inspect?{inspect:trace.inspect}:{})
  })
  const saySlots=config.slots[config.ops.indexOf('tool.dialog-say')]
  const actSlot=saySlots.indexOf('act')
  const topicSlot=saySlots.indexOf('topic')
  const aboutSlot=saySlots.indexOf('about')
  const factSlots=config.slots[config.ops.indexOf('tool.frame-set')]
  const factFieldSlot=factSlots.indexOf('field')
  const factValueSlot=factSlots.indexOf('value')
  const profileSlots=config.slots[config.ops.indexOf('tool.profile-infer')]
  const profileAxisSlot=profileSlots.indexOf('axis')
  const profileScoreSlot=profileSlots.indexOf('score')
  const marginOf=slot=>{
    const vals=Object.values(seen?.scores?.[slot]??{}).sort((a,b)=>b-a)
    if(!vals.length)return -Infinity
    return vals.length>1?vals[0]-vals[1]:Infinity
  }
  const sayMargins=()=>({act:marginOf(actSlot),topic:marginOf(topicSlot),about:marginOf(aboutSlot)})
  const factMargins=()=>({field:marginOf(factFieldSlot),value:marginOf(factValueSlot)})
  const profileMargins=()=>({axis:marginOf(profileAxisSlot),score:marginOf(profileScoreSlot)})
  function decodeEncoded(encoded){
    const choose=model.begin(),calls=[],steps=[]
    let last=null,margins=null
    for(let k=1;k<=config.limit;k++){
      const raw=choose(encoded.enc)
      if(!raw)break
      const next=normalizeTalkCall(raw)
      if(sameCall(next,last))break
      const callMargins=next.type==='tool.frame-set'?factMargins():next.type==='tool.profile-infer'?profileMargins():null
      calls.push({...next,origin:'smallTalk',...(callMargins?{margins:callMargins}:{})})
      steps.push({step:k,call:next})
      encoded.enc.add(talkCallWires(k,next))
      last=next
      if(next.type==='tool.dialog-say'){margins=sayMargins();break}
    }
    return {calls,steps,margins,...encoded}
  }
  function predict(session,message,drawn='nothing'){
    return decodeEncoded(encodeTalkTurn(config,session,message,drawn,chunker))
  }
  function predictReading(session,reading,drawn='nothing'){
    return decodeEncoded(encodeTalkReading(config,session,reading,drawn))
  }
  const thresholds={sure,sureTopic,sureAbout,besideSure,allowProfile,profileSure,requireAbout}
  const mod=smallTalkModule({config,predictReading,compose,sure,sureTopic,sureAbout,besideSure,allowProfile,profileSure,requireAbout,seedOffset})
  async function talk(session,message,drawn='nothing'){
    if(!runtime?.host?.smallTalk){
      return {enabled:false,session,calls:[],receipts:[],observations:[],say:null,reply:'',response:'',changed:false,origin:'smallTalk'}
    }
    if(!drawnValues.includes(drawn))throw Error('Invalid drawn status '+drawn)
    const encoded=encodeTalkTurn(config,session,message,drawn,chunker)
    const choose=model.begin()
    let current=session,changed=false,say=null,reply='',last=null,doubt=null
    const calls=[],receipts=[],observations=[]
    for(let k=1;k<=config.limit;k++){
      const raw=choose(encoded.enc)
      if(!raw)break
      const next=normalizeTalkCall(raw)
      if(sameCall(next,last))break
      if(next.type==='tool.draw-sketch'&&drawn!=='nothing')throw Error('draw-sketch is forbidden unless drawn is nothing')
      const tagged={...next,origin:'smallTalk'}
      if(next.type==='tool.dialog-say'){
        const rawSay=config.dialogSay.validate(next.args,encoded.wires)
        const checked=applyThresholds(rawSay,sayMargins(),thresholds)
        if(!checked.sure){
          doubt={call:next,...checked.doubt}
          break
        }
        doubt=checked.doubt
        say=checked.say
        calls.push(tagged)
        last=next
        const composed=typeof compose==='function'?await compose({session:current,say,drawn,labels:config.labels,facts:worldView(current?.world??emptyWorld()).facts}):null
        reply=typeof composed==='string'?composed:(composed?.text??composed?.reply??'')
        const wires=talkCallWires(k,next)
        observations.push(...wires)
        receipts.push({...record(k,next.type,wires),origin:'smallTalk',say})
        current=advanceTalkState(current,say,drawn,typeof composed==='object'?composed:null,current?.index)
        encoded.enc.add(wires)
        break
      }
      if(next.type==='tool.frame-set'){
        const lit=encoded.wires.find(w=>w.id===next.args.value&&w.type==='vm.value')
        const val=lit?get(lit,'text'):null
        const old=worldView(current?.world??emptyWorld()).facts.get(JSON.stringify(['user',next.args.field.slice(6)]))
        if(old?.positive&&val!=null&&lower(old.value)===lower(val)){last=next;continue}
      }
      calls.push(tagged)
      last=next
      // Execute frame-set, profile-infer and draw-sketch through the ordinary tools with their validation.
      const res=await executeOrdinaryCall(runtime,current,encoded.reading,next,encoded.wires)
      if(res.error||res.receipts?.some(r=>r.issue)){
        const issue=res.error??res.receipts.find(r=>r.issue)?.issue??'Rejected by tool'
        const rej=talkCallWires(k,next,issue)
        observations.push(...rej)
        receipts.push({...record(k,next.type,rej),origin:'smallTalk'})
        encoded.enc.add(rej)
      }else{
        current=res.session
        if(res.changed)changed=true
        const wires=talkCallWires(k,next)
        observations.push(...(res.observations??wires))
        receipts.push(...(res.receipts??[record(k,next.type,wires)]).map(r=>({...r,origin:'smallTalk'})))
        encoded.enc.add(wires)
      }
    }
    return {enabled:true,session:current,calls,receipts,observations,say,reply,response:reply,changed,doubt,origin:'smallTalk'}
  }
  return {name:'smallTalk',config,model,predict,predictReading,talk,start:mod.start,reply:mod.reply,thresholds}
}
