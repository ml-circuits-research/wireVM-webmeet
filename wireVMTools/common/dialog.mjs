// Dialogue module host for dialog-start and dialog-reply (owner, 28 December 2026).
// A module has a name and may define start(ctx) and/or reply(ctx).
// Every state change runs through the ordinary tools with their validation and carries origin: module.name.
// No module sees raw message words outside syntactic-chunk readings, the drawing scene, runtime, or another module.
import {request} from './inference.mjs'
import {groupsOf} from './chunks.mjs'
import {get,all,wire,ref,str} from './wires.mjs'
import {clock} from './state.mjs'
import {emptyWorld,view as worldView} from '../profiling/facts.mjs'
import reportBook from '../profiling/report-book.mjs'
import {loadDefaultCommonsense,emptyCommonsense} from '../misc/reasoning/commonsense.mjs'
import {buildWorkingMemory,getCachedWorkingMemory} from './working-memory/index.mjs'
import { normKey, singularizeSimple } from './working-memory/schema.mjs'
import {FIRST_PERSON,WH_WORDS,REPORT_VERBS,ANAPHOR_WORDS,DEMONSTRATIVES,COPULA_VERBS} from './knowledge-base/grammar.mjs'
import {groundedReply,lookupInferredKnowledge,lookupInferredFrame,matchWorkingMemoryAnswer,surfaceWorkingMemoryCover} from './working-memory/replies.mjs'
import {valueInSameClauseAsSubject} from '../profiling/frames.mjs'

function partMentionsBoardNode(reading,scene){
  const objs=scene?.objects??[]
  if(!Array.isArray(objs)||!objs.length||!Array.isArray(reading)||!reading.length)return false
  const labels=new Set(objs.map(o=>lower(o?.label??o?.name??'')).filter(Boolean))
  if(!labels.size)return false
  for(const rows of reading){
    const list=Array.isArray(rows?.chunks)?rows.chunks:(rows?.sourceOrder?.length?groupsOf(rows):[])
    for(const c of list){
      if(c?.kind!=='nominal')continue
      const txt=lower(c.value??c.head??'')
      if(txt&&labels.has(txt))return true
    }
    for(const o of (rows?.sourceOrder??[])){
      const v=lower(o?.value??'')
      if(v&&labels.has(v))return true
    }
  }
  return false
}

const PREPARE_OPS=new Set(['tool.frame-set','tool.profile-infer'])
const CLOSE_OPS=new Set(['tool.frame-set','tool.frame-lookup','tool.frame-confirm','tool.profile-infer','tool.knowledge-find','tool.knowledge-get'])
const REPLY_OPS=new Set(['tool.frame-set','tool.frame-lookup','tool.frame-confirm','tool.profile-infer','tool.draw-sketch','tool.knowledge-find','tool.knowledge-get'])
const REASON_OPS=new Set(['tool.reason-assert','tool.reason-scope','tool.reason-kb','tool.reason-query','tool.reason-render','tool.reason-calc'])
const isReasonCall=c=>Boolean(c&&REASON_OPS.has(c.type))
const isKnowledgeCall=c=>Boolean(c&&(c.type==='tool.knowledge-find'||c.type==='tool.knowledge-get'))
const CHUNKER_HOST=Object.freeze({
  sourceOrder:true,nominalSpans:true,adjacentValues:true,saidValues:true,literalParts:true,valueOrder:'text',syntacticChunker:true,composeKnowledge:true,partialResults:true
})

const lower=x=>String(x??'').trim().toLowerCase()
const joinLines=items=>{
  const out=[]
  for(const raw of items){
    if(!raw)continue
    for(const line of String(raw).split('\n')){
      const trimmed=line.trim()
      if(!trimmed)continue
      if(out.length&&out.at(-1).toLowerCase()===trimmed.toLowerCase())continue
      out.push(trimmed)
    }
  }
  return out.join('\n')
}

function isDomainCompatibleWithUnified(sourceId,unified){
  if(!sourceId||!unified)return true
  const domain=String(sourceId).startsWith('knowledge.')?String(sourceId).slice(10):String(sourceId)
  if(!domain||domain==='general')return true
  const cites=(unified.citations??[]).map(c=>lower(c))
  if(!cites.length)return true
  if(domain==='places')return cites.some(c=>c.startsWith('places'))
  if(domain==='biography')return cites.some(c=>c.startsWith('biography'))
  if(domain==='taxonomy')return cites.some(c=>c.startsWith('taxonomy'))
  if(domain==='basics')return cites.some(c=>c.startsWith('basics'))
  return true
}

function isBroadEntityOverviewQuery(reading,term){
  const tLow=lower(term)
  if(!tLow||!Array.isArray(reading)||!reading.length)return true
  const toks=reading.flatMap(rows=>(rows?.sourceOrder??[]).map(o=>lower(o?.value)))
  if(!toks.length)return true
  if(toks.includes('about')&&toks.some(w=>w==='tell'||w==='share'||w==='know'||w==='facts'||w==='information'))return true
  if((toks[0]==='who'||toks[0]==='what')&&(toks[1]==='is'||toks[1]==='was'||toks[1]==='are'||toks[1]==='were')){
    const rest=toks.slice(2).join(' ')
    if(rest.includes(tLow))return true
  }
  // Reject broad biography/entity dump when the question asks about a different head noun or action
  // ("What did the note say?", "What tune was Idris humming?").
  if(toks[0]==='what'&&toks[1]&&toks[1]!=='is'&&toks[1]!=='was'&&toks[1]!=='are'&&toks[1]!=='were'&&toks[1]!=='about'){
    return false
  }
  if(toks.some(w=>WH_WORDS.has(w)))return false
  return true
}

// Astra #11 §7 Explanatory Coverage Guard on tool.knowledge-get:
// Verify that the queried subject is grounded in the current question (outside nested oblique modifiers
// of an explicit "What is <prop> of <target>" frame) OR in active history/workingMemory conversational focus.
export function isGroundedKnowledgeGetSubject(reading,subjectTerm,session=null,workingMemory=null){
  const subjNorm=normKey(subjectTerm)
  if(!subjNorm||!Array.isArray(reading)||!reading.length)return true
  const allTokens=[]
  let hasVerb=false
  let hasAnaphor=false
  for(const rows of reading){
    const order=rows?.sourceOrder??[]
    const chunks=Array.isArray(rows?.chunks)&&rows.chunks.length?rows.chunks:(order.length?groupsOf(rows):[])
    if(chunks.some(c=>c?.kind==='verb'))hasVerb=true
    for(const o of order){
      const w=normKey(o?.value)
      if(!w)continue
      allTokens.push(w)
      if(!o?.literal&&ANAPHOR_WORDS.has(w)&&!DEMONSTRATIVES.has(w))hasAnaphor=true
    }
    // A demonstrative ('this'/'that'/'these'/'those') is an anaphor ONLY when standing alone as a pronoun chunk,
    // NEVER when modifying an explicit noun like "that stone".
    for(const c of chunks){
      if(c?.kind!=='nominal')continue
      const cws=(c.parts??[]).map(i=>normKey(order[i]?.value)).filter(Boolean)
      if(cws.length===1&&DEMONSTRATIVES.has(cws[0]))hasAnaphor=true
    }
  }
  if(!allTokens.length)return true
  const focusTerms=[
    session?.knowledgeFocus?.term,
    session?.world?.reason?.lastSubject,
    ...((workingMemory?.referents??[]).filter(r=>r?.recordType==='coref'||r?.source==='session.coref').map(r=>r.label))
  ].map(normKey).filter(Boolean)
  if((hasAnaphor||!hasVerb)&&focusTerms.some(ft=>ft===subjNorm||singularizeSimple(ft)===singularizeSimple(subjNorm))){
    return true
  }
  const subjParts=subjNorm.split(' ').filter(Boolean)
  const tokenSet=new Set([...allTokens,...allTokens.map(singularizeSimple)])
  const refMatchesReading=(workingMemory?.referents??[]).some(r=>{
    const rLabel=normKey(r?.label)
    if(rLabel!==subjNorm&&singularizeSimple(rLabel)!==singularizeSimple(subjNorm))return false
    const spanParts=normKey(r?.spanLabel).split(' ').filter(Boolean)
    return spanParts.length>0&&spanParts.every(sp=>tokenSet.has(sp)||tokenSet.has(singularizeSimple(sp)))
  })
  const lexicallyPresent=refMatchesReading||(subjParts.length>0&&subjParts.every(p=>tokenSet.has(p)||tokenSet.has(singularizeSimple(p))))
  if(!lexicallyPresent)return false

  for(const rows of reading){
    const order=rows?.sourceOrder??[]
    if(!order.length)continue
    const chunks=Array.isArray(rows?.chunks)&&rows.chunks.length?rows.chunks:groupsOf(rows)
    const qCop=chunks.find(c=>c?.kind==='verb'&&c.form==='interrogative'&&(c.parts??[]).every(i=>COPULA_VERBS.has(normKey(order[i]?.value))))
    if(!qCop)continue
    const propNom=chunks.find(c=>c?.kind==='nominal'&&c.verb===qCop.id&&c.role==='subject')
    if(!propNom)continue
    const ofTargets=chunks.filter(c=>c?.kind==='nominal'&&normKey(c.marker)==='of'&&c.verb===propNom.id)
    if(!ofTargets.length)continue
    const allowedIds=new Set([propNom.id,...ofTargets.map(c=>c.id)])
    let grew=true
    while(grew){
      grew=false
      for(const c of chunks){
        if(c?.kind!=='nominal'||allowedIds.has(c.id)||!c.verb||!allowedIds.has(c.verb))continue
        const mk=normKey(c.marker)
        if(!mk||mk==='of'||mk==="'s"||mk==='\u2019s'||mk==="'"){
          allowedIds.add(c.id)
          grew=true
        }
      }
    }
    const allowedTokens=new Set()
    for(const c of chunks){
      if(!allowedIds.has(c?.id))continue
      for(const idx of (c.parts??[])){
        const w=normKey(order[idx]?.value)
        if(w){allowedTokens.add(w);allowedTokens.add(singularizeSimple(w))}
      }
    }
    if(!subjParts.every(p=>allowedTokens.has(p)||allowedTokens.has(singularizeSimple(p))))return false
  }
  return true
}

