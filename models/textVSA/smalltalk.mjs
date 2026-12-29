// smallTalk: second small textVSA policy over its own menu and conversation state wires
// (sop-llm-dataset, batch smalltalk181, briefs/contract.md). Reuses models/textVSA and models/common/network.mjs with no copy.
import {wire,str,atom,ref,get,all,handle} from '../../wireVMTools/common/wires.mjs'
import {compileMenu,argumentWidth} from '../../wireVMTools/common/policy-contract.mjs'
import {chunkCandidates} from '../../wireVMTools/common/chunker-input.mjs'
import {chunksOf} from '../../wireVMTools/common/chunks.mjs'
import {emptyWorld,view as worldView,isNumericNameValue} from '../../wireVMTools/profiling/facts.mjs'
import {valueInSameClauseAsSubject} from '../../wireVMTools/profiling/frames.mjs'
import reportBook from '../../wireVMTools/profiling/report-book.mjs'
import {
  emptyReasonState,ensureReasonState,applyReasonScope,applyReasonAssert,
  applyReasonKb,journalToFacts,solveReasonQuery,renderReasoning,loadDefaultCommonsense,getDefaultCommonsense,emptyCommonsense,
  CALC_OPS,computeReasonCalc
} from '../../wireVMTools/misc/reasoning/index.mjs'
import {isFunctionWordQuery,isEntitySelectionQuestion,proofMatchesQuestion,PLURAL_KNOWLEDGE_REFS} from '../../wireVMTools/misc/reasoning/explain.mjs'
import {FIRST_PERSON,SECOND_PERSON,WH_WORDS,COPULA_VERBS} from '../../wireVMTools/common/knowledge-base/grammar.mjs'
import {getActiveKnowledgeBase} from '../../wireVMTools/common/knowledge-base/index.mjs'
import {getCachedWorkingMemory,summarizeWorkingMemory,surfaceWorkingMemoryCover} from '../../wireVMTools/common/working-memory/index.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {record,rejection} from '../../wireVMTools/common/receipts.mjs'
import {composeReply} from '../../wireVMTools/misc/talk.mjs'
import {hash} from '../../wireVMTools/misc/acknowledge.mjs'
import {encodeCircuit} from '../common/encoder.mjs'
import {messageReading,sentenceReadings} from '../common/chunker-reading.mjs'
import {unpack} from '../common/archive.mjs'
import {createStrategy} from './inference.mjs'
import {vsaFactorPerplexity} from './plausibility.mjs'

export const smallTalkVersion='smalltalk-v10'
export const knowledgeSources=Object.freeze([
  'knowledge.language','knowledge.basics','knowledge.general','knowledge.taxonomy',
  'knowledge.places','knowledge.biography','knowledge.art','knowledge.design',
  'knowledge.geometry','knowledge.metadata','knowledge.procedures'
])
export const v9KnowledgeFields=Object.freeze([
  'kb.legs','kb.eats','kb.habitat','kb.sound','kb.baby','kb.population','kb.capital','kb.country','kb.next'
])
export const knowledgeFields=Object.freeze([
  ...v9KnowledgeFields,'kb.currency','kb.other'
])
export const knowledgeDirections=Object.freeze(['direction.out','direction.in','direction.value'])
export const knowledgeMenuOps=Object.freeze(['tool.knowledge-find','tool.knowledge-get'])
export const isKnowledgeOp=type=>type==='tool.knowledge-find'||type==='tool.knowledge-get'
export const reasonRels=Object.freeze([
  'is_a','has_prop','has_part','capable_of','at_loc','made_of','used_for',
  'causes','same_as','antonym_of','implies','before','after','during',
  'until','moves_to','holds_at','sees','told','requires','either_or',
  'more_than','less_than'
])
export const reasonModalities=Object.freeze([
  'pos','neg','must','may','must_not','can','cannot','always','none'
])
export const reasonWeights=Object.freeze([
  'all','most','likely','even','some','rarely','never','explicit_pct'
])
export const reasonScopes=Object.freeze([
  'world','believe','know','temporal','default_rule','none'
])
export const reasonKbDomains=Object.freeze([
  'taxonomy','general','places','basics','none'
])
export const reasonOps=Object.freeze([
  'check','temporal','deontic','alethic','belief','prob','why'
])
export const reasonOutputs=Object.freeze([
  'answer','explain','proof_graph','none'
])
export const reasonCalcOps=CALC_OPS
export const reasonMenuOps=Object.freeze([
  'tool.reason-assert','tool.reason-scope','tool.reason-kb','tool.reason-query','tool.reason-render','tool.reason-calc'
])
export const isReasonOp=type=>typeof type==='string'&&type.startsWith('tool.reason-')
export const defaultThresholds=Object.freeze({sure:.24,sureTopic:.18,sureFact:.10,sureAbout:.15})
export const defaultReasonSure=0.03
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
  'talk.act','talk.topic','talk.tone','talk.move','talk.kind','talk.fact','talk.state','talk.none',
  'reason.rel','reason.modality','reason.weight','reason.scope','reason.kb','reason.op','reason.output','reason.calc.op','reason.verdict',
  'knowledge.source','knowledge.field','frames.direction','knowledge.batch',
  'tool.frame-set','tool.frame-lookup','tool.frame-confirm','tool.profile-infer','tool.draw-sketch','tool.dialog-say',
  'tool.reason-assert','tool.reason-scope','tool.reason-kb','tool.reason-query','tool.reason-render','tool.reason-calc',
  'tool.knowledge-find','tool.knowledge-get',
  'vm.result','host.rejection'
])
const v9BaseClasses=Object.freeze(baseClasses.filter(c=>c!=='talk.none'))
const menuOps=Object.freeze([
  'tool.frame-set','tool.frame-lookup','tool.frame-confirm','tool.profile-infer','tool.draw-sketch','tool.dialog-say',
  ...reasonMenuOps,...knowledgeMenuOps
])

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

export async function talkMenu(rawLabels,rawAxes,{positions=4096,bins=16384,dim=1024,limit=12,inferredSummary=false}={}){
  const labels=normalizeLabels(rawLabels),axes=normalizeAxes(rawAxes)
  const constants=[
    wire('party.user','dialog.subject',str('key','user'),str('category','person')),
    wire('party.assistant','dialog.subject',str('key','assistant'),str('category','person')),
    wire('arg.none','talk.none',str('name','none')),
    ...labels.field.map(f=>wire('field.'+f,'dialog.predicate',str('name',f))),
    ...axes.map(a=>wire('axis.'+a.id,'profile.axis',str('key',a.id),str('group',a.group))),
    ...scores.map(n=>wire('score.'+n,'profile.score',atom('value',n))),
    ...labels.act.map(a=>wire('act.'+a,'talk.act',str('name',a))),
    ...labels.topic.map(t=>wire('topic.'+t,'talk.topic',str('name',t),...labels.sensitive.has(t)?[atom('sensitive','true')]:[])),
    ...labels.tone.map(o=>wire('tone.'+o,'talk.tone',str('name',o))),
    ...labels.move.map(m=>wire('move.'+m,'talk.move',str('name',m))),
    ...labels.kind.map(k=>wire('kind.'+k,'talk.kind',str('name',k))),
    ...reasonRels.map(v=>wire('rel.'+v,'reason.rel',str('name',v))),
    ...reasonModalities.map(v=>wire('mod.'+v,'reason.modality',str('name',v))),
    ...reasonWeights.map(v=>wire('wt.'+v,'reason.weight',str('name',v))),
    ...reasonScopes.map(v=>wire('scope.'+v,'reason.scope',str('name',v))),
    ...reasonKbDomains.map(v=>wire('kbdom.'+v,'reason.kb',str('name',v))),
    ...reasonOps.map(v=>wire('rop.'+v,'reason.op',str('name',v))),
    ...reasonOutputs.map(v=>wire('rout.'+v,'reason.output',str('name',v))),
    ...reasonCalcOps.map(v=>wire('calcop.'+v,'reason.calc.op',str('name',v))),
    ...knowledgeSources.map(v=>wire(v,'knowledge.source',str('name',v.slice(10)))),
    ...knowledgeFields.map(v=>wire(v,'knowledge.field',str('name',v.slice(3)))),
    ...knowledgeDirections.map(v=>wire(v,'frames.direction',str('name',v.slice(10))))
  ]
  const menuClasses=inferredSummary?[...baseClasses,'inferred.summary']:[...baseClasses]
  const refSlot=to=>({kind:['ref'],to:[to],required:['true']})
  const optRefSlot=to=>({kind:['ref'],to:[to==='vm.value'?'talk.opt.value':'talk.opt.predicate'],required:['true']})
  const bases=Object.fromEntries(menuClasses.filter(Boolean).map(t=>[t,[t]]))
  bases['vm.value']=['vm.value','talk.opt.value']
  bases['dialog.predicate']=['dialog.predicate','talk.opt.predicate']
  bases['talk.none']=['talk.none','talk.opt.value','talk.opt.predicate']
  const profile={
    fields:{
      'tool.frame-set':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate'),value:refSlot('vm.value'),role:optRefSlot('vm.value')},
      'tool.frame-lookup':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate'),role:optRefSlot('vm.value')},
      'tool.frame-confirm':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate'),value:refSlot('vm.value'),role:optRefSlot('vm.value')},
      'tool.profile-infer':{axis:refSlot('profile.axis'),score:refSlot('profile.score')},
      'tool.draw-sketch':{subject:refSlot('vm.value')},
      'tool.dialog-say':{
        act:refSlot('talk.act'),topic:refSlot('talk.topic'),tone:refSlot('talk.tone'),
        move:refSlot('talk.move'),field:optRefSlot('dialog.predicate'),kind:refSlot('talk.kind'),about:optRefSlot('vm.value')
      },
      'tool.reason-assert':{
        rel:refSlot('reason.rel'),polarity:refSlot('reason.modality'),weight:refSlot('reason.weight'),
        subject:refSlot('vm.value'),object:refSlot('vm.value'),prop:optRefSlot('vm.value')
      },
      'tool.reason-scope':{
        mode:refSlot('reason.scope'),agent:optRefSlot('vm.value'),anchor:optRefSlot('vm.value')
      },
      'tool.reason-kb':{
        domain:refSlot('reason.kb'),subject:refSlot('vm.value'),rel:refSlot('reason.rel')
      },
      'tool.reason-query':{
        op:refSlot('reason.op'),rel:refSlot('reason.rel'),subject:refSlot('vm.value'),object:optRefSlot('vm.value'),prop:optRefSlot('vm.value')
      },
      'tool.reason-render':{
        format:refSlot('reason.output'),verdict:refSlot('reason.verdict'),focus:optRefSlot('vm.value')
      },
      'tool.reason-calc':{
        op:refSlot('reason.calc.op'),a:refSlot('vm.value'),b:refSlot('vm.value')
      },
      'tool.knowledge-find':{
        query:refSlot('vm.value'),source:refSlot('knowledge.source')
      },
      'tool.knowledge-get':{
        batch:refSlot('knowledge.batch'),field:refSlot('knowledge.field'),direction:refSlot('frames.direction')
      }
    },
    bases
  }
  const optional={
    'tool.frame-set':['role'],
    'tool.frame-lookup':['role'],
    'tool.frame-confirm':['role'],
    'tool.dialog-say':['field','about'],
    'tool.reason-assert':['prop'],
    'tool.reason-scope':['agent','anchor'],
    'tool.reason-query':['object','prop'],
    'tool.reason-render':['focus']
  }
  const compiled=compileMenu({bins,dim,positions,limit,classes:menuClasses,public:constants},[...menuOps],profile)
  const dataset=await sha256({
    version:smallTalkVersion,ops:compiled.ops,slots:compiled.slots,classes:compiled.classes,
    public:compiled.public,optional,positions,dim,bins,limit,...(inferredSummary?{inferredSummary:true}:{})
  })
  return {...compiled,dataset,talk:true,hasArgNone:true,...(inferredSummary?{inferredSummary:true}:{}),optional,labels,axes,dialogSay:dialogSayContract(rawLabels)}
}

