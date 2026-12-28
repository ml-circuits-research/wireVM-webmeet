// smallTalk: second small textVSA policy over its own menu and conversation state wires
// (sop-llm-dataset, batch smalltalk181, briefs/contract.md). Reuses models/textVSA and models/common/network.mjs with no copy.
import {wire,str,atom,ref,get,handle} from '../../wireVMTools/common/wires.mjs'
import {compileMenu,argumentWidth} from '../../wireVMTools/common/policy-contract.mjs'
import {chunkCandidates} from '../../wireVMTools/common/chunker-input.mjs'
import {emptyWorld,view as worldView} from '../../wireVMTools/profiling/facts.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {record,rejection} from '../../wireVMTools/common/receipts.mjs'
import {encodeCircuit} from '../common/encoder.mjs'
import {chunkReading} from '../common/chunker-reading.mjs'
import {createStrategy} from './inference.mjs'

export const smallTalkVersion='smalltalk-v2'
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
// wireVMTools/profiling/facts.mjs, topic/last question/last act/last move, did, and turns since drawing.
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
  const waitingField=session?.world?.waiting?.[0]==='user'?session.world.waiting[2]:null
  const askedField=t.lastField??waitingField
  const sinceDraw=Math.min(Math.max(0,Number(t.sinceDraw??0)|0),10)
  const slots=[atom('did',drawn),atom('sinceDraw',sinceDraw)]
  if(t.topic&&labels.topic.includes(t.topic))slots.push(ref('topic','topic.'+t.topic))
  if(t.lastAct&&labels.act.includes(t.lastAct))slots.push(ref('lastAct','act.'+t.lastAct))
  if(t.lastMove&&labels.move.includes(t.lastMove))slots.push(ref('lastMove','move.'+t.lastMove))
  if(askedField&&labels.field.includes(askedField))slots.push(ref('askedField','field.'+askedField))
  if(typeof t.lastQuestion==='string'&&t.lastQuestion.trim())slots.push(str('lastQuestion',t.lastQuestion.trim()))
  wires.push(wire('talk.context','talk.state',...slots))
  return wires
}

// Divide the visitor's message with syntacticChunker's words (no syntax reader) and emit vm.value spans.
export function talkInputWires(message,chunker,index=0){
  const text=String(message??'')
  const chunked=chunker.read(text)
  const reading=chunkReading(text,chunked)
  const offered=reading.length?chunkCandidates(reading,chunkerConfig):new Map((chunked.words??[]).map(w=>[w,new Set(['user'])]))
  const user=wire('user','channel.turn',atom('speaker','user'),atom('listener','assistant'),atom('index',index))
  const wires=[user]
  for(const value of offered.keys()){
    wires.push(wire('literal.'+handle(value),'vm.value',str('text',value),ref('source','user')))
  }
  const order=reading.length
    ?reading.flatMap(rows=>(rows.sourceOrder??[]).map((o,k)=>[String(o.value),!k||!!o.boundary]))
    :(chunked.words??[]).map((w,k)=>[String(w),k===0])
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

function advanceTalkState(session,say,drawn,composed){
  const prev=session?.talk??{}
  const cs=composed?.state??{}
  const sinceDraw=drawn==='changed'?0:(Number(prev.sinceDraw??0)|0)+1
  return {
    ...session,
    talk:{
      topic:say.topic,
      lastAct:say.act,
      lastMove:say.move,
      lastField:say.move==='ask'?say.field:null,
      lastQuestion:cs.lastQuestion??composed?.question??(say.move==='ask'?say.field:null),
      sinceDraw,
      said:cs.said??prev.said??[],
      turn:cs.turn??((Number(prev.turn??0)|0)+1),
      questionStreak:cs.questionStreak??prev.questionStreak??0,
      lastFactUse:cs.lastFactUse!==undefined?cs.lastFactUse:(prev.lastFactUse??null),
      seed:cs.seed??prev.seed??0
    }
  }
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

// Open a fitted smallTalk archive using the shared textVSA strategy (no copy of textVSA code).
// `sure`: how far the chosen act must stand before the next best for smallTalk to answer; below it the page keeps the reply it has.
// Measured on 28 December 2026 with the fit talk-b, 320 messages not judged before: above 0.112, two messages in five, the act is that of
// the labels in 83%, and blind judges prefer smallTalk 205 times and today's reply 73 times. Over all messages: 147 to 114.
export async function openSmallTalk({runtime,item,load,shared,labels,axes,chunker,compose,reusePrefix=false,trace,sure=.112}={}){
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
  const actSlot=config.slots[config.ops.indexOf('tool.dialog-say')].indexOf('act')
  const ahead=()=>{const [first,second=-Infinity]=Object.values(seen.scores[actSlot]).sort((a,b)=>b-a);return first-second}
  function predict(session,message,drawn='nothing'){
    const encoded=encodeTalkTurn(config,session,message,drawn,chunker)
    const choose=model.begin(),calls=[],steps=[]
    let last=null
    for(let k=1;k<=config.limit;k++){
      const raw=choose(encoded.enc)
      if(!raw)break
      const next=normalizeTalkCall(raw)
      if(sameCall(next,last))break
      calls.push({...next,origin:'smallTalk'})
      steps.push({step:k,call:next})
      encoded.enc.add(talkCallWires(k,next))
      last=next
      if(next.type==='tool.dialog-say')break
    }
    return {calls,steps,...encoded}
  }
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
      if(next.type==='tool.dialog-say'&&ahead()<sure){
        doubt={call:next,ahead:ahead(),sure}
        break
      }
      calls.push(tagged)
      last=next
      if(next.type==='tool.dialog-say'){
        say=config.dialogSay.validate(next.args,encoded.wires)
        const composed=typeof compose==='function'?await compose({session:current,say,drawn,labels:config.labels,facts:worldView(current?.world??emptyWorld()).facts}):null
        reply=typeof composed==='string'?composed:(composed?.text??composed?.reply??'')
        const wires=talkCallWires(k,next)
        observations.push(...wires)
        receipts.push({...record(k,next.type,wires),origin:'smallTalk',say})
        current=advanceTalkState(current,say,drawn,typeof composed==='object'?composed:null)
        encoded.enc.add(wires)
        break
      }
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
  return {config,model,predict,talk}
}