function formatCoverForReading(cover,reading,chunks){
  if(!cover?.body)return ''
  if(cover.kind==='nothing')return cover.body
  const isQ=readingHasQuestion(reading,chunks)
  const toks=Array.isArray(reading)?reading.flatMap(rows=>(rows?.sourceOrder??[]).map(o=>lower(o?.value))):[]
  const firstImp=(chunks??[]).flatMap(list=>list??[]).find(c=>c?.kind==='verb'&&c.form==='imperative'&&!c.verb)
  const impWord=firstImp&&Array.isArray(reading?.[0]?.sourceOrder)&&firstImp.parts?.length
    ?lower(reading[0].sourceOrder[firstImp.parts[0]]?.value)
    :(toks[0]??'')
  const isVerbal=isQ||toks.some(w=>WH_WORDS.has(w))||REPORT_VERBS.has(impWord)||impWord==='show'||impWord==='find'||impWord==='point'
  if(isVerbal)return cover.body
  return cover.body+' I can’t do that on the drawing yet, so I left it unchanged.'
}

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
  return Array.isArray(reading)?reading.map(rows=>Array.isArray(rows)?groupsOf(rows):[]):[]
}

function readingHasQuestion(reading,chunks){
  for(const rows of (reading??[])){
    if((rows?.sourceOrder??[]).some(p=>p?.ask||p?.value==='?'))return true
  }
  for(const list of (chunks??[])){
    if((list??[]).some(c=>c?.kind==='verb'&&c.form==='interrogative'))return true
  }
  return false
}

function buildContext(state,reading,chunks,extra,workingMemory=null){
  const resolved=extra?.workingMemory??extra?.inferred??workingMemory??getCachedWorkingMemory(state,reading)??state?.workingMemory??state?.inferred??null
  return {
    reading,
    chunks,
    world:state?.world??emptyWorld(),
    talk:state?.talk??{},
    index:state?.index??0,
    interview:state?.interviewView??null,
    knowledgeFocus:state?.knowledgeFocus??null,
    groundedContext:Boolean(extra?.groundedContext??state?.groundedContext),
    pending:Boolean(state?.pending||state?.world?.waiting?.length),
    workingMemory:resolved,
    inferred:resolved,
    knowledgeFacts:resolved&&typeof resolved.knowledgeFacts==='function'?resolved.knowledgeFacts():[],
    ...extra,
    workingMemory:resolved,
    inferred:resolved
  }
}

export function classifyOutcome(result,policyCalls,before){
  const calls=policyCalls??result?.calls??[]
  const receipts=result?.receipts??[]
  const obs=result?.observations??[]
  const error=Boolean(result?.error)
  const refused=error||Boolean(result?.consent)||receipts.some(r=>Boolean(r?.issue))
  const unchanged=Boolean(result?.untouched?.length)||
    obs.some(w=>w.type==='draw.result'&&get(w,'status')==='unchanged')||
    receipts.some(r=>r?.status==='unchanged')
  const openedPending=before!==undefined?(!before?.pending&&Boolean(result?.session?.pending)):Boolean(result?.session?.pending)
  const openedWaiting=before!==undefined?(!(before?.world?.waiting?.length)&&Boolean(result?.session?.world?.waiting?.length)):Boolean(result?.session?.world?.waiting?.length)
  const question=Boolean(result?.interviewQuestion)||openedPending||openedWaiting||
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
  const subjectKey=subjectId.startsWith('party.')?subjectId.slice(6):subjectId
  const old=worldView(session?.world??emptyWorld()).facts.get(JSON.stringify([subjectKey,fieldName]))
  return {old,same:Boolean(old?.positive&&val!=null&&lower(old.value)===lower(val))}
}

function prepareCall(session,call,inputWires,subjectOverride){
  if(call.type==='tool.frame-set'){
    const subj=subjectOverride??call.args.subject
    const {role:_role,...cleanArgs}=call.args??{}
    const val=resolveLiteral(inputWires,cleanArgs.value)
    if(val==null)return {skip:false,mapped:{type:call.type,args:{...cleanArgs,subject:subj}}}
    const {old,same}=factExists(session,subj,cleanArgs.field,val)
    if(same&&!subjectOverride)return {skip:true}
    if(cleanArgs.act)return {skip:false,mapped:{type:call.type,args:{...cleanArgs,subject:subj}}}
    const act=old?.positive?'act.correct':'act.write'
    return {skip:false,mapped:{type:'tool.frame-set',args:{subject:subj,field:cleanArgs.field,act,value:cleanArgs.value}}}
  }
  if((call.type==='tool.frame-lookup'||call.type==='tool.frame-confirm')&&call.args?.role){
    const {role:_role,...cleanArgs}=call.args
    return {skip:false,mapped:{type:call.type,args:{...cleanArgs,subject:subjectOverride??cleanArgs.subject}}}
  }
  return {skip:false,mapped:call}
}

function findRoleWire(tx,roleRef,valueRef,reading,book,roleAdditions,fieldRef,isUserSubject,isUserSet,libIndex=null){
  const roleTypes=book?.['talk-role-types']??null
  const extraRoles=book?.['talk-person-roles']??null
  const roleKindOf=headLow=>{
    if(!headLow)return null
    if(!roleTypes&&!extraRoles&&!roleAdditions)return 'person'
    const k=extraRoles&&Object.hasOwn(extraRoles,headLow)?extraRoles[headLow]:
      (roleTypes&&Object.hasOwn(roleTypes,headLow)?roleTypes[headLow]:
        (roleAdditions&&Object.hasOwn(roleAdditions,headLow)?roleAdditions[headLow]:null))
    if(k==='person')return 'person'
    if(k==='animal'&&(fieldRef==='field.name'||fieldRef==='field.age'||fieldRef==='field.colour'))return 'animal'
    return null
  }
  const values=tx.inputWires.filter(w=>w.type==='vm.value')
  const byText=txt=>{
    const f=lower(txt)
    if(!f)return null
    return values.find(w=>lower(get(w,'text'))===f)??null
  }
  const stripPoss=txt=>{
    const parts=String(txt??'').trim().split(' ').filter(Boolean)
    if(parts.length>1&&['my','our','your','his','her','their'].includes(lower(parts[0])))return parts.slice(1).join(' ')
    return String(txt??'').trim()
  }
  const firstPersonPos=['my','our','his','her','their']
  const allTokens=Array.isArray(reading)?reading.flatMap(rows=>(rows?.sourceOrder??[]).map(o=>lower(String(o?.value??'')))):[]
  const hasPossessiveBefore=headLow=>{
    if(!headLow||!Array.isArray(reading))return false
    for(const rows of reading){
      if(!Array.isArray(rows))continue
      for(const nw of rows){
        if(nw.type!=='syntax.nominal')continue
        if(lower(get(nw,'head'))===headLow&&all(nw,'dependent').map(lower).some(d=>firstPersonPos.includes(d)))return true
      }
    }
    for(let i=0;i<allTokens.length;i++){
      if(allTokens[i]===headLow&&allTokens.slice(Math.max(0,i-3),i).some(t=>firstPersonPos.includes(t)))return true
    }
    return false
  }
  const valRef=valueRef?values.find(x=>x.id===valueRef):null
  const valLow=valRef?lower(get(valRef,'text')):''
  // Step A: explicit roleRef hint from policy (validated against person/pet role kind, value, possessive context, and same-clause check; falls through on invalid hint).
  if(roleRef){
    const w=values.find(x=>x.id===roleRef)
    const rawText=w?get(w,'text'):''
    const head=stripPoss(rawText)
    const headLow=lower(head||rawText)
    const rKind=roleKindOf(headLow)
    const sameCl=!valLow||!Array.isArray(reading)||valueInSameClauseAsSubject(reading,{subjectKey:'user',roleName:headLow,valueText:valLow})
    const valid=Boolean(headLow&&rKind&&sameCl&&(!valLow||headLow!==valLow)&&(!Array.isArray(reading)||hasPossessiveBefore(headLow)))
    if(valid){
      const headWire=head!==rawText?byText(head):null
      return {roleWireId:(headWire??w)?.id??roleRef,roleName:headLow,roleKind:rKind,blocked:false}
    }
  }
  // Step B: reading-grounded possessive <role> resolution for user-subject frame operations (must match the value's clause!).
  if(isUserSubject&&Array.isArray(reading)&&(roleTypes||extraRoles||roleAdditions)){
    for(const rows of reading){
      if(!Array.isArray(rows))continue
      for(const nw of rows){
        if(nw.type!=='syntax.nominal')continue
        const rawHead=lower(get(nw,'head'))
        const deps=all(nw,'dependent').map(lower)
        const apposRole=!roleKindOf(rawHead)?deps.find(d=>!firstPersonPos.includes(d)&&Boolean(roleKindOf(d))):null
        const head=apposRole??rawHead
        const rKind=roleKindOf(head)
        if(!head||!rKind||(valLow&&head===valLow))continue
        if(valLow&&!valueInSameClauseAsSubject(reading,{subjectKey:'user',roleName:head,valueText:valLow}))continue
        if(deps.some(d=>firstPersonPos.includes(d))||hasPossessiveBefore(head)){
          const hw=byText(head)
          if(hw)return {roleWireId:hw.id,roleName:head,roleKind:rKind,blocked:false}
          if(isUserSet)return {roleWireId:null,roleName:head,roleKind:rKind,blocked:true}
        }
      }
    }
  }
  const fieldName=typeof fieldRef==='string'&&fieldRef.startsWith('field.')?lower(fieldRef.slice(6)):''
  const knownFields=new Set([
    ...(fieldName?[fieldName]:[]),
    ...Object.keys(book?.['talk-unique']??{}).map(lower),
    ...Object.keys(book?.['talk-changeable']??{}).map(lower),
    ...(libIndex?.keys?.()??[])
  ])
  if(isUserSet&&valLow&&Array.isArray(reading)&&!valueInSameClauseAsSubject(reading,{subjectKey:'user',roleName:'',valueText:valLow},knownFields)){
    return {roleWireId:null,roleName:'cross-clause',blocked:true}
  }
  // Step C: 3rd-person human subject guard only when writing a user fact without any 1st-person token.
  if(isUserSet&&Array.isArray(reading)){
    let hasThirdPersonSubject=false
    for(const rows of reading){
      if(!Array.isArray(rows))continue
      const byId=new Map(rows.map(w=>[w.id,w]))
      for(const w of rows){
        if(w.type!=='syntax.clause')continue
        const subjId=get(w,'subject')
        if(!subjId)continue
        const sw=byId.get(subjId)
        const sHead=sw?lower(get(sw,'head')):''
        if(!sHead||!knownFields.has(sHead))hasThirdPersonSubject=true
      }
    }
    if(hasThirdPersonSubject){
      const tokens=reading.flatMap(rows=>(rows?.sourceOrder??[]).map(o=>lower(String(o?.value??'').replaceAll('’',"'"))))
      if(tokens.length&&!tokens.some(t=>FIRST_PERSON.has(t))){
        return {roleWireId:null,roleName:'third-person',blocked:true}
      }
    }
  }
  return null
}