export async function legacyV9TalkMenu(rawLabels,rawAxes,{positions=4096,bins=16384,dim=1024,limit=12}={}){
  const labels=normalizeLabels(rawLabels),axes=normalizeAxes(rawAxes)
  const constants=[
    wire('party.user','dialog.subject',str('key','user'),str('category','person')),
    wire('party.assistant','dialog.subject',str('key','assistant'),str('category','person')),
    ...labels.field.map(f=>wire('field.'+f,'dialog.predicate',str('name',f))),
    ...axes.map(a=>wire('axis.'+a.id,'profile.axis',str('key',a.id),str('group',a.group))),
    ...scores.map(n=>wire('score.'+n,'profile.score',atom('value',n))),
    ...labels.act.map(a=>wire('act.'+a,'talk.act',str('name',a))),
    ...labels.topic.map(t=>wire('topic.'+t,'talk.topic',str('name',t),...labels.sensitive.has(t)?[atom('sensitive','true')]:[])),
    ...labels.tone.map(o=>wire('tone.'+o,'talk.tone',str('name',o))),
    ...labels.move.map(m=>wire('move.'+m,'talk.move',str('name',m))),
    ...labels.kind.map(k=>wire('kind.'+k,'talk.kind',str('name',k))),
    ...reasonRels.map(v=>wire('rel.'+v,'reason.rel',str('name',v))),
    ...reasonModalities.map(v=>wire('mod.'+v,'reason.modality',str('name',v))),
    ...reasonWeights.map(v=>wire('wt.'+v,'reason.weight',str('name',v))),
    ...reasonScopes.map(v=>wire('scope.'+v,'reason.scope',str('name',v))),
    ...reasonKbDomains.map(v=>wire('kbdom.'+v,'reason.kb',str('name',v))),
    ...reasonOps.map(v=>wire('rop.'+v,'reason.op',str('name',v))),
    ...reasonOutputs.map(v=>wire('rout.'+v,'reason.output',str('name',v))),
    ...reasonCalcOps.map(v=>wire('calcop.'+v,'reason.calc.op',str('name',v))),
    ...knowledgeSources.map(v=>wire(v,'knowledge.source',str('name',v.slice(10)))),
    ...v9KnowledgeFields.map(v=>wire(v,'knowledge.field',str('name',v.slice(3)))),
    ...knowledgeDirections.map(v=>wire(v,'frames.direction',str('name',v.slice(10))))
  ]
  const refSlot=to=>({kind:['ref'],to:[to],required:['true']})
  const profile={
    fields:{
      'tool.frame-set':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate'),value:refSlot('vm.value'),role:refSlot('vm.value')},
      'tool.frame-lookup':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate'),role:refSlot('vm.value')},
      'tool.frame-confirm':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate'),value:refSlot('vm.value'),role:refSlot('vm.value')},
      'tool.profile-infer':{axis:refSlot('profile.axis'),score:refSlot('profile.score')},
      'tool.draw-sketch':{subject:refSlot('vm.value')},
      'tool.dialog-say':{
        act:refSlot('talk.act'),topic:refSlot('talk.topic'),tone:refSlot('talk.tone'),
        move:refSlot('talk.move'),field:refSlot('dialog.predicate'),kind:refSlot('talk.kind'),about:refSlot('vm.value')
      },
      'tool.reason-assert':{
        rel:refSlot('reason.rel'),polarity:refSlot('reason.modality'),weight:refSlot('reason.weight'),
        subject:refSlot('vm.value'),object:refSlot('vm.value'),prop:refSlot('vm.value')
      },
      'tool.reason-scope':{
        mode:refSlot('reason.scope'),agent:refSlot('vm.value'),anchor:refSlot('vm.value')
      },
      'tool.reason-kb':{
        domain:refSlot('reason.kb'),subject:refSlot('vm.value'),rel:refSlot('reason.rel')
      },
      'tool.reason-query':{
        op:refSlot('reason.op'),rel:refSlot('reason.rel'),subject:refSlot('vm.value'),object:refSlot('vm.value'),prop:refSlot('vm.value')
      },
      'tool.reason-render':{
        format:refSlot('reason.output'),verdict:refSlot('reason.verdict'),focus:refSlot('vm.value')
      },
      'tool.reason-calc':{
        op:refSlot('reason.calc.op'),a:refSlot('vm.value'),b:refSlot('vm.value')
      },
      'tool.knowledge-find':{
        query:refSlot('vm.value'),source:refSlot('knowledge.source')
      },
      'tool.knowledge-get':{
        batch:refSlot('knowledge.batch'),field:refSlot('knowledge.field'),direction:refSlot('frames.direction')
      }
    },
    bases:Object.fromEntries(v9BaseClasses.filter(Boolean).map(t=>[t,[t]]))
  }
  const optional={
    'tool.frame-set':['role'],
    'tool.frame-lookup':['role'],
    'tool.frame-confirm':['role'],
    'tool.dialog-say':['about'],
    'tool.reason-assert':['prop'],
    'tool.reason-scope':['agent','anchor'],
    'tool.reason-query':['object','prop'],
    'tool.reason-render':['focus']
  }
  const compiled=compileMenu({bins,dim,positions,limit,classes:[...v9BaseClasses],public:constants},[...menuOps],profile)
  const dataset=await sha256({
    version:'smalltalk-v9',ops:compiled.ops,slots:compiled.slots,classes:compiled.classes,
    public:compiled.public,optional,positions,dim,bins,limit
  })
  return {...compiled,dataset,talk:true,hasArgNone:false,optional,labels,axes,dialogSay:dialogSayContract(rawLabels)}
}

// Check whether any nominal span in a reading matches a live scene.objects node label.
export function mentionsLiveBoardNode(reading,scene){
  const objs=scene?.objects??[]
  if(!Array.isArray(objs)||!objs.length||!Array.isArray(reading)||!reading.length)return false
  const labels=new Set(objs.map(o=>lower(o?.label??o?.name??'')).filter(Boolean))
  if(!labels.size)return false
  for(const rows of reading){
    const list=rows?.chunks??(rows?.sourceOrder?.length?chunksOf(rows,undefined,{near:true}):[])
    for(const c of list){
      if(c?.kind!=='nominal')continue
      const txt=lower(c.text??'')
      if(txt&&labels.has(txt))return true
    }
    for(const o of (rows?.sourceOrder??[])){
      const v=lower(o?.value??'')
      if(v&&labels.has(v))return true
    }
  }
  return false
}

// State wires seen by smallTalk (never the drawing): known and unknown visitor facts from
// wireVMTools/profiling/facts.mjs, topic/askedQuestion/askedField/lastAct/lastMove, did, turns since drawing,
// mentionsBoardNode, and premiseCount.
export function talkStateWires(session,drawn,rawLabels,{mentionsBoardNode=false,reading=null,scene=null,legacy=false,turnInvariant=false}={}){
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
  if(!legacy&&Array.isArray(session?.world?.entities)){
    for(const [key,parent,roleName] of session.world.entities){
      if(parent!=='user'||!roleName)continue
      for(const f of labels.field){
        const known=facts.get(JSON.stringify([key,f]))
        if(known?.positive){
          wires.push(wire('talk.entity.'+key+'.'+f,'talk.fact',ref('subject','party.user'),ref('field','field.'+f),atom('status','known'),str('role',roleName),str('value',known.value)))
        }
      }
    }
  }
  const t=session?.talk??{}
  const curIdx=session?.turnIndex??session?.index??0
  const freshQuestion=t.askedTurn===undefined||t.askedTurn===curIdx||t.askedTurn===curIdx-2
  const waitingField=session?.world?.waiting?.[0]==='user'?session.world.waiting[2]:null
  const askedField=(freshQuestion?t.lastField:null)??waitingField
  const hasQuestion=Boolean((freshQuestion&&(t.askedQuestion||(typeof t.lastQuestion==='string'&&t.lastQuestion.includes('?'))||askedField))||waitingField)
  const sinceDraw=turnInvariant?0:Math.min(Math.max(0,Number(t.sinceDraw??0)|0),10)
  const assistantName=facts.get(JSON.stringify(['assistant','name']))
  const boardHit=Boolean(mentionsBoardNode||(reading&&scene&&mentionsLiveBoardNode(reading,scene)))
  const rs=ensureReasonState(session?.world)
  const premiseCount=Math.min(Math.max(0,rs.premises.length),12)
  const kf=session?.knowledgeFocus??null
  const hasKf=Boolean(kf?.term)
  const slots=[
    atom('did',drawn),
    atom('sinceDraw',sinceDraw),
    atom('askedQuestion',hasQuestion?'yes':'no'),
    atom('mentionsBoardNode',boardHit?'yes':'no'),
    atom('premiseCount',String(premiseCount)),
    atom('hasKnowledgeFocus',hasKf?'yes':'no'),
    ...(assistantName?.positive?[atom('assistantNamed','yes')]:[])
  ]
  if(t.topic&&labels.topic.includes(t.topic))slots.push(ref('topic','topic.'+t.topic))
  if(t.lastAct&&labels.act.includes(t.lastAct))slots.push(ref('lastAct','act.'+t.lastAct))
  if(t.lastMove&&labels.move.includes(t.lastMove))slots.push(ref('lastMove','move.'+t.lastMove))
  if(askedField&&labels.field.includes(askedField))slots.push(ref('askedField','field.'+askedField))
  if(!legacy&&kf?.field&&knowledgeFields.includes(kf.field))slots.push(ref('lastKbField',kf.field))
  if(!legacy&&kf?.source&&knowledgeSources.includes(kf.source))slots.push(ref('lastKbSource',kf.source))
  wires.push(wire('talk.context','talk.state',...slots))
  // Callable conversational register wires (Opus Type B & E): exposed as vm.value pointers so the
  // learned policy selects prior entities directly without raw-text rules.
  if(kf?.term){
    wires.push(wire('register.kf.term','vm.value',str('text',String(kf.term)),ref('source','talk.context'),str('register','talk.register')))
  }
  const lastReasonSubj=String(rs.lastSubject??'').trim()
  if(lastReasonSubj&&lower(lastReasonSubj)!==lower(kf?.term??'')){
    wires.push(wire('register.reason.subject','vm.value',str('text',lastReasonSubj),ref('source','talk.context'),str('register','talk.register')))
  }
  if(!legacy&&Array.isArray(rs.premises)&&rs.premises.length){
    const seenPrev=new Set([lower(kf?.term??''),lower(lastReasonSubj)].filter(Boolean))
    let pCount=0
    for(let i=rs.premises.length-1;i>=0&&pCount<2;i--){
      const ps=String(rs.premises[i]?.rawSubject??rs.premises[i]?.subject??'').trim()
      const pLow=lower(ps)
      if(!pLow||seenPrev.has(pLow))continue
      seenPrev.add(pLow)
      wires.push(wire('register.reason.prev'+pCount,'vm.value',str('text',ps),ref('source','talk.context'),str('register','talk.register')))
      pCount++
    }
  }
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
  const reading=messageReading(text,chunked)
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
  const isAbsent=v=>v===undefined||v===null||v===''||v==='arg.none'
  if(call.type==='tool.dialog-say'){
    const args={act:call.args.act,topic:call.args.topic,tone:call.args.tone,move:call.args.move}
    if(args.move==='move.ask'&&!isAbsent(call.args.field))args.field=call.args.field
    else if(args.move==='move.ask')args.move='move.none'
    if(!isAbsent(call.args.kind)){
      args.kind=call.args.kind
      if(args.kind!=='kind.none'&&!isAbsent(call.args.about))args.about=call.args.about
      else if(args.kind!=='kind.none'&&isAbsent(call.args.about))args.kind='kind.none'
    }else{
      args.kind='kind.none'
    }
    return {type:call.type,args}
  }
  const args={}
  for(const [k,v] of Object.entries(call.args??{})){
    if(!isAbsent(v))args[k]=v
  }
  return {type:call.type,args}
}

export function talkCallWires(stepNumber,call,rejectedIssue,outcome){
  const id='t'+stepNumber
  if(rejectedIssue){
    return [rejection(stepNumber,call,rejectedIssue,'failed')]
  }
  const clean=normalizeTalkCall(call)
  const callWire=wire(id,clean.type,...Object.entries(clean.args).map(([k,v])=>ref(k,v)))
  const status=outcome?.status??'answer'
  const resultWire=wire('r'+stepNumber,'vm.result',ref('by',id),atom('status',status))
  if(clean.type==='tool.reason-query'){
    const verdictStatus=outcome?.verdict??'unknown'
    const verdictWire=wire('verdict.'+stepNumber,'reason.verdict',ref('by',id),atom('status',verdictStatus))
    return [callWire,resultWire,verdictWire]
  }
  if(clean.type==='tool.knowledge-find'){
    const batchSlots=[ref('by',id),...(outcome?.total!==undefined?[atom('total',String(outcome.total))]:[])]
    const batchWire=wire('batch.'+id,'knowledge.batch',...batchSlots)
    return [callWire,resultWire,batchWire]
  }
  return [callWire,resultWire]
}

// Target vector for packing smallTalk training rows:
// In v10 (hasArgNone: true), omitted optional slots are explicitly supervised with arg.none so the VSA
// pointer decoder learns to emit absence rather than forcing a bogus vm.value wire.
// In legacy v9 menus, omitted optional slots remain -1.
export function talkTarget(config,enc,call){
  const width=argumentWidth(config),step=enc.features.length-1
  const result=[step,0,...Array(width).fill(-1)]
  if(!call)return result
  const op=config.ops.indexOf(call.type)
  if(op<=0)throw Error('Unknown smallTalk op '+call.type)
  result[1]=op
  const hasArgNone=Boolean(config.hasArgNone)
  const noneAt=hasArgNone?enc.handles.indexOf('arg.none'):-1
  if(hasArgNone&&(noneAt<0||noneAt>=enc.handles.length-1))throw Error('Missing arg.none handle in smallTalk v10 menu')
  const isSay=call.type==='tool.dialog-say'
  const skipField=isSay&&call.args.move!=='move.ask'
  const skipKind=isSay&&!call.args.kind
  const skipAbout=isSay&&(!call.args.kind||call.args.kind==='kind.none'||!call.args.about)
  const optSlots=config.optional?.[call.type]??[]
  for(const [i,key] of config.slots[op].entries()){
    if(skipKind&&key==='kind'){
      if(hasArgNone){
        const kNone=enc.handles.indexOf('kind.none')
        if(kNone>=0&&config.domain[op][i][enc.types[kNone]])result[2+i]=kNone
      }
      continue
    }
    if((skipField&&key==='field')||(skipAbout&&key==='about')){
      if(hasArgNone)result[2+i]=noneAt
      continue
    }
    const id=call.args[key]
    if((id===undefined||id===null||id===''||id==='arg.none')&&optSlots.includes(key)){
      if(hasArgNone)result[2+i]=noneAt
      continue
    }
    const at=enc.handles.indexOf(id)
    if(at<0||at>=enc.handles.length-1||!config.domain[op][i][enc.types[at]])
      throw Error('Unreachable smallTalk pointer '+call.type+'.'+key+'='+String(id))
    result[2+i]=at
  }
  return result
}

function computeTalkTurnInvariant(session,reading,extra={}){
  const rs=ensureReasonState(session?.world)
  const hasRefPronoun=Array.isArray(reading)&&reading.some(rows=>(rows?.sourceOrder??[]).some(o=>{
    if(o?.literal)return false
    const tok=lower(String(o?.value??''))
    return reportBook.knowledgeRef.includes(tok)||PLURAL_KNOWLEDGE_REFS.has(tok)
  }))
  const hasActiveFocus=Boolean(
    rs.premises.length||
    worldView(session?.world??emptyWorld()).facts.size>0||
    (hasRefPronoun&&(session?.knowledgeFocus?.term||rs.lastSubject))
  )
  return Boolean(extra.turnInvariant)&&!hasActiveFocus
}