async function linkThirdPartySubject(tx,parentId,roleWireId,roleKind='person'){
  const parent=parentId&&parentId.startsWith('party.')?parentId:'party.user'
  const kind=roleKind==='animal'?'kind.animal':'kind.person'
  await tx.step({type:'tool.frame-link',args:{parent,relation:'relation.role',role:roleWireId,kind}})
  const linked=tx.observations.findLast(w=>w.type==='dialog.subject')
  return linked?.id??null
}

function preserveDialogueFields(prev,next){
  if(!next||!prev)return next
  let out=next
  if(prev.world?.reason&&!out.world?.reason){
    out={...out,world:{...(out.world??emptyWorld()),reason:prev.world.reason}}
  }
  if(prev.talk&&!out.talk)out={...out,talk:prev.talk}
  if(prev.knowledgeFocus&&!out.knowledgeFocus)out={...out,knowledgeFocus:prev.knowledgeFocus}
  if(prev.story&&!out.story)out={...out,story:prev.story}
  if(Array.isArray(prev.history)&&!Array.isArray(out.history))out={...out,history:prev.history}
  if(Number.isInteger(prev.exchangeSeq)&&!Number.isInteger(out.exchangeSeq))out={...out,exchangeSeq:prev.exchangeSeq}
  return out
}

function mergePrepared(base,next){
  const merged={
    ...base,
    world:next.world,
    names:next.names,
    ...(next.interview?{interview:next.interview,interviewView:next.interviewView}:{})
  }
  if(next.current)merged.current=next.current.replace('clock',[clock(merged)])
  return preserveDialogueFields(base,merged)
}

// Clean human-readable knowledge sentence builder (Opus 2G): strips [source] tags into citations[]
// while leaving wireVMTools/knowledge/index.mjs untouched for historical wireVSS lineage tests.
function extractCitations(rawResponse){
  const cites=[],seen=new Set()
  const add=s=>{const t=s.trim();if(t&&!seen.has(t)){seen.add(t);cites.push(t)}}
  for(const m of String(rawResponse??'').matchAll(/\[([^\]]+)\]/g)){
    for(const part of m[1].split(','))add(part)
  }
  return cites
}

function cleanKnowledgeValues(rawLine){
  const segs=String(rawLine??'').split(' / ').map(s=>s.replace(/\s*\[[^\]]+\]\s*/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean)
  const out=[],seen=new Set()
  for(const s of segs){
    for(const part of s.split(',')){
      const clean=part.trim()
      const k=clean.toLowerCase()
      if(clean&&!seen.has(k)){seen.add(k);out.push(clean)}
    }
  }
  return out.join(', ')
}

function capFirst(s){const t=String(s??'').trim();return t?t[0].toUpperCase()+t.slice(1):''}
function indefCap(s){const ch=String(s??'').trim().toLowerCase()[0]??'';return 'aeiou'.includes(ch)?'An':'A'}

function formatSingleKnowledgeLine(val,getCall,subj,subjRaw){
  if(!getCall)return capFirst(val).replace(/\.+$/,'')+'.'
  const field=String(getCall.args?.field??'')
  const dir=String(getCall.args?.direction??'')
  if(field==='kb.capital'&&dir==='direction.out'&&subj)return `${capFirst(val)} is the capital of ${subj}.`
  if(field==='kb.capital'&&dir==='direction.in'&&subj)return `${subj} is the capital of ${capFirst(val)}.`
  if(field==='kb.country'&&dir==='direction.out'&&subj)return `${subj} is in ${capFirst(val)}.`
  if(field==='kb.population'&&subj){
    const n=Number(val.replace(/,/g,''))
    if(Number.isFinite(n)&&n>=1e6){
      const mil=(n/1e6).toFixed(1).replace(/\.0$/,'')
      return `${subj} has a population of about ${mil} million.`
    }
    if(Number.isFinite(n)&&n>=1000){
      return `${subj} has a population of about ${Math.round(n).toLocaleString('en-US')}.`
    }
    return `${subj} has a population of ${val}.`
  }
  if(field==='kb.legs'&&subj)return `${indefCap(subjRaw)} ${subjRaw.toLowerCase()} has ${val} legs.`
  if(field==='kb.eats'&&subj)return `${indefCap(subjRaw)} ${subjRaw.toLowerCase()} eats ${val}.`
  if(field==='kb.habitat'&&subj)return `${indefCap(subjRaw)} ${subjRaw.toLowerCase()} lives in ${val}.`
  if(field==='kb.sound'&&subj)return `${indefCap(subjRaw)} ${subjRaw.toLowerCase()} makes ${indefCap(val).toLowerCase()} ${val} sound.`
  if(field==='kb.baby'&&subj)return `A baby ${subjRaw.toLowerCase()} is ${indefCap(val).toLowerCase()} ${val}.`
  return `${capFirst(val).replace(/\.+$/,'')}.`
}

function formatKnowledgeSentence(rawResponse,{lastBatch,lastGet,getCalls,batchFacts}={}){
  const citations=extractCitations(rawResponse)
  const lines=String(rawResponse??'').split('\n').map(cleanKnowledgeValues).filter(Boolean)
  if(!lines.length)return {body:'',citations}
  const subjRaw=(batchFacts??[]).map(w=>get(w,'subject')).find(Boolean)||get(lastBatch,'matched')||get(lastBatch,'term')||''
  const subj=capFirst(subjRaw)
  if(lastGet&&lines.length===1){
    return {body:formatSingleKnowledgeLine(lines[0],lastGet,subj,subjRaw),citations}
  }
  if(Array.isArray(getCalls)&&getCalls.length===lines.length&&lines.length>1){
    const formatted=lines.map((l,i)=>formatSingleKnowledgeLine(l,getCalls[i],subj,subjRaw))
    return {body:formatted.join('\n'),citations}
  }
  const clean=lines.map(l=>capFirst(l).replace(/\.+$/,'')+'.').join('\n')
  return {body:clean,citations}
}