function encodeTalkInput(config,session,input,drawn,extra={}){
  const turnInvariant=computeTalkTurnInvariant(session,input.reading,extra)
  const rawStateWires=talkStateWires(session,drawn,config.labels,{reading:input.reading,scene:extra.scene??null,mentionsBoardNode:extra.mentionsBoardNode??false,legacy:Boolean(config.legacy),turnInvariant})
  // Guard against state-wire references absent from older menus (e.g. kb.other / kb.currency set by a v10 policy
  // in session.knowledgeFocus when a v9/v8/v6 menu encodes the next turn).
  const publicIds=new Set((config.public??[]).map(w=>w.id))
  const stateIds=new Set(rawStateWires.map(w=>w.id))
  const stateWires=rawStateWires.map(w=>{
    if(!w.slots?.some(([,kind,val])=>kind==='ref'&&!publicIds.has(val)&&!stateIds.has(val)))return w
    return wire(w.id,w.type,...w.slots.filter(([,kind,val])=>kind!=='ref'||publicIds.has(val)||stateIds.has(val)))
  })
  const registerWires=stateWires.filter(w=>w.type==='vm.value')
  const effIndex=turnInvariant?0:(session?.turnIndex??session?.index??0)
  const inputWires=input.reading?.length
    ?input.wires
    :input.wires.map(w=>w.id==='user'&&w.type==='channel.turn'
      ?wire(w.id,w.type,...w.slots.map(([k,t,v])=>k==='index'?atom('index',effIndex):[k,t,v]))
      :w)
  const summary=config?.inferredSummary===true
    ?(()=>{
      const wm=extra.workingMemory??extra.inferred??session?.workingMemory??session?.inferred??getCachedWorkingMemory(session,input.reading)??null
      return wm?summarizeWorkingMemory(wm):[]
    })()
    :[]
  const encodedInputs=summary.length?[...summary,...inputWires]:inputWires
  const enc=encodeCircuit(config,stateWires,encodedInputs)
  enc.message={wires:encodedInputs,words:input.words,pauses:input.pauses,...(summary.length?{summary}:{})}
  enc.disabledOps=drawn==='nothing'?null:new Set(['tool.draw-sketch'])
  return {enc,stateWires,...input,...(summary.length?{summaryWires:summary}:{}),wires:[...registerWires,...inputWires]}
}

export function encodeTalkReading(config,session,reading,drawn,extra={}){
  const turnInvariant=computeTalkTurnInvariant(session,reading,extra)
  const input=talkInputFromReading(reading,turnInvariant?0:(session?.turnIndex??session?.index??0))
  return encodeTalkInput(config,session,input,drawn,extra)
}

export function encodeTalkTurn(config,session,message,drawn,chunker,extra={}){
  const preview=talkInputWires(message,chunker,session?.turnIndex??session?.index??0)
  const turnInvariant=computeTalkTurnInvariant(session,preview.reading,extra)
  const input=turnInvariant&&preview.reading?.length
    ?{...talkInputFromReading(preview.reading,0),chunked:preview.chunked}
    :preview
  return encodeTalkInput(config,session,input,drawn,extra)
}

// Shared step-outcome helper used by BOTH pack-talk.mjs and runtime decodeEncoded()
// so intermediate vm.result / reason.verdict / knowledge.batch wires reflect real KB/WM hits.
export function computeTalkStepOutcome(call,state,{wires=[],reading=null,cs=null,kb=undefined,workingMemory=null,knowledgeFocus=null,knowledgeFacts=[],turn=0,textOfWire=null,checkDeclarative=false,legacyFindOutcome=false}={}){
  if(!call)return {outcome:undefined,reason:state?.reason??null,rejected:null}
  const facts=state?.facts??null
  let reason=state?.reason??null
  const csIdx=cs??emptyCommonsense()
  const readText=typeof textOfWire==='function'?textOfWire:(id=>{
    if(!id)return ''
    const w=wires?.find(x=>x.id===id&&x.type==='vm.value')
    return w?String(get(w,'text')??''):String(id)
  })
  if(call.type==='tool.knowledge-find'){
    if(legacyFindOutcome){
      return {outcome:undefined,reason,rejected:null}
    }
    const rawQ=readText(call.args?.query).trim()
    const qLow=lower(rawQ)
    const resolvedQ=(isKnowledgeAnaphor(qLow)&&(knowledgeFocus?.term||reason?.lastSubject))
      ?String(knowledgeFocus?.term||reason?.lastSubject)
      :rawQ
    const activeKb=kb===undefined?getActiveKnowledgeBase():kb
    const probe=activeKb&&typeof activeKb.probeKnowledgeFind==='function'
      ?activeKb.probeKnowledgeFind(resolvedQ,call.args?.source)
      :null
    if(probe?.known){
      if(probe.total>0){
        return {outcome:{status:'found',total:probe.total},reason,rejected:null}
      }
      return {outcome:{status:'empty',total:0},reason,rejected:null}
    }
    const wm=workingMemory
    if(wm){
      const hitSubj=typeof wm.forSubject==='function'?wm.forSubject(resolvedQ):null
      const publicFacts=(hitSubj?.facts??[]).filter(f=>f?.origin==='public')
      if(publicFacts.length>0){
        return {outcome:{status:'found',total:publicFacts.length},reason,rejected:null}
      }
    }
    return {outcome:{status:'unavailable'},reason,rejected:null}
  }
  if(call.type==='tool.frame-lookup'&&facts){
    const subj=String(call.args?.subject??'party.user').replace(/^party\./,'')
    const fld=String(call.args?.field??'').replace(/^field\./,'')
    const hit=facts.get(JSON.stringify([subj,fld]))
    return {outcome:{status:hit?.positive?'known':'unknown'},reason,rejected:null}
  }
  if(call.type==='tool.reason-scope'&&reason){
    reason=applyReasonScope(reason,{
      mode:call.args.mode,
      agent:call.args.agent?readText(call.args.agent):null,
      anchor:call.args.anchor?readText(call.args.anchor):null
    })
    return {outcome:{status:'answer'},reason,rejected:null}
  }
  if(call.type==='tool.reason-assert'&&reason){
    const subj=readText(call.args.subject),obj=readText(call.args.object)
    if(checkDeclarative&&!isStatedInDeclarativeSentence(reading,subj,obj,call.args.subject)){
      return {outcome:undefined,reason,rejected:'Premise not stated in one declarative sentence'}
    }
    const res=applyReasonAssert(reason,{
      rel:call.args.rel,polarity:call.args.polarity,weight:call.args.weight,
      subject:subj,object:obj,
      ...(call.args.prop?{prop:readText(call.args.prop)}:{})
    },{cs:csIdx,turn})
    reason=res.reason
    const isPronoun=reportBook.knowledgeRef.includes(subj.trim().toLowerCase())
    if(subj&&!isPronoun)reason={...reason,lastSubject:subj}
    return {outcome:{status:res.added?'added':'duplicate'},reason,rejected:null}
  }
  if(call.type==='tool.reason-kb'&&reason){
    const subj=readText(call.args.subject)
    const res=applyReasonKb(reason,{
      domain:call.args.domain,subject:subj,rel:call.args.rel
    },{cs:csIdx})
    reason=res.reason
    const isPronoun=reportBook.knowledgeRef.includes(subj.trim().toLowerCase())
    if(subj&&!isPronoun)reason={...reason,lastSubject:subj}
    return {outcome:{status:res.entry?.count>0?'known':'unknown'},reason,rejected:null}
  }
  if(call.type==='tool.reason-query'&&reason){
    const subj=readText(call.args.subject)
    const res=solveReasonQuery(reason,{
      op:call.args.op,rel:call.args.rel,
      subject:subj,
      object:call.args.object?readText(call.args.object):'',
      ...(call.args.prop?{prop:readText(call.args.prop)}:{})
    },{cs:csIdx,knowledgeFacts})
    const isPronoun=reportBook.knowledgeRef.includes(subj.trim().toLowerCase())
    if(subj&&!isPronoun)reason={...reason,lastSubject:subj}
    return {outcome:{status:res.verdict,verdict:res.verdict},reason,rejected:null}
  }
  return {outcome:undefined,reason,rejected:null}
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
    const subjectKey=call.args.subject?.startsWith('party.')?call.args.subject.slice(6):'user'
    const old=worldView(session?.world??emptyWorld()).facts.get(JSON.stringify([subjectKey,fieldName]))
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

function hasQuestion(ctx){
  const reading=ctx.reading??[],chunks=ctx.chunks??[]
  for(const rows of reading)if((rows.sourceOrder??[]).some(p=>p.ask||p.value==='?'))return true
  for(const list of chunks)for(const c of list){
    if(c.kind==='verb'&&c.form==='interrogative')return true
  }
  return false
}

// True when the turn has no operator symbols and at least one non-interrogative sentence that could carry a fact.
function canExtractFacts(ctx){
  const reading=ctx.reading??[]
  for(const rows of reading)if((rows.sourceOrder??[]).some(p=>p.symbol))return false
  const sents=sentenceReadings(reading)
  if(!sents.length)return true
  return sents.some(sRead=>!hasQuestion({reading:sRead,chunks:sRead.map(r=>r.chunks??[])}))
}

function isStatedInNonQuestionSentence(reading,valueText){
  if(!Array.isArray(reading)||!reading.length)return true
  const sents=sentenceReadings(reading)
  if(!sents.length)return true
  for(const sRead of sents){
    if(hasQuestion({reading:sRead,chunks:sRead.map(r=>r.chunks??[])}))continue
    const stems=sRead.flatMap(rows=>(rows?.sourceOrder??[]).map(o=>lightStem(o.value)))
    if(tokensMatchPhrase(stems,valueText))return true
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

const OCCUPATION_CUE_TOKENS=new Set(['work','works','working','worked','job','profession','occupation','career','employed','trade','living'])
const isKnowledgeAnaphor=tok=>reportBook.knowledgeRef.includes(tok)||PLURAL_KNOWLEDGE_REFS.has(tok)

function hasPersonToken(reading,person){
  if(!Array.isArray(reading)||!reading.length)return true
  const want=person===1?FIRST_PERSON:SECOND_PERSON
  for(const rows of reading){
    for(const o of (rows?.sourceOrder??[])){
      if(o?.literal)continue
      const tok=lower(String(o?.value??'').replaceAll('’',"'"))
      if(want.has(tok))return true
    }
  }
  return false
}

function isOccupationInCommonsense(cs,term){
  const low=String(term??'').trim().toLowerCase()
  if(!low)return false
  const stem=lightStem(low)
  const hasOcc=t=>(cs?.bySubject?.get(t)??[]).some(e=>e.rel==='is_a'&&e.object==='occupation'&&e.polarity>0)
  return hasOcc(low)||(stem!==low&&hasOcc(stem))
}

function isNonOccupationWorkValue(reading,val,cs=null){
  const parts=String(val??'').trim().toLowerCase().split(/\s+/u).filter(Boolean)
  if(!parts.length)return false
  let hasCue=false
  if(Array.isArray(reading)){
    for(const rows of reading){
      for(const o of (rows?.sourceOrder??[])){
        if(o?.literal)continue
        if(OCCUPATION_CUE_TOKENS.has(lower(String(o?.value??'')))){hasCue=true;break}
      }
      if(hasCue)break
    }
  }
  if(hasCue)return false
  if(Array.isArray(reading)){
    const targetLow=parts.join(' ')
    for(const rows of reading){
      const order=rows?.sourceOrder??[]
      for(const c of (rows?.chunks??[])){
        if(c?.kind!=='modifier')continue
        const txt=(c.parts??[]).map(i=>lower(order[i]?.value??'')).join(' ')
        if(txt===targetLow)return true
      }
    }
  }
  // Data-driven occupation taxonomy check from loaded commonsense graph (WordNet 3.1 + k.people.role).
  if(cs?.byObject?.has('occupation')){
    const phrase=parts.join(' ')
    const head=parts.at(-1)
    return !isOccupationInCommonsense(cs,phrase)&&!isOccupationInCommonsense(cs,head)
  }
  return false
}

function isPluralInclusiveQuestion(reading){
  if(!Array.isArray(reading)||!reading.length)return false
  for(const rows of reading){
    for(const o of (rows?.sourceOrder??[])){
      if(o?.literal)continue
      const tok=lower(String(o?.value??''))
      if(tok==='we'||tok==='us'||tok==='our'||tok==='ours'||tok==='both')return true
    }
  }
  return false
}
function isUnnamedAssistantWhoQuestion(reading,world){
  if(!Array.isArray(reading)||!reading.length)return false
  const assistantName=worldView(world??emptyWorld()).facts.get(JSON.stringify(['assistant','name']))
  if(assistantName?.positive)return false
  let hasWho=false,hasNameWord=false
  for(const rows of reading){
    for(const o of (rows?.sourceOrder??[])){
      if(o?.literal)continue
      const tok=lower(String(o?.value??''))
      if(tok==='who')hasWho=true
      if(tok==='name'||tok==='called'||tok==='named')hasNameWord=true
    }
  }
  return hasWho&&!hasNameWord
}

function isHandledReasonOp(opName){
  return Boolean(opName&&(isKnowledgeOp(opName)||isReasonOp(opName)||opName==='tool.frame-lookup'||opName==='tool.frame-confirm'))
}

function dedupModuleCalls(calls,wires,ctx,{allowSketch=false,allowFacts=true,allowProfile=false,thresholds,profileSure=defaultProfileSure,cs=null}={}){
  const facts=worldView(ctx.world??emptyWorld()).facts
  const priorCalls=ctx.calls??[]
  const seenFacts=new Set()
  const seenAxes=new Set(priorCalls.filter(c=>c.type==='tool.profile-infer').map(c=>c.args.axis))
  const out=[],held=[]
  for(const call of calls){
    if(call.type==='tool.dialog-say')continue
    if(call.type==='tool.draw-sketch'){
      if(!allowSketch){held.push({type:call.type,reason:'sketch-disallowed'});continue}
      if(thresholds&&call.margins?.subject!==undefined&&call.margins.subject<thresholds.sureAbout){
        held.push({type:call.type,reason:'below-threshold',ahead:{subject:call.margins.subject}})
        continue
      }
      if(!out.some(c=>c.type==='tool.draw-sketch'&&c.args?.subject===call.args?.subject))out.push(call)
      else held.push({type:call.type,reason:'duplicate-in-turn'})
      continue
    }
    if(call.type==='tool.frame-set'){
      if(!allowFacts){held.push({type:call.type,field:call.args.field,reason:'facts-disallowed'});continue}
      if(thresholds&&call.margins){
        const fm=call.margins.field??Infinity,vm=call.margins.value??Infinity
        const needFact=thresholds.sureFact??thresholds.sureTopic
        if(fm<needFact||vm<needFact){
          held.push({type:call.type,field:call.args.field,reason:'below-threshold',ahead:{field:fm,value:vm}})
          continue
        }
      }
      const lit=wires.find(w=>w.id===call.args.value&&w.type==='vm.value')
      const val=lit?get(lit,'text'):null
      if(!val){held.push({type:call.type,field:call.args.field,reason:'empty-value'});continue}
      if(Array.isArray(ctx.reading)&&ctx.reading.length&&!isStatedInNonQuestionSentence(ctx.reading,val)){
        held.push({type:call.type,field:call.args.field,reason:'not-stated-declarative',value:val})
        continue
      }
      const fieldName=call.args.field.slice(6)
      const subjectKey=call.args.subject?.startsWith('party.')?call.args.subject.slice(6):'user'
      if(fieldName==='name'&&isNumericNameValue(val)){
        held.push({type:call.type,field:call.args.field,reason:'numeric-name',value:val})
        continue
      }
      const roleLit=call.args.role?wires.find(w=>w.id===call.args.role&&w.type==='vm.value'):null
      const roleRaw=roleLit?get(roleLit,'text'):''
      if(roleRaw&&Array.isArray(ctx.reading)&&ctx.reading.length&&!valueInSameClauseAsSubject(ctx.reading,{subjectKey,roleName:roleRaw,valueText:val})){
        held.push({type:call.type,field:call.args.field,reason:'cross-clause-subject',value:val})
        continue
      }
      if(fieldName==='work'&&!call.args.role&&subjectKey==='user'&&isNonOccupationWorkValue(ctx.reading,val,cs)){
        held.push({type:call.type,field:call.args.field,reason:'non-occupation-work',value:val})
        continue
      }
      if(!call.args.role){
        const old=facts.get(JSON.stringify([subjectKey,fieldName]))
        if(old?.positive&&lower(old.value)===lower(val)){
          held.push({type:call.type,field:call.args.field,reason:'already-known',value:val})
          continue
        }
      }
      const roleKey=lower(roleRaw)
      const key=subjectKey+(roleKey?':'+roleKey:'')+'.'+fieldName+'='+lower(val)
      if(seenFacts.has(key)){held.push({type:call.type,field:call.args.field,reason:'duplicate-in-turn',value:val});continue}
      seenFacts.add(key)
      out.push(call)
      continue
    }
    if(call.type==='tool.profile-infer'){
      if(!allowFacts||!allowProfile){held.push({type:call.type,axis:call.args.axis,reason:'profile-disallowed'});continue}
      if(call.margins){
        const am=call.margins.axis??-Infinity,sm=call.margins.score??-Infinity
        if(am<(thresholds?.sureTopic??0)||sm<profileSure){
          held.push({type:call.type,axis:call.args.axis,reason:'below-threshold',ahead:{axis:am,score:sm}})
          continue
        }
      }
      if(seenAxes.has(call.args.axis)){held.push({type:call.type,axis:call.args.axis,reason:'duplicate-axis'});continue}
      const scoreNum=Number(call.args.score.slice(6))
      if(ctx.interview?.axes?.[call.args.axis.slice(5)]===scoreNum){held.push({type:call.type,axis:call.args.axis,reason:'unchanged-score'});continue}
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
    const subjectKey=call.args.subject?.startsWith('party.')?call.args.subject.slice(6):'user'
    facts.set(JSON.stringify([subjectKey,field]),{subject:subjectKey,field,value:val,positive:true})
  }
  return facts
}

function lightStem(w){
  const s=String(w??'').toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g,'')
  if(s.length>=5&&s.endsWith('ies'))return s.slice(0,-3)+'y'
  if(s.length>=5&&(s.endsWith('sses')||s.endsWith('shes')||s.endsWith('ches')||s.endsWith('xes')||s.endsWith('zes')))return s.slice(0,-2)
  if(s.length>=4&&s.endsWith('s')&&!s.endsWith('ss'))return s.slice(0,-1)
  return s
}

function tokensMatchPhrase(sentStems,phrase){
  const pTokens=String(phrase??'').trim().toLowerCase().split(/\s+/).map(lightStem).filter(Boolean)
  if(!pTokens.length)return false
  for(let i=0;i<=sentStems.length-pTokens.length;i++){
    let ok=true
    for(let j=0;j<pTokens.length;j++){
      if(sentStems[i+j]!==pTokens[j]){ok=false;break}
    }
    if(ok)return true
  }
  return false
}

// Opus 2B Step 1: validate that a tool.reason-assert premise actually comes from one non-interrogative
// sentence in `reading` containing both subject (or conversational register) and object.
export function isStatedInDeclarativeSentence(reading,subjText,objText,subjId){
  if(!Array.isArray(reading)||!reading.length)return true
  const sents=[]
  for(const rows of reading){
    const order=rows?.sourceOrder??[]
    const chunks=Array.isArray(rows?.chunks)?rows.chunks:[]
    const bySent=new Map()
    for(let i=0;i<order.length;i++){
      const p=order[i]
      const s=p?.sent??0
      if(!bySent.has(s))bySent.set(s,{tokens:[],stems:[],ask:false,indices:new Set()})
      const bucket=bySent.get(s)
      bucket.tokens.push(p)
      bucket.stems.push(lightStem(p.value))
      bucket.indices.add(i)
      if(p.ask||p.value==='?')bucket.ask=true
    }
    for(const c of chunks){
      if(c?.kind==='verb'&&c.form==='interrogative'){
        for(const idx of (c.parts??[])){
          const p=order[idx]
          if(p&&bySent.has(p.sent??0))bySent.get(p.sent??0).ask=true
        }
      }
    }
    for(const b of bySent.values())sents.push(b)
  }
  if(!sents.length)return true
  const subjFromRegister=subjId==='register.reason.subject'
  for(const s of sents){
    if(s.ask)continue
    if(!tokensMatchPhrase(s.stems,objText))continue
    if(subjFromRegister||tokensMatchPhrase(s.stems,subjText))return true
  }
  return false
}

function hasExistentialSubjectQuantifier(reading,rawSubj){
  if(!Array.isArray(reading)||!reading.length||!rawSubj)return false
  const parts=String(rawSubj).trim().toLowerCase().split(/\s+/).filter(Boolean)
  const headLow=parts.at(-1)??''
  const headStem=lightStem(headLow)
  if(!headLow)return false
  for(const rows of reading){
    if(!Array.isArray(rows))continue
    for(const nw of rows){
      if(nw.type!=='syntax.nominal')continue
      const nh=lower(get(nw,'head'))
      const deps=all(nw,'dependent').map(lower)
      const matchesHead=Boolean(nh&&(nh===headLow||lightStem(nh)===headStem))
      const depIdx=deps.findIndex(d=>d===headLow||lightStem(d)===headStem)
      if((matchesHead&&deps.includes('some'))||(depIdx>0&&deps.slice(0,depIdx).includes('some')))return true
    }
  }
  return false
}

function hasLookupSyntax(ctx){
  if(hasQuestion(ctx))return true
  for(const list of (ctx.chunks??[])){
    for(const c of (list??[])){
      if(c?.kind==='verb'&&(c.form==='interrogative'||c.form==='imperative'))return true
    }
  }
  for(const rows of (ctx.reading??[])){
    for(const c of (rows?.chunks??[])){
      if(c?.kind==='verb'&&(c.form==='interrogative'||c.form==='imperative'))return true
    }
  }
  return false
}

// Execute a sequence of tool.reason-* calls against world.reason + commonsense.
// Never reads raw text; resolves vm.value handles only from inputWires (and session.knowledgeFocus for anaphora).
export function executeReasonPlan(world,reasonCalls,inputWires,{cs=emptyCommonsense(),turn=0,mentionsBoardNode='no',sceneEmpty=false,knowledgeFacts=[],knowledgeFocus=null,reading=null,workingMemory=null}={}){
  const baseWorld=world??emptyWorld()
  let reason=ensureReasonState(baseWorld)
  const textOf=id=>{
    if(!id)return ''
    const w=inputWires.find(x=>x.id===id&&x.type==='vm.value')
    return w?String(get(w,'text')??''):String(id)
  }
  const resolveRef=(text,curReason)=>{
    const s=String(text??'').trim()
    if(isKnowledgeAnaphor(lower(s)))return String(knowledgeFocus?.term||curReason?.lastSubject||s)
    return s
  }
  const whOpenTokens=['what','where','which','who']
  const sentList=Array.isArray(reading)?sentenceReadings(reading).filter(Array.isArray):[]
  const targetSent=sentList.length?sentList.findLast(sr=>hasQuestion({reading:sr,chunks:sr.map(r=>r.chunks??[])}))??sentList.at(-1):reading
  const isWhQuestion=Boolean((targetSent??[]).some(rows=>(rows?.sourceOrder??[]).some(o=>whOpenTokens.includes(lower(String(o?.value??''))))))
  const isSelectQuestion=isEntitySelectionQuestion(targetSent)
  const combinedFacts=[...journalToFacts(baseWorld,cs),...(Array.isArray(knowledgeFacts)?knowledgeFacts:[])]
  const executed=[],verdicts=new Map()
  let lastVerdict=null,reply='',drawCalls=[],calcFailed=false
  for(const [idx,call] of reasonCalls.entries()){
    const step=idx+1
    if(call.type==='tool.reason-scope'){
      reason=applyReasonScope(reason,{
        mode:call.args.mode,
        agent:call.args.agent?textOf(call.args.agent):null,
        anchor:call.args.anchor?textOf(call.args.anchor):null
      })
      executed.push({...call,origin:'smallTalk'})
    }else if(call.type==='tool.reason-assert'){
      const rawSubj=textOf(call.args.subject)
      const obj=textOf(call.args.object)
      if(!isStatedInDeclarativeSentence(reading,rawSubj,obj,call.args.subject)){
        executed.push({...call,origin:'smallTalk',added:false,rejected:'not-stated-in-declarative-sentence'})
        continue
      }
      const isPronounSubj=isKnowledgeAnaphor(lower(rawSubj))
      const subj=resolveRef(rawSubj,reason)
      const checkedWeight=call.args.weight==='wt.all'&&hasExistentialSubjectQuantifier(reading,rawSubj)?'wt.some':call.args.weight
      const res=applyReasonAssert(reason,{
        rel:call.args.rel,
        polarity:call.args.polarity,
        weight:checkedWeight,
        subject:subj,
        object:obj,
        ...(call.args.prop?{prop:textOf(call.args.prop)}:{})
      },{cs,turn})
      reason={...res.reason,...(subj&&!isPronounSubj?{lastSubject:subj}:{})}
      executed.push({...call,origin:'smallTalk',added:res.added,duplicate:res.duplicate})
    }else if(call.type==='tool.reason-kb'){
      const rawSubj=textOf(call.args.subject)
      const isPronounSubj=isKnowledgeAnaphor(lower(rawSubj))
      const subj=resolveRef(rawSubj,reason)
      const res=applyReasonKb(reason,{
        domain:call.args.domain,
        subject:subj,
        rel:call.args.rel
      },{cs})
      reason={...res.reason,...(subj&&!isPronounSubj?{lastSubject:subj}:{})}
      executed.push({...call,origin:'smallTalk',kbCount:res.entry.count})
    }else if(call.type==='tool.reason-query'){
      const rawSubj=textOf(call.args.subject)
      const isPronounSubj=isKnowledgeAnaphor(lower(rawSubj))
      const subj=resolveRef(rawSubj,reason)
      const qObj=call.args.object?resolveRef(textOf(call.args.object),reason):''
      const hasMoves=reason.premises?.some(p=>p.rel==='moves_to'&&lower(p.subject)===lower(subj))
      if(call.args.op==='rop.check'&&!isWhQuestion&&!hasMoves&&(!qObj||lightStem(subj)===lightStem(qObj))){
        executed.push({...call,origin:'smallTalk',rejected:'degenerate-self-check'})
        continue
      }
      const existentialQuery=hasExistentialSubjectQuantifier(targetSent,rawSubj)
      const rawRes=solveReasonQuery(reason,{
        op:call.args.op,
        rel:call.args.rel,
        subject:subj,
        object:qObj,
        ...(call.args.prop?{prop:textOf(call.args.prop)}:{})
      },{cs,knowledgeFacts:combinedFacts,isWhQuestion,existentialQuery})
      const res=proofMatchesQuestion(rawRes,targetSent)?rawRes:{...rawRes,verdict:'unknown',openQuery:false,values:undefined,rejectedProof:true}
      const vid='verdict.'+step
      verdicts.set(vid,res)
      lastVerdict=res
      reason={...reason,lastVerdict:res,...(subj&&!isPronounSubj?{lastSubject:subj}:{})}
      executed.push({...call,origin:'smallTalk',verdictId:vid,verdict:res.verdict,...(res.rejectedProof?{rejected:'proof-mismatch'}:{})})
    }else if(call.type==='tool.reason-calc'){
      const hasCalcPrompt=!Array.isArray(reading)||!reading.length||reading.some(rows=>{
        const order=rows?.sourceOrder??[]
        const chunks=Array.isArray(rows?.chunks)?rows.chunks:[]
        if(order.some(o=>o?.ask||o?.value==='?'||o?.symbol||WH_WORDS.has(lower(String(o?.value??'')))))return true
        return chunks.some(c=>c?.kind==='verb'&&(c.form==='interrogative'||c.form==='imperative'))
      })
      if(isSelectQuestion||!hasCalcPrompt){
        calcFailed=true
        executed.push({...call,origin:'smallTalk',ok:false,error:isSelectQuestion?'entity-selection-question':'declarative-non-query'})
        continue
      }
      const calcRes=computeReasonCalc(call.args.op,textOf(call.args.a),textOf(call.args.b),{
        reading:targetSent,
        workingMemory
      })
      if(calcRes.ok){
        reply=calcRes.text
      }else if(calcRes.incompatible&&calcRes.text){
        reply=calcRes.text
      }else{
        calcFailed=true
      }
      executed.push({...call,origin:'smallTalk',ok:Boolean(calcRes.ok||calcRes.incompatible),...(calcRes.ok?{value:calcRes.value}:{error:calcRes.error})})
    }else if(call.type==='tool.reason-render'){
      const target=verdicts.get(call.args.verdict)??lastVerdict
      const rendered=renderReasoning(target,call.args.format,{mentionsBoardNode,sceneEmpty,reading:targetSent})
      reply=rendered.text
      drawCalls=rendered.drawCalls
      executed.push({...call,origin:'smallTalk',format:rendered.format})
    }
  }
  if(lastVerdict&&!reply){
    const rendered=renderReasoning(lastVerdict,'rout.explain',{mentionsBoardNode,sceneEmpty,reading:targetSent})
    reply=rendered.text
    drawCalls=rendered.drawCalls
  }else if(!lastVerdict&&executed.some(c=>c.type==='tool.reason-assert')&&!reply){
    const added=executed.filter(c=>c.type==='tool.reason-assert'&&c.added).length
    reply=added?'Noted.':'Already noted.'
  }
  return {world:{...baseWorld,reason},reason,calls:executed,lastVerdict,reply,drawCalls,calcFailed}
}

function isPossessiveRoleCall(call,wires,reading,fieldNames){
  if(!call?.args?.role||!Array.isArray(reading)||!reading.length)return false
  const roleWire=wires.find(w=>w.id===call.args.role&&w.type==='vm.value')
  const rawRole=lower(roleWire?get(roleWire,'text'):'')
  if(!rawRole)return false
  const poss=['my','our','his','her','their']
  const parts=rawRole.split(' ').filter(Boolean)
  const roleHead=parts.length>1&&[...poss,'your'].includes(parts[0])?parts.slice(1).join(' '):rawRole
  if(!roleHead||fieldNames?.has(roleHead))return false
  const valWire=call.args.value?wires.find(w=>w.id===call.args.value&&w.type==='vm.value'):null
  const valLow=lower(valWire?get(valWire,'text'):'')
  if(valLow&&roleHead===valLow)return false
  for(const rows of reading){
    if(!Array.isArray(rows))continue
    for(const nw of rows){
      if(nw.type!=='syntax.nominal')continue
      if(lower(get(nw,'head'))!==roleHead)continue
      const deps=all(nw,'dependent').map(lower)
      if(deps.some(d=>poss.includes(d)))return true
    }
  }
  const tokens=reading.flatMap(rows=>(rows?.sourceOrder??[]).map(o=>lower(String(o?.value??''))))
  for(let i=0;i<tokens.length;i++){
    if(tokens[i]===roleHead&&tokens.slice(Math.max(0,i-3),i).some(t=>poss.includes(t)))return true
  }
  return false
}

// Build a dialogue module ({name:'smallTalk', start, startPart, reply}) from a prediction runner.
export function smallTalkModule({config,predictReading,compose=composeReply,commonsense=null,sure=defaultThresholds.sure,sureTopic=defaultThresholds.sureTopic,sureFact=defaultThresholds.sureFact,sureAbout=defaultThresholds.sureAbout,besideSure=defaultBesideSure,allowProfile=false,profileSure=defaultProfileSure,requireAbout=true,seedOffset=0,hideReasonState=false,useTurnIndex=true}){
  const thresholds={sure,sureTopic,sureFact,sureAbout,besideSure,allowProfile,profileSure,requireAbout}
  const fieldNames=new Set(config.labels?.field??[])
  let convCounter=0
  let csPromise=commonsense?Promise.resolve(commonsense):null
  const getCS=async()=>{
    if(!csPromise)csPromise=loadDefaultCommonsense().catch(()=>emptyCommonsense())
    return await csPromise
  }
  const runCompose=async(ctx,say,drawn,calls,wires)=>{
    const initSeed=ctx.talk?.seed!==undefined?ctx.talk.seed:
      (hash(((ctx.reading??[]).flatMap(rows=>(rows.sourceOrder??[]).map(o=>o.value)).join(' '))+'#'+(++convCounter))+(Number(seedOffset)||0))%1000003
    const sketched=calls.some(c=>c.type==='tool.draw-sketch')
    const composed=typeof compose==='function'?await compose({
      session:{world:ctx.world,talk:ctx.talk,index:ctx.turnIndex??ctx.index??0},
      say,drawn,labels:config.labels,facts:factsWithPending(ctx.world,calls,wires),seed:initSeed,sketched
    }):null
    const reply=typeof composed==='string'?composed:(composed?.text??composed?.reply??'')
    return {reply,composed:typeof composed==='object'?composed:null}
  }
  // Owner architecture (28 Dec 14:59): textVSA runs FIRST on every part.
  // smallTalk never intercepts questions, facts, or reasoning before textVSA.
  async function start(ctx){
    if(!ctx.reading?.length)return {action:'pass'}
    return {action:'pass'}
  }
  async function startPart(ctx){
    return {action:'pass'}
  }
  async function reply(ctx){
    if(!ctx.reading?.length||ctx.error||ctx.refused)return {action:'pass'}
    // Never append over factual answers.
    if(!ctx.nothing&&!ctx.changed)return {action:'pass'}
    if((ctx.nothing&&ctx.protectedReply)||(ctx.changed&&ctx.question))return {action:'pass'}
    const boardHit=Boolean(ctx.mentionsBoardNode||mentionsLiveBoardNode(ctx.reading,ctx.scene))
    const worldForPredict=hideReasonState&&ctx.world?.reason?{...ctx.world,reason:undefined}:ctx.world
    const effTurn=useTurnIndex?(ctx.turnIndex??ctx.index??0):(ctx.index??0)
    const talkForPredict=hideReasonState&&!ctx.talk?.lastAct?{...(ctx.talk??{}),sinceDraw:0}:ctx.talk
    const session={world:worldForPredict,talk:talkForPredict,index:ctx.index,turnIndex:effTurn,knowledgeFocus:ctx.knowledgeFocus??null}
    const drawn=ctx.nothing?'nothing':'changed'
    const rawKnowledgeFacts=ctx.knowledgeFacts??ctx.inferred?.knowledgeFacts?.()??[]
    const knowledgeFacts=Array.isArray(rawKnowledgeFacts)?rawKnowledgeFacts.map(f=>({...f,polarity:f?.polarity==='neg'?-1:f?.polarity==='pos'?1:f?.polarity})):[]
    const {calls,wires,margins}=predictReading(session,ctx.reading,drawn,{scene:ctx.scene,mentionsBoardNode:boardHit,workingMemory:ctx.workingMemory,inferred:ctx.inferred,knowledgeFacts})
    const allowSketch=Boolean(ctx.nothing&&!ctx.protectedReply&&!hasQuestion(ctx)&&!ctx.messageQuestion)
    const allowFacts=!ctx.changed&&canExtractFacts(ctx)
    const csForWork=calls.some(c=>c.type==='tool.frame-set'&&c.args?.field==='field.work')?await getCS():null
    const {calls:extraCalls}=dedupModuleCalls(calls,wires,ctx,{allowSketch,allowFacts,allowProfile,thresholds,profileSure,cs:csForWork})
    // Handle delegated knowledge, reasoning, & identity/confirm ops ONLY when textVSA delegated this part (nothing && !protectedReply).
    // Note: mentionsBoardNode only blocks proof_graph inside explain.mjs; it NEVER blocks knowledge/factual questions (e.g. "Paris" on board).
    if(ctx.nothing&&!ctx.protectedReply){
      const bumpSince=(Number(ctx.talk?.sinceDraw??0)|0)+1
      const rawKbCalls=calls.filter(c=>isKnowledgeOp(c.type))
      const textOfWire=id=>{
        const w=wires.find(x=>x.id===id&&x.type==='vm.value')
        return w?String(get(w,'text')??''):String(id??'')
      }
      const kbFindValid=rawKbCalls.some(c=>{
        if(c.type!=='tool.knowledge-find')return false
        const q=lower(textOfWire(c.args?.query))
        const resolved=(isKnowledgeAnaphor(q)&&ctx.knowledgeFocus?.term)?lower(ctx.knowledgeFocus.term):q
        return Boolean(resolved)&&!isFunctionWordQuery(resolved)
      })
      const kbCalls=kbFindValid?rawKbCalls.filter(c=>{
        if(c.type!=='tool.knowledge-find')return true
        const q=lower(textOfWire(c.args?.query))
        const resolved=(isKnowledgeAnaphor(q)&&ctx.knowledgeFocus?.term)?lower(ctx.knowledgeFocus.term):q
        return Boolean(resolved)&&!isFunctionWordQuery(resolved)
      }):[]
      if(kbCalls.length){
        const nextTalk={...(ctx.talk??{}),sinceDraw:bumpSince}
        return {
          action:'reply',
          replace:true,
          calls:kbCalls,
          inputWires:wires,
          useToolReply:true,
          reply:'',
          margins,
          talk:nextTalk
        }
      }
      const reasonCalls=calls.filter(c=>isReasonOp(c.type))
      const wholeIsCalc=reasonCalls.some(c=>c.type==='tool.reason-calc')
      const sents=sentenceReadings(ctx.reading)
      const csForReason=csForWork||(reasonCalls.length||(sents.length>1&&!kbCalls.length)?await getCS():null)
      const sceneEmpty=ctx.sceneEmpty!==undefined?Boolean(ctx.sceneEmpty):!((ctx.scene?.objects??[]).length)
      const wholeRan=reasonCalls.length?executeReasonPlan(ctx.world,reasonCalls,wires,{
        cs:csForReason,turn:ctx.turnIndex??ctx.index??0,mentionsBoardNode:boardHit?'yes':'no',sceneEmpty,
        knowledgeFacts,knowledgeFocus:ctx.knowledgeFocus??null,reading:ctx.reading,workingMemory:ctx.workingMemory??ctx.inferred??null
      }):null
      const wholeDecided=Boolean(wholeRan&&((wholeRan.lastVerdict&&wholeRan.lastVerdict.verdict!=='unknown')||wholeRan.calls.some(c=>c.type==='tool.reason-calc'&&c.ok)))
      const wholeAdded=wholeRan?wholeRan.calls.filter(c=>c.added).length:0
      // Always run per-sentence loop on multi-sentence turns (preserving high-precision Type D chains & F calc),
      // and prefer wholeRan only in 3 general proof-theoretic cases:
      //  1) wholeRan reached a decided verdict while per-sentence did not (e.g. Darii syllogisms),
      //  2) neither decided, wholeRan offers a partial proof explanation while per-sentence does not,
      //  3) wholeRan produced a temporal fluent chain covering strictly more movement steps.
      if(sents.length>1&&!wholeIsCalc&&!kbCalls.length){
        const cs=csForReason
        let workWorld=ctx.world,lastRan=null,bestOpMargin=margins?.op,anyCalcFailed=false
        const allReasonCalls=[]
        for(const sRead of sents){
          const sPred=predictReading({...session,world:workWorld},sRead,drawn,{scene:ctx.scene,mentionsBoardNode:boardHit,workingMemory:ctx.workingMemory,inferred:ctx.inferred})
          const sReason=sPred.calls.filter(c=>isReasonOp(c.type))
          if(!sReason.length)continue
          const ran=executeReasonPlan(workWorld,sReason,sPred.wires,{
            cs,turn:ctx.turnIndex??ctx.index??0,mentionsBoardNode:boardHit?'yes':'no',sceneEmpty,
            knowledgeFacts,knowledgeFocus:ctx.knowledgeFocus??null,reading:sRead,workingMemory:ctx.workingMemory??ctx.inferred??null
          })
          workWorld=ran.world
          allReasonCalls.push(...ran.calls)
          if(ran.calcFailed)anyCalcFailed=true
          if(ran.lastVerdict||ran.calls.some(c=>c.type==='tool.reason-calc'&&c.ok))lastRan=ran
          if(sPred.margins?.op!==undefined)bestOpMargin=Math.max(Number.isFinite(bestOpMargin)?bestOpMargin:-Infinity,sPred.margins.op)
        }
        // If per-sentence assertions succeeded but the final query dropped on an elliptical sentence,
        // run the whole-reading query tail against the updated workWorld.
        if(!lastRan&&allReasonCalls.some(c=>c.added)&&reasonCalls.some(c=>c.type==='tool.reason-query')){
          const tailQuery=reasonCalls.filter(c=>c.type!=='tool.reason-assert'&&c.type!=='tool.reason-scope')
          const tailRan=executeReasonPlan(workWorld,tailQuery,wires,{
            cs,turn:ctx.turnIndex??ctx.index??0,mentionsBoardNode:boardHit?'yes':'no',sceneEmpty,
            knowledgeFacts,knowledgeFocus:ctx.knowledgeFocus??null,reading:ctx.reading,workingMemory:ctx.workingMemory??ctx.inferred??null
          })
          workWorld=tailRan.world
          allReasonCalls.push(...tailRan.calls)
          if(tailRan.lastVerdict)lastRan=tailRan
        }
        const sDecided=Boolean(lastRan?.lastVerdict&&lastRan.lastVerdict.verdict!=='unknown')
        const sAdded=allReasonCalls.filter(c=>c.added).length
        const wholeBetterPartial=!sDecided&&!wholeDecided&&Boolean(wholeRan?.lastVerdict?.partial)&&!Boolean(lastRan?.lastVerdict?.partial)
        const wholeBetterTemporal=Boolean(wholeRan?.lastVerdict?.op==='temporal'&&(wholeRan.lastVerdict.steps?.length??0)>(lastRan?.lastVerdict?.steps?.length??0))
        const preferWhole=Boolean((!sDecided&&wholeDecided)||wholeBetterPartial||wholeBetterTemporal)
        if(!preferWhole&&(lastRan||sAdded>0)){
          const nextTalk={...(ctx.talk??{}),sinceDraw:bumpSince,lastReasonVerdict:lastRan?.lastVerdict?.verdict??null}
          const mOut={...(margins??{}),...(Number.isFinite(bestOpMargin)?{op:bestOpMargin}:{})}
          if(!lastRan){
            return {action:'prepare',replace:false,calls:allReasonCalls,inputWires:wires,reply:'',world:workWorld,margins:mOut}
          }
          return {action:'reply',replace:true,calls:allReasonCalls,inputWires:wires,reply:lastRan.reply||'Noted.',world:workWorld,margins:mOut,talk:nextTalk,verdict:lastRan.lastVerdict}
        }
        if(!preferWhole&&anyCalcFailed&&!wholeRan&&!lastRan&&!sAdded){
          return {action:'pass',doubt:{calcFailed:true}}
        }
      }
      if(wholeRan){
        const ran=wholeRan
        if(ran.calcFailed&&!ran.lastVerdict&&!ran.calls.some(c=>c.type==='tool.reason-calc'&&c.ok)){
          return {action:'pass',doubt:{calcFailed:true}}
        }
        const nextTalk={...(ctx.talk??{}),sinceDraw:bumpSince,lastReasonVerdict:ran.lastVerdict?.verdict??null}
        const hasAnswer=Boolean(ran.lastVerdict)||ran.calls.some(c=>c.type==='tool.reason-calc'&&c.ok)
        if(!hasAnswer){
          return {
            action:'prepare',
            replace:false,
            calls:ran.calls,
            inputWires:wires,
            reply:'',
            world:ran.world,
            margins
          }
        }
        return {
          action:'reply',
          replace:true,
          calls:ran.calls,
          inputWires:wires,
          reply:ran.reply||'Noted.',
          world:ran.world,
          margins,
          talk:nextTalk,
          verdict:ran.lastVerdict
        }
      }
      const allowLookup=hasLookupSyntax(ctx)
      const groundedLookup=c=>{
        if(c.type!=='tool.frame-lookup'&&c.type!=='tool.frame-confirm')return true
        if(c.args?.role||isPossessiveRoleCall(c,wires,ctx.reading,fieldNames))return true
        if(c.args?.subject==='party.user')return hasPersonToken(ctx.reading,1)
        if(c.args?.subject==='party.assistant'){
          if(!hasPersonToken(ctx.reading,2)&&!(c.type==='tool.frame-confirm'&&isPluralInclusiveQuestion(ctx.reading)))return false
          if(c.type==='tool.frame-lookup'&&c.args?.field==='field.name'&&isUnnamedAssistantWhoQuestion(ctx.reading,ctx.world))return false
        }
        return true
      }
      const safeDirectSet=c=>{
        const lit=wires.find(w=>w.id===c.args?.value&&w.type==='vm.value')
        const val=lit?get(lit,'text'):''
        if(!val)return false
        if(c.args?.field==='field.name'&&isNumericNameValue(val))return false
        const roleLit=c.args?.role?wires.find(w=>w.id===c.args.role&&w.type==='vm.value'):null
        const roleRaw=roleLit?get(roleLit,'text'):''
        const subjectKey=c.args?.subject?.startsWith('party.')?c.args.subject.slice(6):'user'
        if(roleRaw&&Array.isArray(ctx.reading)&&ctx.reading.length&&!valueInSameClauseAsSubject(ctx.reading,{subjectKey,roleName:roleRaw,valueText:val}))return false
        return true
      }
      const directFrameOps=calls.filter(c=>((c.type==='tool.frame-lookup'||c.type==='tool.frame-confirm')&&allowLookup&&groundedLookup(c))||(c.type==='tool.frame-set'&&safeDirectSet(c)&&(c.args.subject==='party.assistant'||isPossessiveRoleCall(c,wires,ctx.reading,fieldNames))))
      if(directFrameOps.length){
        const siblingFacts=extraCalls.filter(c=>c.type==='tool.frame-set'&&!directFrameOps.includes(c))
        const frameDirectCalls=[...directFrameOps,...siblingFacts]
        const nextTalk={...(ctx.talk??{}),sinceDraw:bumpSince}
        return {
          action:'reply',
          replace:true,
          calls:frameDirectCalls,
          inputWires:wires,
          useToolReply:true,
          reply:'',
          margins,
          talk:nextTalk
        }
      }
    }
    const canRescueSketch=c=>c.type==='tool.draw-sketch'&&
      Number.isFinite(c.margins?.subject)&&c.margins.subject>=thresholds.sureAbout&&
      Number.isFinite(margins?.op)&&margins.op>=thresholds.sure
    const returnExtraCalls=doubt=>{
      const keptCalls=extraCalls.filter(c=>c.type==='tool.frame-set'||canRescueSketch(c))
      if(!keptCalls.length)return {action:'pass',...(doubt?{doubt}:{})}
      const hasSk=keptCalls.some(c=>c.type==='tool.draw-sketch')
      const nextTalk={...(ctx.talk??{}),sinceDraw:hasSk?0:(Number(ctx.talk?.sinceDraw??0)|0)+1}
      return {
        action:'reply',
        calls:keptCalls,
        inputWires:wires,
        useToolReply:true,
        reply:'',
        replace:true,
        talk:nextTalk,
        ...(doubt?{doubt}:{})
      }
    }
    const sayCall=calls.find(c=>c.type==='tool.dialog-say')
    let rawSay=null
    if(sayCall){try{rawSay=config.dialogSay.validate(sayCall.args,wires)}catch{rawSay=null}}
    const thresholded=applyThresholds(rawSay,margins,thresholds)
    if(!thresholded.sure){
      const doubt=sayCall?{call:sayCall,...(margins?{margins}:{}),...(thresholded.doubt??{})}:null
      if(ctx.nothing&&!ctx.protectedReply&&extraCalls.some(c=>c.type==='tool.frame-set'||canRescueSketch(c)))return returnExtraCalls(doubt)
      return {action:'pass',...(doubt?{doubt}:{})}
    }
    if(ctx.changed){
      const actMargin=margins?.act??-Infinity
      const minBeside=Math.max(sure,besideSure)
      if(!socialBesideActs.has(thresholded.say.act)||actMargin<minBeside){
        return {action:'pass'}
      }
    }
    const {reply:wording,composed}=await runCompose(ctx,thresholded.say,drawn,extraCalls,wires)
    if(!wording){
      if(ctx.nothing&&!ctx.protectedReply&&extraCalls.some(c=>c.type==='tool.frame-set'||canRescueSketch(c)))return returnExtraCalls(thresholded.doubt)
      return {action:'pass'}
    }
    if(requireAbout&&ctx.nothing&&!directTalkActs.has(thresholded.say.act)&&!config.labels.sensitive.has(thresholded.say.topic)&&!composed?.parts?.template&&!extraCalls.length){
      return {action:'pass',doubt:{generic:thresholded.say.act,...(thresholded.doubt??{})}}
    }
    const baseTalk=nextTalkState(ctx.talk,thresholded.say,drawn,composed,ctx.index)
    const talk=extraCalls.some(c=>c.type==='tool.draw-sketch')?{...baseTalk,sinceDraw:0}:baseTalk
    return {
      action:'reply',
      calls:extraCalls,
      reply:wording,
      replace:Boolean(ctx.nothing&&!ctx.protectedReply),
      say:thresholded.say,
      ...(sayCall?{sayCall}:{}),
      margins,
      talk,
      ...(thresholded.doubt?{doubt:thresholded.doubt}:{})
    }
  }
  return {name:'smallTalk',start,startPart,reply,thresholds}
}

// Open a fitted smallTalk archive using the shared textVSA strategy (no copy of textVSA code).
// `sure`: how far the chosen act must stand before the next best for smallTalk to answer; below it the page keeps the reply it has.
// `sureTopic`: how far the chosen topic must stand ahead of the next best to emit a topic line (otherwise topic -> other).
// `sureAbout`: how far the chosen about span must stand ahead of the next best to use an {about} template (otherwise general reply).
export async function legacyV6TalkMenu(rawLabels,rawAxes,{positions=4096,bins=16384,dim=1024,limit=12}={}){
  const labels=normalizeLabels(rawLabels),axes=normalizeAxes(rawAxes)
  const v6Classes=v9BaseClasses.filter(c=>c!=='reason.calc.op'&&c!=='tool.reason-calc')
  const v6Ops=menuOps.filter(o=>o!=='tool.reason-calc')
  const v6Rels=reasonRels.filter(v=>v!=='either_or'&&v!=='more_than'&&v!=='less_than')
  const v6Weights=reasonWeights.filter(v=>v!=='some')
  const constants=[
    wire('party.user','dialog.subject',str('key','user'),str('category','person')),
    wire('party.assistant','dialog.subject',str('key','assistant'),str('category','person')),
    ...labels.field.map(f=>wire('field.'+f,'dialog.predicate',str('name',f))),
    ...axes.map(a=>wire('axis.'+a.id,'profile.axis',str('key',a.id),str('group',a.group))),
    ...scores.map(n=>wire('score.'+n,'profile.score',atom('value',n))),
    ...labels.act.map(a=>wire('act.'+a,'talk.act',str('name',a))),
    ...labels.topic.map(t=>wire('topic.'+t,'talk.topic',str('name',t),...labels.sensitive.has(t)?[atom('sensitive','true')]:[])),
    ...labels.tone.map(o=>wire('tone.'+o,'talk.tone',str('name',o))),
    ...labels.move.map(m=>wire('move.'+m,'talk.move',str('name',m))),
    ...labels.kind.map(k=>wire('kind.'+k,'talk.kind',str('name',k))),
    ...v6Rels.map(v=>wire('rel.'+v,'reason.rel',str('name',v))),
    ...reasonModalities.map(v=>wire('mod.'+v,'reason.modality',str('name',v))),
    ...v6Weights.map(v=>wire('wt.'+v,'reason.weight',str('name',v))),
    ...reasonScopes.map(v=>wire('scope.'+v,'reason.scope',str('name',v))),
    ...reasonKbDomains.map(v=>wire('kbdom.'+v,'reason.kb',str('name',v))),
    ...reasonOps.map(v=>wire('rop.'+v,'reason.op',str('name',v))),
    ...reasonOutputs.map(v=>wire('rout.'+v,'reason.output',str('name',v))),
    ...knowledgeSources.map(v=>wire(v,'knowledge.source',str('name',v.slice(10)))),
    ...v9KnowledgeFields.map(v=>wire(v,'knowledge.field',str('name',v.slice(3)))),
    ...knowledgeDirections.map(v=>wire(v,'frames.direction',str('name',v.slice(10))))
  ]
  const refSlot=to=>({kind:['ref'],to:[to],required:['true']})
  const profile={
    fields:{
      'tool.frame-set':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate'),value:refSlot('vm.value')},
      'tool.frame-lookup':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate')},
      'tool.frame-confirm':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate'),value:refSlot('vm.value')},
      'tool.profile-infer':{axis:refSlot('profile.axis'),score:refSlot('profile.score')},
      'tool.draw-sketch':{subject:refSlot('vm.value')},
      'tool.dialog-say':{
        act:refSlot('talk.act'),topic:refSlot('talk.topic'),tone:refSlot('talk.tone'),
        move:refSlot('talk.move'),field:refSlot('dialog.predicate'),kind:refSlot('talk.kind'),about:refSlot('vm.value')
      },
      'tool.reason-assert':{
        rel:refSlot('reason.rel'),polarity:refSlot('reason.modality'),weight:refSlot('reason.weight'),
        subject:refSlot('vm.value'),object:refSlot('vm.value')
      },
      'tool.reason-scope':{mode:refSlot('reason.scope'),agent:refSlot('vm.value'),anchor:refSlot('vm.value')},
      'tool.reason-kb':{domain:refSlot('reason.kb'),subject:refSlot('vm.value'),rel:refSlot('reason.rel')},
      'tool.reason-query':{op:refSlot('reason.op'),rel:refSlot('reason.rel'),subject:refSlot('vm.value'),object:refSlot('vm.value')},
      'tool.reason-render':{format:refSlot('reason.output'),verdict:refSlot('reason.verdict'),focus:refSlot('vm.value')},
      'tool.knowledge-find':{query:refSlot('vm.value'),source:refSlot('knowledge.source')},
      'tool.knowledge-get':{batch:refSlot('knowledge.batch'),field:refSlot('knowledge.field'),direction:refSlot('frames.direction')}
    },
    bases:Object.fromEntries(v6Classes.filter(Boolean).map(t=>[t,[t]]))
  }
  const optional={
    'tool.dialog-say':['about'],
    'tool.reason-scope':['agent','anchor'],
    'tool.reason-query':['object'],
    'tool.reason-render':['focus']
  }
  const compiled=compileMenu({bins,dim,positions,limit,classes:[...v6Classes],public:constants},[...v6Ops],profile)
  const dataset=await sha256({
    version:'smalltalk-v6-knowledge',ops:compiled.ops,slots:compiled.slots,classes:compiled.classes,
    public:compiled.public,optional,positions,dim,bins,limit
  })
  return {...compiled,dataset,talk:true,optional,labels,axes,dialogSay:dialogSayContract(rawLabels)}
}

export async function legacyTalkMenu(rawLabels,rawAxes,{positions=4096,bins=16384,dim=1024,limit=8}={}){
  const labels=normalizeLabels(rawLabels),axes=normalizeAxes(rawAxes)
  const legacyClasses=[
    null,'channel.turn','dialog.subject','dialog.predicate','profile.axis','profile.score','vm.value',
    'talk.act','talk.topic','talk.tone','talk.move','talk.kind','talk.fact','talk.state',
    'tool.frame-set','tool.profile-infer','tool.draw-sketch','tool.dialog-say','vm.result','host.rejection'
  ]
  const legacyOps=['tool.frame-set','tool.profile-infer','tool.draw-sketch','tool.dialog-say']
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
    bases:Object.fromEntries(legacyClasses.filter(Boolean).map(t=>[t,[t]]))
  }
  const compiled=compileMenu({bins,dim,positions,limit,classes:[...legacyClasses],public:constants},[...legacyOps],profile)
  const dataset=await sha256({
    version:'smalltalk-v3',ops:compiled.ops,slots:compiled.slots,classes:compiled.classes,
    public:compiled.public,positions,dim,bins
  })
  return {...compiled,dataset,talk:true,legacy:true,optional:{'tool.dialog-say':['about']},labels,axes,dialogSay:dialogSayContract(rawLabels)}
}

export async function legacyV7TalkMenu(rawLabels,rawAxes,{positions=4096,bins=16384,dim=1024,limit=12}={}){
  const labels=normalizeLabels(rawLabels),axes=normalizeAxes(rawAxes)
  const v7Rels=reasonRels.filter(v=>v!=='either_or'&&v!=='more_than'&&v!=='less_than')
  const v7Weights=reasonWeights.filter(v=>v!=='some')
  const v7CalcOps=reasonCalcOps.filter(v=>v!=='time_add')
  const constants=[
    wire('party.user','dialog.subject',str('key','user'),str('category','person')),
    wire('party.assistant','dialog.subject',str('key','assistant'),str('category','person')),
    ...labels.field.map(f=>wire('field.'+f,'dialog.predicate',str('name',f))),
    ...axes.map(a=>wire('axis.'+a.id,'profile.axis',str('key',a.id),str('group',a.group))),
    ...scores.map(n=>wire('score.'+n,'profile.score',atom('value',n))),
    ...labels.act.map(a=>wire('act.'+a,'talk.act',str('name',a))),
    ...labels.topic.map(t=>wire('topic.'+t,'talk.topic',str('name',t),...labels.sensitive.has(t)?[atom('sensitive','true')]:[])),
    ...labels.tone.map(o=>wire('tone.'+o,'talk.tone',str('name',o))),
    ...labels.move.map(m=>wire('move.'+m,'talk.move',str('name',m))),
    ...labels.kind.map(k=>wire('kind.'+k,'talk.kind',str('name',k))),
    ...v7Rels.map(v=>wire('rel.'+v,'reason.rel',str('name',v))),
    ...reasonModalities.map(v=>wire('mod.'+v,'reason.modality',str('name',v))),
    ...v7Weights.map(v=>wire('wt.'+v,'reason.weight',str('name',v))),
    ...reasonScopes.map(v=>wire('scope.'+v,'reason.scope',str('name',v))),
    ...reasonKbDomains.map(v=>wire('kbdom.'+v,'reason.kb',str('name',v))),
    ...reasonOps.map(v=>wire('rop.'+v,'reason.op',str('name',v))),
    ...reasonOutputs.map(v=>wire('rout.'+v,'reason.output',str('name',v))),
    ...v7CalcOps.map(v=>wire('calcop.'+v,'reason.calc.op',str('name',v))),
    ...knowledgeSources.map(v=>wire(v,'knowledge.source',str('name',v.slice(10)))),
    ...v9KnowledgeFields.map(v=>wire(v,'knowledge.field',str('name',v.slice(3)))),
    ...knowledgeDirections.map(v=>wire(v,'frames.direction',str('name',v.slice(10))))
  ]
  const refSlot=to=>({kind:['ref'],to:[to],required:['true']})
  const profile={
    fields:{
      'tool.frame-set':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate'),value:refSlot('vm.value')},
      'tool.frame-lookup':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate')},
      'tool.frame-confirm':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate'),value:refSlot('vm.value')},
      'tool.profile-infer':{axis:refSlot('profile.axis'),score:refSlot('profile.score')},
      'tool.draw-sketch':{subject:refSlot('vm.value')},
      'tool.dialog-say':{
        act:refSlot('talk.act'),topic:refSlot('talk.topic'),tone:refSlot('talk.tone'),
        move:refSlot('talk.move'),field:refSlot('dialog.predicate'),kind:refSlot('talk.kind'),about:refSlot('vm.value')
      },
      'tool.reason-assert':{
        rel:refSlot('reason.rel'),polarity:refSlot('reason.modality'),weight:refSlot('reason.weight'),
        subject:refSlot('vm.value'),object:refSlot('vm.value')
      },
      'tool.reason-scope':{mode:refSlot('reason.scope'),agent:refSlot('vm.value'),anchor:refSlot('vm.value')},
      'tool.reason-kb':{domain:refSlot('reason.kb'),subject:refSlot('vm.value'),rel:refSlot('reason.rel')},
      'tool.reason-query':{op:refSlot('reason.op'),rel:refSlot('reason.rel'),subject:refSlot('vm.value'),object:refSlot('vm.value')},
      'tool.reason-render':{format:refSlot('reason.output'),verdict:refSlot('reason.verdict'),focus:refSlot('vm.value')},
      'tool.reason-calc':{op:refSlot('reason.calc.op'),a:refSlot('vm.value'),b:refSlot('vm.value')},
      'tool.knowledge-find':{query:refSlot('vm.value'),source:refSlot('knowledge.source')},
      'tool.knowledge-get':{batch:refSlot('knowledge.batch'),field:refSlot('knowledge.field'),direction:refSlot('frames.direction')}
    },
    bases:Object.fromEntries(v9BaseClasses.filter(Boolean).map(t=>[t,[t]]))
  }
  const optional={
    'tool.dialog-say':['about'],
    'tool.reason-scope':['agent','anchor'],
    'tool.reason-query':['object'],
    'tool.reason-render':['focus']
  }
  const compiled=compileMenu({bins,dim,positions,limit,classes:[...v9BaseClasses],public:constants},[...menuOps],profile)
  const dataset=await sha256({
    version:'smalltalk-v7-calc',ops:compiled.ops,slots:compiled.slots,classes:compiled.classes,
    public:compiled.public,optional,positions,dim,bins,limit
  })
  return {...compiled,dataset,talk:true,optional,labels,axes,dialogSay:dialogSayContract(rawLabels)}
}

export async function legacyV8TalkMenu(rawLabels,rawAxes,{positions=4096,bins=16384,dim=1024,limit=12}={}){
  const labels=normalizeLabels(rawLabels),axes=normalizeAxes(rawAxes)
  const v8Rels=reasonRels.filter(v=>v!=='more_than'&&v!=='less_than')
  const constants=[
    wire('party.user','dialog.subject',str('key','user'),str('category','person')),
    wire('party.assistant','dialog.subject',str('key','assistant'),str('category','person')),
    ...labels.field.map(f=>wire('field.'+f,'dialog.predicate',str('name',f))),
    ...axes.map(a=>wire('axis.'+a.id,'profile.axis',str('key',a.id),str('group',a.group))),
    ...scores.map(n=>wire('score.'+n,'profile.score',atom('value',n))),
    ...labels.act.map(a=>wire('act.'+a,'talk.act',str('name',a))),
    ...labels.topic.map(t=>wire('topic.'+t,'talk.topic',str('name',t),...labels.sensitive.has(t)?[atom('sensitive','true')]:[])),
    ...labels.tone.map(o=>wire('tone.'+o,'talk.tone',str('name',o))),
    ...labels.move.map(m=>wire('move.'+m,'talk.move',str('name',m))),
    ...labels.kind.map(k=>wire('kind.'+k,'talk.kind',str('name',k))),
    ...v8Rels.map(v=>wire('rel.'+v,'reason.rel',str('name',v))),
    ...reasonModalities.map(v=>wire('mod.'+v,'reason.modality',str('name',v))),
    ...reasonWeights.map(v=>wire('wt.'+v,'reason.weight',str('name',v))),
    ...reasonScopes.map(v=>wire('scope.'+v,'reason.scope',str('name',v))),
    ...reasonKbDomains.map(v=>wire('kbdom.'+v,'reason.kb',str('name',v))),
    ...reasonOps.map(v=>wire('rop.'+v,'reason.op',str('name',v))),
    ...reasonOutputs.map(v=>wire('rout.'+v,'reason.output',str('name',v))),
    ...reasonCalcOps.map(v=>wire('calcop.'+v,'reason.calc.op',str('name',v))),
    ...knowledgeSources.map(v=>wire(v,'knowledge.source',str('name',v.slice(10)))),
    ...v9KnowledgeFields.map(v=>wire(v,'knowledge.field',str('name',v.slice(3)))),
    ...knowledgeDirections.map(v=>wire(v,'frames.direction',str('name',v.slice(10))))
  ]
  const refSlot=to=>({kind:['ref'],to:[to],required:['true']})
  const profile={
    fields:{
      'tool.frame-set':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate'),value:refSlot('vm.value')},
      'tool.frame-lookup':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate')},
      'tool.frame-confirm':{subject:refSlot('dialog.subject'),field:refSlot('dialog.predicate'),value:refSlot('vm.value')},
      'tool.profile-infer':{axis:refSlot('profile.axis'),score:refSlot('profile.score')},
      'tool.draw-sketch':{subject:refSlot('vm.value')},
      'tool.dialog-say':{
        act:refSlot('talk.act'),topic:refSlot('talk.topic'),tone:refSlot('talk.tone'),
        move:refSlot('talk.move'),field:refSlot('dialog.predicate'),kind:refSlot('talk.kind'),about:refSlot('vm.value')
      },
      'tool.reason-assert':{
        rel:refSlot('reason.rel'),polarity:refSlot('reason.modality'),weight:refSlot('reason.weight'),
        subject:refSlot('vm.value'),object:refSlot('vm.value')
      },
      'tool.reason-scope':{mode:refSlot('reason.scope'),agent:refSlot('vm.value'),anchor:refSlot('vm.value')},
      'tool.reason-kb':{domain:refSlot('reason.kb'),subject:refSlot('vm.value'),rel:refSlot('reason.rel')},
      'tool.reason-query':{op:refSlot('reason.op'),rel:refSlot('reason.rel'),subject:refSlot('vm.value'),object:refSlot('vm.value')},
      'tool.reason-render':{format:refSlot('reason.output'),verdict:refSlot('reason.verdict'),focus:refSlot('vm.value')},
      'tool.reason-calc':{op:refSlot('reason.calc.op'),a:refSlot('vm.value'),b:refSlot('vm.value')},
      'tool.knowledge-find':{query:refSlot('vm.value'),source:refSlot('knowledge.source')},
      'tool.knowledge-get':{batch:refSlot('knowledge.batch'),field:refSlot('knowledge.field'),direction:refSlot('frames.direction')}
    },
    bases:Object.fromEntries(v9BaseClasses.filter(Boolean).map(t=>[t,[t]]))
  }
  const optional={
    'tool.dialog-say':['about'],
    'tool.reason-scope':['agent','anchor'],
    'tool.reason-query':['object'],
    'tool.reason-render':['focus']
  }
  const compiled=compileMenu({bins,dim,positions,limit,classes:[...v9BaseClasses],public:constants},[...menuOps],profile)
  const dataset=await sha256({
    version:'smalltalk-v8',ops:compiled.ops,slots:compiled.slots,classes:compiled.classes,
    public:compiled.public,optional,positions,dim,bins,limit
  })
  return {...compiled,dataset,talk:true,optional,labels,axes,dialogSay:dialogSayContract(rawLabels)}
}

export async function resolveTalkMenu(rawLabels,rawAxes,datasetId){
  const current=await talkMenu(rawLabels,rawAxes)
  if(!datasetId||current.dataset===datasetId)return current
  const v10Summary=await talkMenu(rawLabels,rawAxes,{inferredSummary:true})
  if(v10Summary.dataset===datasetId)return v10Summary
  const v9=await legacyV9TalkMenu(rawLabels,rawAxes)
  if(v9.dataset===datasetId)return v9
  const v8=await legacyV8TalkMenu(rawLabels,rawAxes)
  if(v8.dataset===datasetId)return v8
  const v7=await legacyV7TalkMenu(rawLabels,rawAxes)
  if(v7.dataset===datasetId)return v7
  const v6=await legacyV6TalkMenu(rawLabels,rawAxes)
  if(v6.dataset===datasetId)return v6
  const v3=await legacyTalkMenu(rawLabels,rawAxes)
  if(v3.dataset===datasetId)return v3
  return current
}

export function extractRoleAdditions(pack){
  const out={}
  for(const entry of (pack?.additions??[])){
    const word=lower(entry?.[0]),pairs=entry?.[1]
    if(!word||!Array.isArray(pairs))continue
    const kinds=pairs.map(p=>lower(p?.[0]))
    if(kinds.includes('person'))out[word]='person'
    else if(kinds.includes('animal'))out[word]='animal'
  }
  return out
}

export async function openSmallTalk({runtime,item,load,shared,labels,axes,chunker,compose=composeReply,commonsense=null,reusePrefix=false,trace,menu=null,
  sure=defaultThresholds.sure,sureTopic=defaultThresholds.sureTopic,sureFact=defaultThresholds.sureFact,sureAbout=defaultThresholds.sureAbout,
  besideSure=defaultBesideSure,allowProfile=false,profileSure=defaultProfileSure,requireAbout=true,seedOffset=0,hideReasonState=false,useTurnIndex=true,turnInvariant=false,roleAdditions=null,realFindOutcome=undefined}={}){
  let csIndex=commonsense??getDefaultCommonsense()??null
  if(!csIndex){
    csIndex=await loadDefaultCommonsense().catch(()=>emptyCommonsense())
  }
  const getCS=()=>commonsense??getDefaultCommonsense()??csIndex
  if(runtime?.host&&!runtime.host.roleAdditions){
    if(roleAdditions)runtime.host.roleAdditions=roleAdditions
    else if(typeof load==='function'){
      try{
        const raw=await load('role-observations.json')
        const pack=raw?JSON.parse(typeof raw==='string'?raw:new TextDecoder('utf-8').decode(raw)):null
        if(pack?.additions)runtime.host.roleAdditions=extractRoleAdditions(pack)
      }catch{}
    }
  }
  let config=menu
  let archiveHead=null
  if(typeof load==='function'){
    try{
      const archName=(item?.name??'smallTalk')+'.zip'
      const buf=await load(archName)
      archiveHead=(await unpack(buf.slice(0))).get('manifest.json')
      if(!config&&archiveHead?.dataset)config=await resolveTalkMenu(labels,axes,archiveHead.dataset)
      if(config&&archiveHead?.said?.inferredSummary===true&&!config.inferredSummary)config={...config,inferredSummary:true}
    }catch{}
  }
  if(!config)config=await talkMenu(labels,axes)
  if(config.legacyFindOutcome===undefined){
    const useRealFind=realFindOutcome!==undefined?Boolean(realFindOutcome):Boolean(config.realFindOutcome??archiveHead?.said?.realFindOutcome)
    config={...config,legacyFindOutcome:!useRealFind}
  }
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
  const sketchSlots=config.slots[config.ops.indexOf('tool.draw-sketch')]
  const sketchSubjectSlot=sketchSlots.indexOf('subject')
  const marginOf=(slot,wires=null)=>{
    const raw=seen?.scores?.[slot]
    if(!raw)return -Infinity
    if(wires)return vsaFactorPerplexity(raw,wires).disjointMargin
    const vals=Object.values(raw).sort((a,b)=>b-a)
    if(!vals.length)return -Infinity
    return vals.length>1?vals[0]-vals[1]:Infinity
  }
  const statOf=(slot,wires=null)=>vsaFactorPerplexity(seen?.scores?.[slot]??{},wires)
  const sayMargins=(wires=null)=>{
    const actS=statOf(actSlot),topicS=statOf(topicSlot),aboutS=statOf(aboutSlot,wires)
    return {
      act:actS.disjointMargin,
      topic:topicS.disjointMargin,
      about:aboutS.disjointMargin,
      vsaPpl:{
        act:+actS.ppl.toFixed(4),
        topic:+topicS.ppl.toFixed(4),
        about:+aboutS.ppl.toFixed(4),
        meanNormEntropy:+(((actS.normEntropy+topicS.normEntropy+aboutS.normEntropy)/3)).toFixed(4)
      }
    }
  }
  const factMargins=(wires=null)=>({field:marginOf(factFieldSlot),value:marginOf(factValueSlot,wires)})
  const profileMargins=()=>({axis:marginOf(profileAxisSlot),score:marginOf(profileScoreSlot)})
  const sketchMargins=(wires=null)=>({subject:marginOf(sketchSubjectSlot,wires)})
  function decodeEncoded(encoded,session=null){
    const choose=model.begin(),calls=[],steps=[]
    let last=null,margins=null,firstOpMargin=null,handledOpMargin=null,opPpl=null
    // Live step-by-step status feedback (Opus Point 2 & Type C): feed real frame-lookup/reason outcomes
    // into the encoder before predicting the next step so the policy sees known/unknown/verdict live.
    const liveFacts=session?.world?worldView(session.world).facts:null
    let liveReason=session?.world?ensureReasonState(session.world):null
    const textOfWire=id=>{
      const w=encoded.wires?.find(x=>x.id===id&&x.type==='vm.value')
      return w?String(get(w,'text')??''):String(id??'')
    }
    for(let k=1;k<=config.limit;k++){
      let raw=null
      try{raw=choose(encoded.enc)}catch(err){if(err?.attempt)break;throw err}
      if(!raw)break
      if(k===1){
        const logits=Array.from(seen?.logits??[])
        const opStat=vsaFactorPerplexity(logits)
        if(Number.isFinite(opStat.disjointMargin)||opStat.clusters>0){
          firstOpMargin=opStat.disjointMargin
          opPpl=+opStat.ppl.toFixed(4)
        }
        let bestHandled=-Infinity,bestOther=-Infinity
        for(let i=0;i<logits.length;i++){
          const v=logits[i]
          if(!Number.isFinite(v))continue
          if(isHandledReasonOp(config.ops[i])){if(v>bestHandled)bestHandled=v}
          else{if(v>bestOther)bestOther=v}
        }
        if(Number.isFinite(bestHandled)&&Number.isFinite(bestOther)){
          handledOpMargin=bestHandled-bestOther
        }
      }
      const next=normalizeTalkCall(raw)
      if(sameCall(next,last))break
      const callMargins=next.type==='tool.frame-set'?factMargins(encoded.wires):next.type==='tool.profile-infer'?profileMargins():next.type==='tool.draw-sketch'?sketchMargins(encoded.wires):null
      calls.push({...next,origin:'smallTalk',...(callMargins?{margins:callMargins}:{})})
      steps.push({step:k,call:next})
      const stepRes=computeTalkStepOutcome(next,{facts:liveFacts,reason:liveReason},{
        wires:encoded.wires,
        reading:encoded.reading,
        cs:getCS(),
        workingMemory:encoded.workingMemory??session?.workingMemory??session?.inferred??null,
        knowledgeFocus:session?.knowledgeFocus??null,
        knowledgeFacts:encoded.knowledgeFacts??session?.inferred?.knowledgeFacts?.()??[],
        turn:session?.turnIndex??session?.index??0,
        textOfWire,
        checkDeclarative:true,
        legacyFindOutcome:Boolean(config?.legacyFindOutcome)
      })
      if(stepRes.rejected){
        encoded.enc.add(talkCallWires(k,next,stepRes.rejected))
        last=next
        continue
      }
      liveReason=stepRes.reason
      encoded.enc.add(talkCallWires(k,next,undefined,stepRes.outcome))
      last=next
      if(next.type==='tool.dialog-say'){margins=sayMargins(encoded.wires);break}
    }
    const mergedPpl={...(margins?.vsaPpl??{}),...(opPpl!=null?{op:opPpl}:{})}
    return {calls,steps,margins:{...(margins??{}),...(firstOpMargin!=null?{op:firstOpMargin}:{}),...(handledOpMargin!=null?{handledOp:handledOpMargin}:{}),...(Object.keys(mergedPpl).length?{vsaPpl:mergedPpl}:{})},...encoded}
  }
  function predict(session,message,drawn='nothing',extra={}){
    return decodeEncoded(encodeTalkTurn(config,session,message,drawn,chunker,extra),session)
  }
  function predictReading(session,reading,drawn='nothing',extra={}){
    const rawKnowledgeFacts=extra.knowledgeFacts??extra.inferred?.knowledgeFacts?.()??session?.inferred?.knowledgeFacts?.()??[]
    const knowledgeFacts=Array.isArray(rawKnowledgeFacts)?rawKnowledgeFacts.map(f=>({...f,polarity:f?.polarity==='neg'?-1:f?.polarity==='pos'?1:f?.polarity})):[]
    return decodeEncoded({...encodeTalkReading(config,session,reading,drawn,{...extra,turnInvariant:extra.turnInvariant??turnInvariant}),knowledgeFacts},session)
  }
  const thresholds={sure,sureTopic,sureFact,sureAbout,besideSure,allowProfile,profileSure,requireAbout}
  const mod=smallTalkModule({config,predictReading,compose,commonsense:commonsense??(csIndex.size?csIndex:null),sure,sureTopic,sureFact,sureAbout,besideSure,allowProfile,profileSure,requireAbout,seedOffset,hideReasonState,useTurnIndex})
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
      let raw=null
      try{raw=choose(encoded.enc)}catch(err){if(err?.attempt)break;throw err}
      if(!raw)break
      const next=normalizeTalkCall(raw)
      if(sameCall(next,last))break
      if(next.type==='tool.draw-sketch'&&drawn!=='nothing')throw Error('draw-sketch is forbidden unless drawn is nothing')
      const tagged={...next,origin:'smallTalk'}
      if(next.type==='tool.dialog-say'){
        let rawSay
        try{rawSay=config.dialogSay.validate(next.args,encoded.wires)}catch{doubt={call:next,invalidSay:true};break}
        const checked=applyThresholds(rawSay,sayMargins(encoded.wires),thresholds)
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
  return {name:'smallTalk',config,model,predict,predictReading,talk,start:mod.start,startPart:mod.startPart,reply:mod.reply,thresholds}
}

// Wrap a separate reasoning policy archive (same menu + shared said table) so it runs ahead of smallTalk
// in runtime.dialog = [reasoning, smallTalk]. It only handles tool.knowledge-*, tool.reason-*, frame-lookup,
// frame-confirm, and assistant frame-set calls (origin: 'reasoning') when confident above `sure`,
// passing uncertain turns and all social/user-fact/drawing turns through to smallTalk untouched.
export function isAssistantQuestion(reading){
  if(!Array.isArray(reading)||!reading.length)return false
  if(!hasPersonToken(reading,2)||hasPersonToken(reading,1))return false
  for(const rows of reading){
    const order=rows?.sourceOrder??[]
    const toks=order.map(o=>o?.literal?'':lower(String(o?.value??'').replaceAll('’',"'")))
    // Indirect questions ("Can you tell whether...?", "Do you know what...?", "Could you check if...?")
    // ask for world/fact knowledge, not about the assistant.
    for(let i=1;i<toks.length;i++){
      const t=toks[i]
      if(t==='whether'||t==='if'||t==='that'||WH_WORDS.has(t))return false
    }
    const chunks=Array.isArray(rows?.chunks)?rows.chunks:[]
    for(const vc of chunks){
      if(vc?.kind!=='verb')continue
      const vw=(vc.parts??[]).map(i=>toks[i]).filter(Boolean).join(' ')
      if(!vw||COPULA_VERBS.has(vw)||vw==='doing'||vw==='going'||vw==='feeling')continue
      const comps=chunks.filter(c=>c?.kind==='nominal'&&c.verb===vc.id&&c.role==='complement')
      for(const cc of comps){
        const cToks=(cc.parts??[]).map(i=>toks[i]).filter(Boolean)
        if(cToks.length&&!cToks.some(t=>SECOND_PERSON.has(t)))return false
      }
    }
  }
  return true
}

export function wrapReasoningModule(mod,{sure=defaultReasonSure,allowQuestionAbstention=true}={}){
  const handlesCall=c=>Boolean(c&&(isKnowledgeOp(c.type)||isReasonOp(c.type)||c.type==='tool.frame-lookup'||c.type==='tool.frame-confirm'||(c.type==='tool.frame-set'&&c.args?.subject==='party.assistant')))
  const isCourtesyOrAssistantMetaQuestion=(ctx,res)=>{
    if((ctx?.policyCalls??[]).some(c=>c?.type==='tool.dialog-reply'&&c.args?.choice&&c.args.choice!=='speech.ack'))return true
    const sayCall=res?.sayCall??res?.doubt?.call
    if(res?.say?.topic==='assistant'||sayCall?.args?.topic==='topic.assistant')return true
    if(res?.say?.act==='about-assistant'||sayCall?.args?.act==='act.about-assistant')return true
    if(isAssistantQuestion(ctx?.reading))return true
    return false
  }
  const retag=(res,ctx)=>{
    if(!res)return {action:'pass'}
    if((res.action==='reply'||res.action==='prepare')&&(res.calls??[]).some(handlesCall)){
      const gateMargin=res.margins?.handledOp??res.margins?.op
      if(gateMargin!==undefined&&gateMargin<sure)return {action:'pass',doubt:{origin:'reasoning',opMargin:res.margins?.op,handledOpMargin:res.margins?.handledOp,sure}}
      const calls=res.calls.filter(handlesCall).map(c=>({...c,origin:'reasoning'}))
      if(!calls.length)return {action:'pass'}
      return {...res,calls}
    }
    const isQuestion=Boolean(ctx?.isQuestion??hasQuestion(ctx??{}))
    if(allowQuestionAbstention&&isQuestion&&!isCourtesyOrAssistantMetaQuestion(ctx,res)){
      const sayCall=res.sayCall??res.doubt?.call
      if(sayCall?.type==='tool.dialog-say'&&sayCall.args?.act==='act.no-answer'){
        const m=res.margins??res.doubt?.margins
        const opMargin=m?.op
        const actMargin=m?.act
        const minAct=Math.max(sure,defaultThresholds.sure)
        if(Number.isFinite(opMargin)&&opMargin>=sure&&Number.isFinite(actMargin)&&actMargin>=minAct){
          const wm=ctx?.groundedContext!==false?(ctx?.workingMemory??ctx?.inferred??null):null
          const wmCover=wm?surfaceWorkingMemoryCover(wm):null
          const bumpSince=(Number(ctx?.talk?.sinceDraw??0)|0)+1
          const say=res.say??{act:'no-answer',topic:'other',tone:'neutral',move:'none',field:null,kind:'none',about:null}
          return {
            action:'reply',
            calls:[],
            reply:wmCover?.body||'I don’t know.',
            replace:Boolean((ctx?.nothing??true)&&!ctx?.protectedReply),
            say:{...say,move:'none',field:null,kind:'none',about:null},
            talk:{...(ctx?.talk??{}),sinceDraw:bumpSince,lastAct:'no-answer',lastMove:'none',lastField:null,lastQuestion:null,askedQuestion:false,askedTurn:null},
            ...(m?{margins:m}:{}),
            ...(wmCover?.citations?.length?{citations:wmCover.citations}:{})
          }
        }
      }
    }
    return {action:'pass'}
  }
  return {
    name:'reasoning',
    sure,
    async start(){return {action:'pass'}},
    async startPart(){return {action:'pass'}},
    async reply(ctx){return retag(await mod.reply(ctx),ctx)}
  }
}

export async function openReasoning(opts){
  const sure=opts?.sure??defaultReasonSure
  const opened=await openSmallTalk({...opts,sure:opts?.sure??defaultThresholds.sure,useTurnIndex:opts?.useTurnIndex??true,turnInvariant:opts?.turnInvariant??true,item:{name:'reasoning',mode:'textVSA',variant:'twice',...(opts?.item??{})}})
  const wrapped=wrapReasoningModule(opened,{sure,allowQuestionAbstention:opts?.allowQuestionAbstention??true})
  return {...opened,name:'reasoning',sure,start:wrapped.start,startPart:wrapped.startPart,reply:wrapped.reply}
}