async function runCalls(runtime,session,reading,proposed,origin,{allowSketch=false,stage='start',turnIndex,initialHistoryLen,inferred=null}={}){
  if(!Array.isArray(proposed)||!proposed.length){
    return {session,calls:[],receipts:[],observations:[],changed:false,sketchResponse:'',toolResponse:'',knowledgeFocus:null,citations:[]}
  }
  const allowed=stage==='reply'?REPLY_OPS:stage==='close'?CLOSE_OPS:PREPARE_OPS
  for(const call of proposed){
    if(!call||!allowed.has(call.type)||(call.type==='tool.draw-sketch'&&!allowSketch)){
      throw Error('Dialogue module '+origin+' is not allowed to call '+String(call?.type)+' at '+stage)
    }
  }
  const isChunker=Boolean(reading?.fromChunker||(Array.isArray(reading)&&reading.some(r=>r?.fromChunker)))
  const wmCarry=inferred?{workingMemory:inferred,grounded:inferred}:{}
  const execRuntime=isChunker?{...runtime,...wmCarry,host:{...runtime.host,...CHUNKER_HOST}}:{...runtime,...wmCarry,host:{...runtime.host,composeKnowledge:true,partialResults:true}}
  let current=session,changed=false,sketchResponse='',toolResponse='',knowledgeFocus=null,didFinish=initialHistoryLen!==undefined&&(session?.interviewHistory?.length??0)>initialHistoryLen
  const calls=[],receipts=[],observations=[]
  const seenFacts=new Set()
  const baseIndex=turnIndex??(session?.index??0)
  const confirmStatuses=[]
  const multiConfirm=proposed.length>=2&&proposed.every(c=>c.type==='tool.frame-confirm')
  const keepTurnHistory=(prev,next)=>{
    const kept=preserveDialogueFields(prev,next)
    if(didFinish&&prev.interviewHistory!==undefined)return {...kept,interviewHistory:prev.interviewHistory}
    didFinish=true
    return kept
  }
  // Execute real tool.knowledge-find / tool.knowledge-get pairs inside one validated VM transaction.
  if(proposed.some(isKnowledgeCall)){
    const runState=current.index===baseIndex?current:{...current,index:baseIndex,
      ...(current.current?{current:current.current.replace('clock',[clock({...current,index:baseIndex})])}:{})}
    const tx=request(execRuntime,runState,reading)
    let lastBatch=null,lastSource=null,lastGet=null,getCount=0,citations=[],customKbReply='',lastFindQuery=''
    const getCalls=[]
    const remaining=[]
    for(const raw of proposed){
      if(!isKnowledgeCall(raw)){remaining.push(raw);continue}
      try{
        let mapped=raw
        if(raw.type==='tool.knowledge-find'){
          lastSource=raw.args?.source??null
          const qw=tx.inputWires.find(w=>w.id===raw.args?.query&&w.type==='vm.value')
          lastFindQuery=qw?String(get(qw,'text')??''):''
          await tx.step(mapped)
          lastBatch=tx.observations.findLast(w=>w.type==='knowledge.batch')
          const wmSessionFind=inferred&&lastFindQuery?matchWorkingMemoryAnswer(inferred,{toolType:'tool.knowledge-find',queryTerm:lastFindQuery}):null
          if(wmSessionFind?.body&&(wmSessionFind.citations??[]).some(s=>s==='session.clause'||s==='world.journal'||s==='world.reason')){
            customKbReply=wmSessionFind.body
            citations=[...new Set([...citations,...(wmSessionFind.citations??[])])]
          }else if(lastBatch&&Number(get(lastBatch,'total')??0)>0&&get(lastBatch,'matched')){
            knowledgeFocus={
              term:get(lastBatch,'matched')||'',
              source:lastSource??get(lastBatch,'source'),
              field:null,
              direction:null,
              turn:baseIndex
            }
          }else if(inferred&&lastFindQuery){
            const wmFind=wmSessionFind??matchWorkingMemoryAnswer(inferred,{toolType:'tool.knowledge-find',queryTerm:lastFindQuery})
            if(wmFind&&wmFind.body){
              customKbReply=wmFind.boardSet?formatCoverForReading(wmFind,reading,readChunks(reading)):wmFind.body
              citations=[...new Set([...citations,...(wmFind.citations??[])])]
            }else{
              const unifiedFind=lookupInferredKnowledge(inferred,lastFindQuery,'other')
              if(unifiedFind&&unifiedFind.kind!=='nothing'&&isDomainCompatibleWithUnified(lastSource,unifiedFind)&&isBroadEntityOverviewQuery(reading,lastFindQuery)){
                customKbReply=unifiedFind.body
                citations=[...new Set([...citations,...unifiedFind.citations])]
              }
            }
          }
        }else if(raw.type==='tool.knowledge-get'){
          const batchId=lastBatch?.id??raw.args?.batch
          const field=raw.args?.field
          const dir=raw.args?.direction
          const guardSubject=(lastBatch?(get(lastBatch,'matched')||get(lastBatch,'term')):'')||lastFindQuery
          const rejectUngroundedSubject=()=>{
            if(!guardSubject||isGroundedKnowledgeGetSubject(reading,guardSubject,current,inferred))return false
            const badCall={type:'tool.knowledge-get',args:{batch:batchId,field,direction:dir}}
            lastGet=badCall;getCalls.push(badCall);getCount++
            knowledgeFocus=null
            const wmFallback=inferred?matchWorkingMemoryAnswer(inferred,{toolType:'tool.knowledge-get',queryTerm:guardSubject,fieldName:field,verdict:{verdict:'unknown'}}):null
            const coverFallback=!wmFallback?.body&&inferred?surfaceWorkingMemoryCover(inferred):null
            if(wmFallback?.body){
              customKbReply=wmFallback.boardSet?formatCoverForReading(wmFallback,reading,readChunks(reading)):wmFallback.body
              citations=[...new Set([...citations,...(wmFallback.citations??[])])]
            }else if(coverFallback?.body){
              customKbReply=formatCoverForReading(coverFallback,reading,readChunks(reading))
              citations=[...new Set([...citations,...(coverFallback.citations??[])])]
            }else{
              customKbReply="I don't know — I don't have enough information to answer that."
            }
            calls.push({...badCall,origin})
            receipts.push({position:calls.length,type:badCall.type,status:'no-evidence',field,direction:dir,batch:batchId,proofCount:0,origin})
            return true
          }
          const isExtField=field==='kb.other'||field==='kb.currency'
          if(isExtField){
            const dirValid=field==='kb.other'?dir==='direction.value':(dir==='direction.out'||dir==='direction.in')
            const batchWire=lastBatch??tx.observations.find(w=>w.type==='knowledge.batch'&&w.id===batchId)??null
            if(!batchWire)throw Error('Missing knowledge.batch handle for '+field)
            if(!dirValid)throw Error('Unsupported direction '+String(dir)+' for '+field)
            mapped={type:'tool.knowledge-get',args:{batch:batchWire.id,field,direction:dir}}
            if(field==='kb.other'){
              const matched=get(batchWire,'matched')||''
              const total=Number(get(batchWire,'total')??0)
              const qTerm=get(batchWire,'term')||lastFindQuery||'that'
              const wmOther=inferred?matchWorkingMemoryAnswer(inferred,{toolType:'tool.knowledge-get',call:mapped,queryTerm:matched||qTerm,fieldName:field}):null
              if(wmOther&&wmOther.body){
                lastGet=mapped;getCalls.push(mapped);getCount++
                customKbReply=wmOther.boardSet?formatCoverForReading(wmOther,reading,readChunks(reading)):wmOther.body
                citations=[...new Set([...citations,...(wmOther.citations??[])])]
                if(matched){
                  knowledgeFocus={
                    term:matched,
                    source:lastSource??get(batchWire,'source'),
                    field,
                    direction:dir,
                    turn:baseIndex
                  }
                }
                calls.push({...mapped,origin})
                receipts.push({position:calls.length,type:mapped.type,status:wmOther.kind==='nothing'?'missing':'done',field,direction:dir,batch:batchWire.id,proofCount:(wmOther.citations??[]).length,citations:wmOther.citations??[],origin})
                continue
              }
              if(rejectUngroundedSubject())continue
              const unified=inferred?lookupInferredKnowledge(inferred,matched||qTerm,field):null
              lastGet=mapped
              getCalls.push(mapped)
              getCount++
              if(unified&&unified.kind!=='nothing'&&isDomainCompatibleWithUnified(lastSource,unified)&&isBroadEntityOverviewQuery(reading,matched||qTerm)){
                customKbReply=unified.body
                citations=[...new Set([...citations,...unified.citations])]
                if(matched||unified.matched){
                  knowledgeFocus={
                    term:unified.matched||matched,
                    source:lastSource??get(batchWire,'source'),
                    field,
                    direction:dir,
                    turn:baseIndex
                  }
                }
                calls.push({...mapped,origin})
                receipts.push({position:calls.length,type:mapped.type,status:'done',field,direction:dir,batch:batchWire.id,proofCount:unified.citations.length,citations:unified.citations,origin})
                continue
              }
              const coverOther=inferred?surfaceWorkingMemoryCover(inferred):null
              if(coverOther?.body){
                customKbReply=formatCoverForReading(coverOther,reading,readChunks(reading))
                citations=[...new Set([...citations,...(coverOther.citations??[])])]
                calls.push({...mapped,origin})
                receipts.push({position:calls.length,type:mapped.type,status:coverOther.kind==='nothing'?'missing':'done',field,direction:dir,batch:batchWire.id,proofCount:(coverOther.citations??[]).length,citations:coverOther.citations??[],origin})
                continue
              }
              const display=matched?capFirst(matched):qTerm
              customKbReply=total>0
                ?`I don’t know — I know ${display}, but I don’t have that on record about it.`
                :`I don’t know — I have nothing on record about “${qTerm}”.`
              if(matched){
                knowledgeFocus={
                  term:matched,
                  source:lastSource??get(batchWire,'source'),
                  field,
                  direction:dir,
                  turn:baseIndex
                }
              }
              calls.push({...mapped,origin})
              receipts.push({position:calls.length,type:mapped.type,status:'missing',field,direction:dir,batch:batchWire.id,proofCount:0,origin})
              continue
            }
            if(rejectUngroundedSubject())continue
            const csIdx=await loadDefaultCommonsense().catch(()=>emptyCommonsense())
            const matched=get(batchWire,'matched')||''
            const term=matched||get(batchWire,'term')||lastFindQuery
            const hit=csIdx.lookupCurrency(term,dir)??(lastFindQuery&&lastFindQuery!==term?csIdx.lookupCurrency(lastFindQuery,dir):null)
            lastGet=mapped
            getCalls.push(mapped)
            getCount++
            if(hit){
              customKbReply=hit.body
              citations=[...new Set([...citations,...hit.citations])]
              if(!hit.ambiguous){
                knowledgeFocus={
                  term:hit.matched||term,
                  source:lastSource??'knowledge.basics',
                  field,
                  direction:dir,
                  turn:baseIndex
                }
              }
              calls.push({...mapped,origin})
              receipts.push({position:calls.length,type:mapped.type,status:hit.ambiguous?'ambiguous':'done',field,direction:dir,batch:batchWire.id,proofCount:hit.citations.length,citations:hit.citations,origin})
            }else{
              customKbReply=`I don’t know — I have no currency on record for “${term||'that'}”.`
              calls.push({...mapped,origin})
              receipts.push({position:calls.length,type:mapped.type,status:'missing',field,direction:dir,batch:batchWire.id,proofCount:0,origin})
            }
            continue
          }
          mapped={type:'tool.knowledge-get',args:{batch:batchId,field,direction:dir}}
          const kbTerm=(lastBatch?(get(lastBatch,'matched')||get(lastBatch,'term')):'')||lastFindQuery
          if(inferred){
            const wmAns=matchWorkingMemoryAnswer(inferred,{toolType:'tool.knowledge-get',call:mapped,queryTerm:kbTerm,fieldName:field})
            if(wmAns&&wmAns.body){
              customKbReply=wmAns.body
              citations=[...new Set([...citations,...(wmAns.citations??[])])]
              lastGet=mapped;getCalls.push(mapped);getCount++
              if(lastBatch){
                knowledgeFocus={
                  term:get(lastBatch,'matched')||get(lastBatch,'term')||kbTerm||'',
                  source:lastSource??get(lastBatch,'source'),
                  field,
                  direction:dir,
                  turn:baseIndex
                }
              }
              calls.push({...mapped,origin})
              receipts.push({position:calls.length,type:mapped.type,status:wmAns.kind==='nothing'?'missing':'done',field,direction:dir,batch:lastBatch?.id??batchId,proofCount:(wmAns.citations??[]).length,citations:wmAns.citations??[],origin})
              continue
            }
          }
          if(rejectUngroundedSubject())continue
          if(inferred&&Array.isArray(inferred.nothings)&&inferred.nothings.length){
            const miss=inferred.nothings.find(n=>n&&n.reason==='no-records'&&n.detail&&lower(n.spanLabel).includes(lower(kbTerm)))
            if(miss){
              customKbReply=miss.detail
              citations=[...new Set([...citations,...(miss.source?[miss.source]:[])])]
              lastGet=mapped;getCalls.push(mapped);getCount++
              calls.push({...mapped,origin})
              receipts.push({position:calls.length,type:mapped.type,status:'missing',field,direction:dir,batch:lastBatch?.id??batchId,proofCount:0,origin})
              continue
            }
          }
          const unifiedKb=inferred?lookupInferredKnowledge(inferred,kbTerm,field):null
          if(unifiedKb&&unifiedKb.kind!=='nothing'){
            customKbReply=unifiedKb.body
            citations=[...new Set([...citations,...unifiedKb.citations])]
            lastGet=mapped
            getCalls.push(mapped)
            getCount++
            if(lastBatch){
              knowledgeFocus={
                term:unifiedKb.matched||get(lastBatch,'matched')||get(lastBatch,'term')||'',
                source:lastSource??get(lastBatch,'source'),
                field,
                direction:dir,
                turn:baseIndex
              }
            }
            calls.push({...mapped,origin})
            receipts.push({position:calls.length,type:mapped.type,status:'done',field,direction:dir,batch:lastBatch?.id??batchId,proofCount:unifiedKb.citations.length,citations:unifiedKb.citations,origin})
            continue
          }
          await tx.step(mapped)
          lastGet=mapped
          getCalls.push(mapped)
          getCount++
          if(lastBatch){
            knowledgeFocus={
              term:get(lastBatch,'matched')||get(lastBatch,'term')||'',
              source:lastSource??get(lastBatch,'source'),
              field,
              direction:dir,
              turn:baseIndex
            }
          }
        }
        calls.push({...mapped,origin})
      }catch(e){
        observations.push(...tx.observations)
        if(knowledgeFocus)current={...current,knowledgeFocus}
        if(lastBatch){
          const total=Number(get(lastBatch,'total')??0)
          const matched=get(lastBatch,'matched')||''
          const qDisplay=lastFindQuery||matched||get(lastBatch,'term')||'that'
          const failedField=raw.type==='tool.knowledge-get'?String(raw.args?.field??''):''
          const wmErr=inferred?matchWorkingMemoryAnswer(inferred,{toolType:'tool.knowledge-get',queryTerm:matched||qDisplay,fieldName:failedField,verdict:{verdict:'unknown'}}):null
          const allowBroadErr=(!failedField||failedField==='kb.other')&&isBroadEntityOverviewQuery(reading,matched||qDisplay)
          const rawUnifiedErr=!wmErr?.body&&inferred&&(failedField&&failedField!=='kb.other'||allowBroadErr)
            ?lookupInferredKnowledge(inferred,matched||qDisplay,failedField||'other')
            :null
          const unifiedErr=rawUnifiedErr&&isDomainCompatibleWithUnified(lastSource,rawUnifiedErr)?rawUnifiedErr:null
          const coverErr=!wmErr?.body&&!unifiedErr&&inferred?surfaceWorkingMemoryCover(inferred):null
          if(wmErr&&wmErr.body){
            toolResponse=wmErr.boardSet?formatCoverForReading(wmErr,reading,readChunks(reading)):wmErr.body
            citations=[...new Set([...citations,...(wmErr.citations??[])])]
          }else if(unifiedErr&&unifiedErr.kind!=='nothing'){
            toolResponse=unifiedErr.body
            citations=[...new Set([...citations,...unifiedErr.citations])]
          }else if(coverErr?.body){
            toolResponse=formatCoverForReading(coverErr,reading,readChunks(reading))
            citations=[...new Set([...citations,...(coverErr.citations??[])])]
          }else{
            toolResponse=total===0
              ?`I don’t know — I have nothing on record about “${qDisplay}”.`
              :`I don’t know — I know ${capFirst(matched||qDisplay)}, but I don’t have that detail on record.`
          }
        }else if(readingHasQuestion(reading,readChunks(reading))){
          toolResponse="I don't know — I don't have enough information to answer that."
        }
        return {session:current,calls,receipts:[{issue:e.message,origin}],observations,changed,sketchResponse,toolResponse,knowledgeFocus,citations}
      }
    }
    const res=tx.finish()
    if(res.receipts?.length)receipts.push(...res.receipts.map(r=>({...r,origin})))
    else if(res.error)receipts.push({issue:res.error,origin})
    const allObs=tx.observations?.length?tx.observations:(res.observations??[])
    if(allObs.length)observations.push(...allObs)
    if(!res.error&&res.session){
      const targetIndex=stage==='close'?baseIndex+2:(session?.index??res.session.index)
      const next=res.session.index===targetIndex?res.session:{
        ...res.session,
        index:targetIndex,
        ...(res.session.current?{current:res.session.current.replace('clock',[clock({...res.session,index:targetIndex})])}:{})
      }
      current=keepTurnHistory(current,next)
      if(knowledgeFocus)current={...current,knowledgeFocus}
      const batchFacts=lastBatch?allObs.filter(w=>w.type==='knowledge.fact'&&get(w,'batch')===lastBatch.id):[]
      if(customKbReply){
        toolResponse=customKbReply
      }else if(res.response){
        const formatted=formatKnowledgeSentence(res.response,{lastBatch,lastGet:getCount===1?lastGet:null,getCalls,batchFacts})
        toolResponse=formatted.body||res.response
        citations=formatted.citations
      }else if(lastBatch){
        const term=get(lastBatch,'term')||get(lastBatch,'matched')||'that'
        const wmBatch=inferred?matchWorkingMemoryAnswer(inferred,{toolType:'tool.knowledge-find',queryTerm:get(lastBatch,'matched')||term}):null
        if(wmBatch&&wmBatch.body){
          toolResponse=wmBatch.body
          citations=[...new Set([...citations,...(wmBatch.citations??[])])]
        }else if(Number(get(lastBatch,'total')??0)===0||batchFacts.length===0){
          toolResponse=`I don’t know — I have nothing on record about “${term}”.`
        }else{
          const matched=lower(get(lastBatch,'matched')||get(lastBatch,'term')||'')
          const seenLines=new Set(),lines=[],cSet=new Set()
          for(const f of batchFacts){
            if(matched&&lower(get(f,'subject'))!==matched)continue
            const vals=all(f,'value').join(', ')
            for(const s of all(f,'source'))cSet.add(s)
            if(vals&&!seenLines.has(vals.toLowerCase())){seenLines.add(vals.toLowerCase());lines.push(capFirst(vals)+'.')}
          }
          if(lines.length){toolResponse=lines.join('\n');citations=[...cSet]}
        }
      }
    }
    proposed=remaining
    if(!proposed.length)return {session:current,calls,receipts,observations,changed,sketchResponse,toolResponse,knowledgeFocus,citations}
  }
  if(multiConfirm){
    const runState=current.index===baseIndex?current:{...current,index:baseIndex,
      ...(current.current?{current:current.current.replace('clock',[clock({...current,index:baseIndex})])}:{})}
    const tx=request(execRuntime,runState,reading)
    let res,lastFinding=null
    try{
      for(const raw of proposed){
        const {skip,mapped}=prepareCall(current,raw,tx.inputWires)
        if(skip)continue
        await tx.step(mapped)
        const finding=tx.observations.findLast(w=>w.type==='dialog.finding')
        if(!finding)throw Error('Missing dialog.finding from '+mapped.type)
        lastFinding=finding
        const status=get(finding,'status')
        calls.push({...mapped,origin})
        confirmStatuses.push(status)
        if(status==='no')break
      }
      if(lastFinding)await tx.step({type:'tool.dialog-report',args:{finding:lastFinding.id}})
      res=tx.finish()
    }catch(e){
      res={error:e.message,observations:tx.observations,receipts:[]}
    }
    if(res.receipts?.length)receipts.push(...res.receipts.map(r=>({...r,origin})))
    else if(res.error)receipts.push({issue:res.error,origin})
    if(res.observations?.length)observations.push(...res.observations)
    if(!res.error&&res.session){
      const targetIndex=stage==='close'?baseIndex+2:(session?.index??res.session.index)
      const next=res.session.index===targetIndex?res.session:{
        ...res.session,
        index:targetIndex,
        ...(res.session.current?{current:res.session.current.replace('clock',[clock({...res.session,index:targetIndex})])}:{})
      }
      current=keepTurnHistory(current,next)
      if(res.response)toolResponse=res.response
    }
    if(confirmStatuses.length){
      if(confirmStatuses.some(s=>s==='no'))toolResponse=reportBook.report.no
      else if(confirmStatuses.length===proposed.length&&confirmStatuses.every(s=>s==='yes'))toolResponse=reportBook.report.yes
      else toolResponse=reportBook.report.unknown
    }
    return {session:current,calls,receipts,observations,changed,sketchResponse,toolResponse,knowledgeFocus}
  }
  const talkBook=runtime?.host?.book??runtime?.lib?.config?.book??runtime?.lib?.book??null
  const roleAdditions=runtime?.host?.roleAdditions??null
  for(const raw of proposed){
    const runState=current.index===baseIndex?current:{...current,index:baseIndex,
      ...(current.current?{current:current.current.replace('clock',[clock({...current,index:baseIndex})])}:{})}
    const tx=request(execRuntime,runState,reading)
    const isFrameOp=raw.type==='tool.frame-set'||raw.type==='tool.frame-lookup'||raw.type==='tool.frame-confirm'
    const isUserSubject=isFrameOp&&(!raw.args?.subject||raw.args?.subject==='party.user')
    const roleInfo=isFrameOp?findRoleWire(tx,raw.args?.role,raw.args?.value,reading,talkBook,roleAdditions,raw.args?.field,isUserSubject,raw.type==='tool.frame-set'&&isUserSubject,execRuntime?.lib?.index):null
    if(roleInfo?.blocked){
      receipts.push({issue:'Fact belongs to a third party ('+roleInfo.roleName+'), not the visitor',origin})
      continue
    }
    let linkedSubjectId=null
    if(roleInfo?.roleWireId){
      try{
        linkedSubjectId=await linkThirdPartySubject(tx,raw.args?.subject,roleInfo.roleWireId,roleInfo.roleKind)
      }catch(e){
        receipts.push({issue:e.message,origin})
        continue
      }
    }
    const {skip,mapped}=prepareCall(current,raw,tx.inputWires,linkedSubjectId)
    if(skip)continue
    if(mapped.type==='tool.frame-lookup'||mapped.type==='tool.frame-confirm'){
      let res,status='unknown'
      try{
        await tx.step(mapped)
        const finding=tx.observations.findLast(w=>w.type==='dialog.finding')
        if(!finding)throw Error('Missing dialog.finding from '+mapped.type)
        status=get(finding,'status')
        await tx.step({type:'tool.dialog-report',args:{finding:finding.id}})
        res=tx.finish()
      }catch(e){
        res={error:e.message,observations:tx.observations,receipts:[]}
      }
      const taggedCall={...mapped,origin}
      calls.push(taggedCall)
      if(res.receipts?.length)receipts.push(...res.receipts.map(r=>({...r,origin})))
    else if(res.error)receipts.push({issue:res.error,origin})
      if(res.observations?.length)observations.push(...res.observations)
      if(!res.error&&res.session){
        const targetIndex=stage==='close'?baseIndex+2:(session?.index??res.session.index)
        const next=res.session.index===targetIndex?res.session:{
          ...res.session,
          index:targetIndex,
          ...(res.session.current?{current:res.session.current.replace('clock',[clock({...res.session,index:targetIndex})])}:{})
        }
        current=keepTurnHistory(current,next)
        if(res.response)toolResponse=res.response
      }
      if(inferred&&mapped.type==='tool.frame-lookup'&&status==='unknown'){
        const subjKey=String(mapped.args?.subject??'').startsWith('party.')?mapped.args.subject.slice(6):mapped.args?.subject
        const wmHist=matchWorkingMemoryAnswer(inferred,{toolType:'tool.frame-lookup',call:mapped,fieldName:mapped.args?.field,verdict:{verdict:'unknown'}})
        if(wmHist&&wmHist.body&&(wmHist.item?.rel==='previous_label'||wmHist.item?.rel==='deleted'||(wmHist.citations??[]).some(s=>s==='session.clause'||s==='world.journal'||s==='world.reason'))){
          toolResponse=wmHist.body
        }else{
          const unifiedFrame=lookupInferredFrame(inferred,roleInfo?.roleName||subjKey,mapped.args?.field)??lookupInferredFrame(inferred,subjKey,mapped.args?.field)
          if(unifiedFrame&&unifiedFrame.status==='known'&&unifiedFrame.value){
            toolResponse=unifiedFrame.value+(unifiedFrame.source?' ['+unifiedFrame.source+']':'')
          }
        }
      }
      if(mapped.type==='tool.frame-confirm')confirmStatuses.push(status)
      continue
    }
    if(mapped.type==='tool.frame-set'){
      const val=resolveLiteral(tx.inputWires,mapped.args.value)
      const fk=JSON.stringify([linkedSubjectId??mapped.args.subject,roleInfo?.roleName??'',mapped.args.field,lower(val)])
      if(seenFacts.has(fk))continue
      seenFacts.add(fk)
    }
    let step=0
    const execCall=mapped.type==='tool.profile-infer'?{...mapped,byTool:true}:mapped
    let res
    if(linkedSubjectId){
      try{
        await tx.step(execCall)
        res=tx.finish()
      }catch(e){
        res={error:e.message,observations:tx.observations,receipts:[]}
      }
    }else{
      res=await tx.predict({begin:()=>()=>step++===0?execCall:null})
    }
    const taggedCall={...mapped,origin}
    calls.push(taggedCall)
    if(res.receipts?.length)receipts.push(...res.receipts.map(r=>({...r,origin})))
    else if(res.error)receipts.push({issue:res.error,origin})
    if(res.observations?.length)observations.push(...res.observations)
    if(!res.error&&!res.cancelled&&res.session){
      if(stage==='prepare'){
        current=mergePrepared(current,res.session)
      }else{
        const targetIndex=stage==='close'?baseIndex+2:(session?.index??res.session.index)
        const next=res.session.index===targetIndex?res.session:{
          ...res.session,
          index:targetIndex,
          ...(res.session.current?{current:res.session.current.replace('clock',[clock({...res.session,index:targetIndex})])}:{})
        }
        current=keepTurnHistory(current,next)
      }
      if(mapped.type==='tool.draw-sketch'){
        if(res.changed){
          changed=true
          if(res.response)sketchResponse=res.response
        }
      }else{
        if(res.response)toolResponse=res.response
        if(res.changed)changed=true
      }
    }
  }
  return {session:current,calls,receipts,observations,changed,sketchResponse,toolResponse,knowledgeFocus}
}

export async function dialogStart(runtime,state,reading){
  const modules=activeModules(runtime)
  if(!modules.length)return {active:false,closed:false,session:state,calls:[],receipts:[],observations:[],events:[]}
  const chunks=readChunks(reading)
  const messageQuestion=readingHasQuestion(reading,chunks)
  let current=state
  const calls=[],receipts=[],observations=[],events=[]
  for(const mod of modules){
    if(typeof mod.start!=='function')continue
    const inferred=runtime?.workingMemory??runtime?.grounded??runtime?.inferred??getCachedWorkingMemory(current,reading)??current?.workingMemory??current?.inferred??null
    const ctx=buildContext(current,reading,chunks,{sceneEmpty:!((state?.scene?.objects??[]).length),inferred,groundedContext:Boolean(runtime?.host?.groundedContext??current?.groundedContext)},inferred)
    const decision=await mod.start(ctx)
    if(!decision||decision.action==='pass'){
      if(decision?.talk)current={...current,talk:decision.talk}
      if(decision?.doubt)events.push({module:mod.name,origin:mod.name,stage:'start',action:'pass',doubt:decision.doubt})
      continue
    }
    if(decision.action==='prepare'){
      const ran=await runCalls(runtime,current,reading,decision.calls,mod.name,{allowSketch:false,stage:'prepare',turnIndex:state?.index??0,inferred})
      current=decision.talk?{...ran.session,talk:decision.talk}:ran.session
      calls.push(...ran.calls)
      receipts.push(...ran.receipts)
      observations.push(...ran.observations)
      events.push({module:mod.name,origin:mod.name,stage:'start',action:'prepare',calls:ran.calls,receipts:ran.receipts,...(decision.doubt?{doubt:decision.doubt}:{})})
      continue
    }
    if(decision.action==='close'){
      const proposed=decision.calls??[]
      const reasonProposed=proposed.filter(isReasonCall).map(c=>({...c,origin:mod.name}))
      const ordinaryProposed=proposed.filter(c=>!isReasonCall(c))
      const ran=await runCalls(runtime,current,reading,ordinaryProposed,mod.name,{allowSketch:false,stage:'close',turnIndex:state?.index??0,inferred})
      const finalReply=decision.useToolReply&&ran.toolResponse?ran.toolResponse:decision.reply
      if(typeof finalReply!=='string'||!finalReply.trim()){
        if(decision.useToolReply)continue
        throw Error('Dialogue module '+mod.name+' closed without a reply')
      }
      const nextIndex=(state?.index??0)+2
      let closedSession=ran.session.index===nextIndex?ran.session:{
        ...ran.session,
        index:nextIndex,
        ...(ran.session.current?{current:ran.session.current.replace('clock',[clock({...ran.session,index:nextIndex})])}:{})
      }
      if(decision.world)closedSession={...closedSession,world:decision.world}
      if(decision.talk)closedSession={...closedSession,talk:decision.talk}
      if(ran.knowledgeFocus)closedSession={...closedSession,knowledgeFocus:ran.knowledgeFocus}
      calls.push(...reasonProposed,...ran.calls)
      receipts.push(...ran.receipts)
      observations.push(...ran.observations)
      const entry={module:mod.name,origin:mod.name,stage:'start',action:'close',calls:[...reasonProposed,...ran.calls],receipts:ran.receipts,reply:finalReply,
        ...(decision.say?{say:decision.say}:{}),...(decision.verdict?{verdict:decision.verdict}:{}),...(decision.doubt?{doubt:decision.doubt}:{})}
      events.push(entry)
      const result={
        session:closedSession,
        decisions:0,
        calls,
        receipts,
        observations,
        changed:false,
        response:finalReply,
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

export async function dialogStartPart(runtime,state,reading,meta={}){
  const modules=activeModules(runtime)
  if(!modules.length)return {active:false,closed:false,session:state,calls:[],receipts:[],observations:[],events:[]}
  const chunks=readChunks(reading)
  const messageQuestion=readingHasQuestion(reading,chunks)
  let current=state
  const calls=[],receipts=[],observations=[],events=[]
  for(const mod of modules){
    const hook=typeof mod.startPart==='function'?mod.startPart:mod.start
    if(typeof hook!=='function')continue
    const inferred=meta.workingMemory??meta.inferred??runtime?.workingMemory??runtime?.grounded??runtime?.inferred??getCachedWorkingMemory(current,reading)??current?.workingMemory??current?.inferred??null
    const ctx=buildContext(current,reading,chunks,{
      scene:meta.scene??state?.scene??null,
      partIndex:meta.partIndex??0,
      partCount:meta.partCount??1,
      mentionsBoardNode:meta.mentionsBoardNode,
      inferred,
      groundedContext:Boolean(meta.groundedContext??runtime?.host?.groundedContext??current?.groundedContext)
    },inferred)
    const decision=await hook(ctx)
    if(!decision||decision.action==='pass'){
      if(decision?.world)current={...current,world:decision.world}
      if(decision?.talk)current={...current,talk:decision.talk}
      if(decision?.doubt)events.push({module:mod.name,origin:mod.name,stage:'startPart',action:'pass',doubt:decision.doubt})
      continue
    }
    if(decision.action==='close'){
      const proposed=decision.calls??[]
      const reasonProposed=proposed.filter(isReasonCall).map(c=>({...c,origin:mod.name}))
      const ordinaryProposed=proposed.filter(c=>!isReasonCall(c))
      const ran=await runCalls(runtime,current,reading,ordinaryProposed,mod.name,{allowSketch:false,stage:'close',turnIndex:state?.index??0,inferred})
      const finalReply=decision.useToolReply&&ran.toolResponse?ran.toolResponse:decision.reply
      if(typeof finalReply!=='string'||!finalReply.trim()){
        if(decision.useToolReply)continue
        throw Error('Dialogue module '+mod.name+' closed part without a reply')
      }
      let nextSession=ran.session
      if(decision.world)nextSession={...nextSession,world:decision.world}
      if(decision.talk)nextSession={...nextSession,talk:decision.talk}
      if(ran.knowledgeFocus)nextSession={...nextSession,knowledgeFocus:ran.knowledgeFocus}
      calls.push(...reasonProposed,...ran.calls)
      receipts.push(...ran.receipts)
      observations.push(...ran.observations)
      const entry={module:mod.name,origin:mod.name,stage:'startPart',action:'close',calls:[...reasonProposed,...ran.calls],receipts:ran.receipts,reply:finalReply,
        ...(decision.say?{say:decision.say}:{}),...(decision.verdict?{verdict:decision.verdict}:{}),...(decision.doubt?{doubt:decision.doubt}:{})}
      events.push(entry)
      const result={
        session:nextSession,
        decisions:0,
        calls,
        receipts,
        observations,
        changed:false,
        response:finalReply,
        presentation:{text:finalReply,sources:[mod.name],citations:[],knowledge:Boolean(ran.knowledgeFocus)},
        origin:mod.name,
        closedBy:mod.name,
        dialog:events,
        ...(mod.name==='smallTalk'?{smallTalk:entry}:{})
      }
      return {active:true,closed:true,session:nextSession,result,calls,receipts,observations,events}
    }
    throw Error('Invalid dialog-start-part action from '+mod.name+': '+String(decision.action))
  }
  return {active:true,closed:false,session:current,calls,receipts,observations,events}
}

export async function dialogReply(runtime,before,reading,result,started,priorReply){
  const modules=activeModules(runtime)
  if(!modules.length||result?.cancelled)return result
  const chunks=readChunks(reading)
  const messageQuestion=readingHasQuestion(reading,chunks)
  const policyCalls=result.calls??[]
  const startCalls=started?.calls??[]
  const startReceipts=started?.receipts??[]
  const startObs=started?.observations??[]
  const events=[...(started?.events??[])]
  const status=classifyOutcome(result,policyCalls,before)
  const partReadings=Array.isArray(result.partReadings)&&result.partReadings.length===reading.length?result.partReadings:null
  const hasCircuits=Array.isArray(result.circuits)&&result.circuits.length>0
  const unhandledParts=hasCircuits
    ?result.circuits.flatMap((c,i)=>{
      const ps=classifyOutcome(c,c.calls)
      const pReading=partReadings?.[i]??c.partReading??(Array.isArray(result.partReadings)?result.partReadings[i]:null)??(result.circuits.length===reading.length?[reading[i]]:reading)
      const pChunks=Array.isArray(pReading)&&pReading.every(Array.isArray)?pReading.map(rows=>groupsOf(rows)):chunks
      return ps.nothing&&!ps.protectedReply?[{index:i+1,circuitIndex:i,reading:pReading,chunks:pChunks,calls:c.calls??[],workingMemory:c.workingMemory??c.inferred??null}]:[]
    })
    :status.nothing&&!status.protectedReply
      ?[{index:1,circuitIndex:0,reading,chunks,calls:policyCalls,workingMemory:result.workingMemory??result.inferred??null}]
      :[]
  let current=preserveDialogueFields(before,result.error?before:(result.session??before))
  const extraCalls=[],extraReceipts=[],extraObs=[]
  let changed=Boolean(result.changed)
  let response=result.error?'':(priorReply??result.response??'')
  let replaced=false
  let spoke=false
  let smallTalkEntry=events.find(e=>e.module==='smallTalk')
  const turnIndex=before?.index??0
  const initialHistoryLen=before?.interviewHistory?.length??0
  const updatedCircuits=hasCircuits?result.circuits.map(c=>({...c})):null
  const handledPartIndices=new Set()

  // Extract operand text values for tool.reason-calc workingMemory verification (Opus #9 §4a).
  const calcOperandsOf=decision=>{
    const wires=Array.isArray(decision?.inputWires)?decision.inputWires:[]
    const calcCall=(decision?.calls??[]).find(c=>c?.type==='tool.reason-calc')
    if(!calcCall)return []
    return [calcCall.args?.a,calcCall.args?.b]
      .map(id=>wires.find(w=>w?.id===id&&w?.type==='vm.value'))
      .filter(Boolean)
      .map(w=>String(get(w,'text')??''))
  }
  const wmOverrideForDecision=(wm,decision)=>{
    if(!wm||!decision||decision.action!=='reply'||decision.useToolReply)return null
    const dCalls=Array.isArray(decision.calls)?decision.calls:[]
    if(!dCalls.some(isReasonCall))return null
    const matched=matchWorkingMemoryAnswer(wm,{
      calls:dCalls,
      operandTexts:calcOperandsOf(decision),
      verdict:decision.verdict??null
    })
    if(!matched||!matched.body)return null
    return matched
  }
  const sameStateRef=(a,b)=>a.world===b.world&&a.scene===b.scene&&a.story===b.story&&a.knowledgeFocus===b.knowledgeFocus&&a.history===b.history
  const stateSnap=s=>({world:s?.world,scene:s?.scene,story:s?.story,knowledgeFocus:s?.knowledgeFocus,history:s?.history})

  // Sequential per-part delegation: for every part that textVSA delegated (nothing && !protectedReply),
  // run dialogue modules in order, advancing world (journal + world.reason), talk, knowledgeFocus, and scene.
  // Astra #9 §3: keep each part's own workingMemory; rebuild it against updated `current` if an earlier
  // delegated part mutated sessionState; NEVER fall back to whole-message result.workingMemory!
  if(unhandledParts.length>0&&hasCircuits&&result.circuits.length>1){
    let prevSnap=stateSnap(current)
    let stateMutated=false
    for(const part of unhandledParts){
      const curSnap=stateSnap(current)
      if(!sameStateRef(prevSnap,curSnap)){stateMutated=true;prevSnap=curSnap}
      let pInferred=part.workingMemory??getCachedWorkingMemory(current,part.reading)??null
      if(stateMutated&&runtime?.host?.groundedContext===true){
        pInferred=await buildWorkingMemory(runtime,current,part.reading)
        part.workingMemory=pInferred
      }
      let partReasonPrepared=false
      for(const mod of modules){
        if(typeof mod.reply!=='function')continue
        const pCtx=buildContext(current,part.reading,part.chunks,{
          mentionsBoardNode:partMentionsBoardNode(part.reading,current?.scene??before?.scene??null),
          sceneEmpty:!((current?.scene?.objects??before?.scene?.objects??[]).length),
          turnIndex,
          calls:[...startCalls,...policyCalls,...extraCalls],
          policyCalls:[...part.calls],
          receipts:[...startReceipts,...(result.receipts??[]),...extraReceipts],
          unhandledParts:[part],
          delegatedPart:true,
          messageQuestion,
          reasonPrepared:partReasonPrepared,
          partIndex:part.circuitIndex,
          partCount:result.circuits.length,
          hasReply:Boolean(response.trim()),
          replyState:current?.story?.reply??null,
          inferred:pInferred,
          groundedContext:Boolean(runtime?.host?.groundedContext??current?.groundedContext),
          outcome:'nothing',changed:false,answered:false,refused:false,nothing:true,
          unchanged:false,question:false,error:false,protectedReply:false
        },pInferred)
        const decision=await mod.reply(pCtx)
        if(!decision||decision.action==='pass'){
          if(decision?.world)current={...current,world:decision.world}
          if(decision?.talk)current={...current,talk:decision.talk}
          if(decision?.doubt){
            const entry={module:mod.name,origin:mod.name,stage:'reply',part:part.index,action:'pass',doubt:decision.doubt}
            events.push(entry)
            if(mod.name==='smallTalk')smallTalkEntry=entry
          }
          continue
        }
        if(decision.action==='close')throw Error('Dialogue module '+mod.name+' may not close at reply')
        if(decision.action!=='prepare'&&decision.action!=='reply'){
          throw Error('Invalid dialog-reply action from '+mod.name+': '+String(decision.action))
        }
        const proposed=decision.calls??[]
        const reasonProposed=proposed.filter(isReasonCall).map(c=>({...c,origin:mod.name}))
        const ordinaryProposed=proposed.filter(c=>!isReasonCall(c))
        if(decision.action==='prepare'&&reasonProposed.length>0)partReasonPrepared=true
        const allowSketch=runtime?.host?.sketching!==false&&!messageQuestion
        const ran=await runCalls(runtime,current,part.reading,ordinaryProposed,mod.name,{
          allowSketch,stage:'reply',turnIndex,initialHistoryLen,inferred:pInferred
        })
        current=ran.session
        if(decision.world)current={...current,world:decision.world}
        if(decision.talk&&decision.action!=='prepare')current={...current,talk:decision.talk}
        if(ran.knowledgeFocus)current={...current,knowledgeFocus:ran.knowledgeFocus}
        if(ran.changed){
          changed=true
          if(current.talk)current={...current,talk:{...current.talk,sinceDraw:0}}
        }
        const pCalls=[...reasonProposed,...ran.calls]
        extraCalls.push(...pCalls)
        extraReceipts.push(...ran.receipts)
        extraObs.push(...ran.observations)
        const wmHit=wmOverrideForDecision(pInferred,decision)
        const wording=wmHit?.body?wmHit.body:
          decision.useToolReply&&ran.toolResponse?ran.toolResponse:
          (decision.action==='reply'&&typeof decision.reply==='string'?decision.reply.trim():'')
        const finalPartText=ran.sketchResponse&&wording?joinLines([ran.sketchResponse,wording]):(ran.sketchResponse||wording)
        if(finalPartText&&decision.replace){
          updatedCircuits[part.circuitIndex]={
            ...updatedCircuits[part.circuitIndex],
            origin:mod.name,
            closedBy:mod.name,
            calls:[...part.calls,...pCalls],
            response:finalPartText,
            presentation:{text:finalPartText,sources:[mod.name],citations:wmHit?.citations??ran.citations??[],knowledge:Boolean(ran.knowledgeFocus)}
          }
          handledPartIndices.add(part.circuitIndex)
          replaced=true
          spoke=true
        }
        const entry={
          module:mod.name,origin:mod.name,stage:'reply',part:part.index,action:decision.action,
          calls:pCalls,receipts:ran.receipts,replaced:Boolean(finalPartText&&decision.replace),reply:finalPartText,
          ...(decision.say?{say:decision.say}:{}),...(decision.verdict?{verdict:decision.verdict}:{}),...(decision.doubt?{doubt:decision.doubt}:{}),
          ...(wmHit?.citations?.length?{citations:wmHit.citations}:{})
        }
        events.push(entry)
        if(mod.name==='smallTalk')smallTalkEntry=entry
        if(handledPartIndices.has(part.circuitIndex))break
      }
    }
    if(spoke){
      const hasNonAckAnswer=updatedCircuits.some((c,idx)=>handledPartIndices.has(idx)&&c.origin!=='ack-fallback'&&c.response&&c.response.trim()!=='Noted.')
      const circuitLines=updatedCircuits.map((c,idx)=>{
        const txt=c.response??''
        if(hasNonAckAnswer&&txt.trim()==='Noted.'&&(c.origin==='ack-fallback'||!handledPartIndices.has(idx)))return ''
        return txt
      })
      response=joinLines(circuitLines)
    }
    const allCalls=[...startCalls,...policyCalls,...extraCalls]
    const allReceipts=[...startReceipts,...(result.receipts??[]),...extraReceipts]
    const allObs=[...startObs,...(result.observations??[]),...extraObs]
    return {
      ...result,
      circuits:updatedCircuits,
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

  let turnReasonPrepared=false
  for(const mod of modules){
    if(typeof mod.reply!=='function')continue
    const turnInferred=result.workingMemory??result.inferred??runtime?.workingMemory??runtime?.grounded??runtime?.inferred??getCachedWorkingMemory(current,reading)??current?.workingMemory??current?.inferred??null
    const ctx=buildContext(current,reading,chunks,{
      mentionsBoardNode:partMentionsBoardNode(reading,current?.scene??before?.scene??null),
      sceneEmpty:!((current?.scene?.objects??before?.scene?.objects??[]).length),
      turnIndex,
      calls:[...startCalls,...policyCalls,...extraCalls],
      policyCalls:[...policyCalls],
      receipts:[...startReceipts,...(result.receipts??[]),...extraReceipts],
      unhandledParts:[...unhandledParts],
      messageQuestion,
      reasonPrepared:turnReasonPrepared,
      hasReply:Boolean(response.trim()),
      replyState:current?.story?.reply??null,
      inferred:turnInferred,
      groundedContext:Boolean(runtime?.host?.groundedContext??current?.groundedContext),
      ...status
    },turnInferred)
    const decision=await mod.reply(ctx)
    if(!decision||decision.action==='pass'){
      if(decision?.world)current={...current,world:decision.world}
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
    const proposed=decision.calls??[]
    const reasonProposed=proposed.filter(isReasonCall).map(c=>({...c,origin:mod.name}))
    const ordinaryProposed=proposed.filter(c=>!isReasonCall(c))
    if(decision.action==='prepare'&&reasonProposed.length>0)turnReasonPrepared=true
    const allowSketch=status.nothing&&runtime?.host?.sketching!==false&&!messageQuestion
    const ran=await runCalls(runtime,current,reading,ordinaryProposed,mod.name,{
      allowSketch,stage:'reply',turnIndex,initialHistoryLen,inferred:turnInferred
    })
    current=ran.session
    if(decision.world)current={...current,world:decision.world}
    if(decision.talk&&decision.action!=='prepare')current={...current,talk:decision.talk}
    if(ran.knowledgeFocus)current={...current,knowledgeFocus:ran.knowledgeFocus}
    if(ran.changed){
      changed=true
      if(current.talk)current={...current,talk:{...current.talk,sinceDraw:0}}
    }
    const modCalls=[...reasonProposed,...ran.calls]
    extraCalls.push(...modCalls)
    extraReceipts.push(...ran.receipts)
    extraObs.push(...ran.observations)
    const wmHit=wmOverrideForDecision(turnInferred,decision)
    const wording=wmHit?.body?wmHit.body:
      decision.useToolReply&&ran.toolResponse?ran.toolResponse:
      (decision.action==='reply'&&typeof decision.reply==='string'?decision.reply.trim():'')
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
      const canReplace=Boolean(decision.replace)&&status.nothing&&!status.protectedReply&&!replaced
      if(canReplace){
        response=ran.sketchResponse
        replaced=true
        didReplace=true
        spoke=true
      }else if(!status.error){
        response=joinLines([response,ran.sketchResponse])
        spoke=true
      }
    }
    const entry={
      module:mod.name,
      origin:mod.name,
      stage:'reply',
      action:decision.action,
      calls:modCalls,
      receipts:ran.receipts,
      replaced:didReplace,
      reply:wording,
      ...(decision.say?{say:decision.say}:{}),
      ...(decision.verdict?{verdict:decision.verdict}:{}),
      ...(decision.doubt?{doubt:decision.doubt}:{}),
      ...(wmHit?.citations?.length?{citations:wmHit.citations}:(ran.citations?.length?{citations:ran.citations}:{}))
    }
    events.push(entry)
    if(mod.name==='smallTalk')smallTalkEntry=entry
    if(didReplace&&reasonProposed.length)break
    if(didReplace&&decision.useToolReply)break
  }

  const allCalls=[...startCalls,...policyCalls,...extraCalls]
  const allReceipts=[...startReceipts,...(result.receipts??[]),...extraReceipts]
  const allObs=[...startObs,...(result.observations??[]),...extraObs]
  const modified=startCalls.length>0||extraCalls.length>0||spoke||current!==(result.error?before:(result.session??before))
  if(!modified&&!events.length)return result
  const allCitations=[...new Set(events.flatMap(e=>e.citations??[]))]
  return {
    ...result,
    session:current,
    changed,
    calls:allCalls,
    receipts:allReceipts,
    observations:allObs,
    ...(spoke?{response}:{}),
    ...(spoke&&allCitations.length?{presentation:{...(result.presentation??{}),text:response,citations:allCitations,knowledge:Boolean(current?.knowledgeFocus)}}:{}),
    dialog:events,
    dialogReplaced:replaced,
    dialogSpoke:spoke,
    ...(smallTalkEntry?{smallTalk:smallTalkEntry}:{})
  }
}

export function ackFallbackModule(acknowledge){
  const bareGrunts=new Set(['Aye.','Mm.','Mhm.','Mm-hm.','Uh-huh.','Ah.','Hmm.','Righto!','Okey-doke!','Alrighty.','Mm-kay.','Yup.','Yeah.','Yep.'])
  return {
    name:'ack-fallback',
    reply(ctx){
      const onlyAck=ctx.policyCalls?.length?ctx.policyCalls.every(c=>c.type==='tool.dialog-reply'):!ctx.hasReply
      if(!ctx.nothing||ctx.protectedReply||!onlyAck)return {action:'pass'}
      const wm=ctx.workingMemory??ctx.inferred
      const grounded=wm&&ctx.groundedContext!==false?groundedReply(wm):null
      if(grounded)return {action:'reply',reply:grounded.reply,replace:true}
      if(typeof acknowledge!=='function')return {action:'pass'}
      if(readingHasQuestion(ctx.reading,ctx.chunks)){
        return {action:'reply',reply:'I’m not sure — I don’t have enough information to answer that.',replace:true}
      }
      if((ctx.chunks??[]).some(list=>(list??[]).some(c=>c?.kind==='verb'&&c.form==='imperative'))){
        return {action:'reply',reply:'Tell me the exact nodes or arrows to draw — for example, “add nodes A and B and connect them”.',replace:true}
      }
      const ack=acknowledge(ctx.replyState?{reply:ctx.replyState}:{},ctx.reading)
      const raw=typeof ack?.wording==='string'?ack.wording.trim():''
      const wording=bareGrunts.has(raw)?'Noted.':raw
      return wording?{action:'reply',reply:wording,replace:true}:{action:'pass'}
    }
  }
}
