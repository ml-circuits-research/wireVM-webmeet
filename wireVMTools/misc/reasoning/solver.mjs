// Unified symbolic reasoning solver consuming ONLY typed tool arguments,
// session world.reason premises, knowledge.fact wires, and compact commonsense triples.
// No raw-text parser. Uses soplang-nlu lemmatiseWord + regular plural fallback via commonsense.mjs.
import {canonicalTerm,termForms,normalizeTerm,emptyCommonsense} from './commonsense.mjs'

export const WEIGHT_VALUES=Object.freeze({
  all:1.0,
  most:0.85,
  likely:0.70,
  even:0.50,
  some:0.35,
  rarely:0.15,
  never:0.0
})

const TIER_RANK=Object.freeze({session:3,knowledge:2,commonsense:1})
// Only basic disjoint hue terms mutually exclude each other (gold/silver/cream/navy etc. do not exclude yellow/blue/etc.).
const COLOUR_GROUP=new Set([
  'red','blue','green','yellow','orange','purple','pink','brown','black','white','grey','gray'
])
const MUTUAL_EXCLUSION_GROUPS=Object.freeze([
  new Set(['solid','liquid','gas']),
  new Set(['living','nonliving']),
  new Set(['alive','dead']),
  new Set(['mortal','immortal']),
  new Set(['open','closed']),
  new Set(['hot','cold']),
  new Set(['wet','dry']),
  new Set(['true','false']),
  new Set(['full','empty']),
  new Set(['clean','dirty']),
  COLOUR_GROUP
])

const stripPrefix=(val,prefix)=>{
  const s=String(val??'')
  return s.startsWith(prefix)?s.slice(prefix.length):s
}

const stripPrefixes=val=>{
  const s=String(val??'')
  for(const p of ['rel.','mod.','wt.','scope.','kbdom.','rop.','rout.']){
    if(s.startsWith(p))return s.slice(p.length)
  }
  return s
}

export function emptyReasonState(){
  return {
    premises:[],
    premiseKeys:[],
    scope:{mode:'world',agent:null,anchor:null},
    kb:[],
    nextId:1,
    lastVerdict:null,
    lastSubject:null
  }
}

export function ensureReasonState(world){
  const r=world?.reason
  if(!r||!Array.isArray(r.premises))return emptyReasonState()
  return {
    premises:r.premises,
    premiseKeys:Array.isArray(r.premiseKeys)?r.premiseKeys:r.premises.map(p=>p.key).filter(Boolean),
    scope:r.scope??{mode:'world',agent:null,anchor:null},
    kb:Array.isArray(r.kb)?r.kb:[],
    nextId:Number(r.nextId??(r.premises.length+1))||1,
    lastVerdict:r.lastVerdict??null,
    lastSubject:r.lastSubject??null
  }
}

export function parseWeight(weightArg,pctHint=null){
  const w=stripPrefix(weightArg,'wt.')
  if(w==='explicit_pct'){
    if(pctHint!=null&&Number.isFinite(Number(pctHint))){
      const n=Number(pctHint)
      return {label:'explicit_pct',value:Math.max(0,Math.min(1,n>1?n/100:n)),explicit:true}
    }
    return {label:'explicit_pct',value:null,explicit:true}
  }
  if(Object.hasOwn(WEIGHT_VALUES,w)){
    return {label:w,value:WEIGHT_VALUES[w],explicit:false}
  }
  return {label:'all',value:1.0,explicit:false}
}

function parsePctToken(raw){
  const s=String(raw??'').trim().replace(/[.,;:!?]+$/,'')
  const m=s.match(/^(\d+(?:\.\d+)?)\s*%?$/)
  if(!m)return null
  const n=Number(m[1])
  if(!Number.isFinite(n))return null
  return Math.max(0,Math.min(1,s.includes('%')||n>1?n/100:n))
}

function parseAnchorStep(anchor){
  if(anchor==null||anchor==='')return null
  const s=String(anchor).trim().toLowerCase()
  const m=s.match(/^(?:t|step|turn|time)?\s*(\d+)$/)
  return m?Number(m[1]):null
}

export function normalizeModality(modArg){
  const m=stripPrefix(modArg,'mod.')
  switch(m){
    case 'neg': return {modality:'neg',polarity:-1,deontic:null,alethic:null}
    case 'must': return {modality:'must',polarity:1,deontic:'must',alethic:null}
    case 'may': return {modality:'may',polarity:1,deontic:'may',alethic:null}
    case 'must_not': return {modality:'must_not',polarity:-1,deontic:'must_not',alethic:null}
    case 'can': return {modality:'can',polarity:1,deontic:null,alethic:'can'}
    case 'cannot': return {modality:'cannot',polarity:-1,deontic:null,alethic:'cannot'}
    case 'always': return {modality:'always',polarity:1,deontic:null,alethic:'always'}
    case 'none': return {modality:'none',polarity:1,deontic:null,alethic:null}
    case 'pos':
    default: return {modality:'pos',polarity:1,deontic:null,alethic:null}
  }
}

export function premiseKeyOf(p){
  const sc=p.scope??{mode:'world',agent:null,anchor:null}
  return [
    sc.mode??'world',
    normalizeTerm(sc.agent??''),
    normalizeTerm(sc.anchor??''),
    p.rel,
    p.polarity,
    p.weight??1,
    normalizeTerm(p.subject??''),
    normalizeTerm(p.object??''),
    normalizeTerm(p.prop??'')
  ].join('|')
}

export function applyReasonScope(reasonState,args){
  const rs=ensureReasonState({reason:reasonState})
  const mode=stripPrefix(args.mode??'scope.world','scope.')||'world'
  const agent=args.agent?canonicalTerm(args.agent):null
  const anchor=args.anchor!=null&&String(args.anchor).trim()?String(args.anchor).trim().toLowerCase():null
  const scope={mode,agent,anchor}
  return {...rs,scope}
}

const COMP_AXES=[
  ['height',['tall','taller','tallest'],['short','shorter','shortest']],
  ['length',['long','longer','longest'],['brief','briefer']],
  ['age',['old','older','oldest'],['young','younger','youngest']],
  ['size',['large','larger','largest','big','bigger','biggest'],['small','smaller','smallest','tiny','tinier']],
  ['weight',['heavy','heavier','heaviest'],['light','lighter','lightest']],
  ['speed',['fast','faster','fastest','quick','quicker','quickest'],['slow','slower','slowest']],
  ['time',['early','earlier','earliest'],['late','later','latest']],
  ['altitude',['high','higher','highest'],['low','lower','lowest']],
  ['temperature',['hot','hotter','hottest','warm','warmer','warmest'],['cold','colder','coldest','cool','cooler','coolest']],
  ['cost',['expensive','costly','costlier','pricey','pricier'],['cheap','cheaper','cheapest']],
  ['wealth',['rich','richer','richest','wealthy','wealthier'],['poor','poorer','poorest']],
  ['strength',['strong','stronger','strongest'],['weak','weaker','weakest']],
  ['width',['wide','wider','widest','broad','broader'],['narrow','narrower','narrowest']],
  ['depth',['deep','deeper','deepest'],['shallow','shallower','shallowest']],
  ['loudness',['loud','louder','loudest'],['quiet','quieter','quietest']]
]

export function canonicalComparative(rawProp,rel='more_than'){
  const clean=normalizeTerm(rawProp??'')
  const isLess=stripPrefix(rel,'rel.')==='less_than'
  if(clean){
    for(const [axis,posList,negList] of COMP_AXES){
      if(posList.includes(clean))return {axis,sign:isLess?-1:1,label:clean}
      if(negList.includes(clean))return {axis,sign:isLess?1:-1,label:clean}
    }
    return {axis:clean.length>3&&clean.endsWith('er')?clean.slice(0,-2):clean,sign:isLess?-1:1,label:clean}
  }
  return {axis:'degree',sign:isLess?-1:1,label:''}
}

export function applyReasonAssert(reasonState,args,{cs=emptyCommonsense(),turn=0,pct=null,additive=false}={}){
  const rs=ensureReasonState({reason:reasonState})
  const rel=stripPrefix(args.rel,'rel.')
  const mod=normalizeModality(args.polarity)
  let weightInfo=parseWeight(args.weight,pct)
  const rawSubj=String(args.subject??'').trim()
  let rawObj=String(args.object??'').trim()
  const rawProp=String(args.prop??'').trim()
  // Allow numeric percentage literal carried in object when explicit_pct and pct not passed separately.
  if(weightInfo.label==='explicit_pct'&&weightInfo.value==null){
    const parsed=parsePctToken(rawObj)
    if(parsed!=null)weightInfo={...weightInfo,value:parsed}
  }
  const subject=canonicalTerm(rawSubj,cs?.terms)
  const object=canonicalTerm(rawObj,cs?.terms)
  if(!subject||!object){
    return {reason:rs,added:false,premise:null,duplicate:false}
  }
  const comp=(rel==='more_than'||rel==='less_than')?canonicalComparative(rawProp,rel):null
  const weight=weightInfo.value??1.0
  // wt.never flips polarity to negative with certainty 1.0 unless already negated
  const polarity=weightInfo.label==='never'?-1:mod.polarity
  const scope={...(args.scope??rs.scope??{mode:'world',agent:null,anchor:null})}
  const isDefault=scope.mode==='default_rule'||(weightInfo.label==='most'||weightInfo.label==='likely')
  const premise={
    id:'p'+rs.nextId,
    rel,
    modality:mod.modality,
    deontic:mod.deontic,
    alethic:mod.alethic,
    polarity,
    weight,
    weightLabel:weightInfo.label,
    subject,
    rawSubject:rawSubj,
    object,
    rawObject:rawObj,
    ...(comp?{prop:comp.label||rawProp,compAxis:comp.axis,compDir:comp.sign}:rawProp?{prop:canonicalTerm(rawProp,cs?.terms)||rawProp}:{}),
    scope,
    isDefault,
    origin:'session',
    source:'session',
    turn:Number(turn)||0,
    order:rs.nextId
  }
  premise.key=premiseKeyOf(premise)
  if(rs.premiseKeys.includes(premise.key)){
    return {reason:rs,added:false,premise,duplicate:true}
  }
  let basePremises=rs.premises
  let baseKeys=rs.premiseKeys
  // Single-valued world properties updated on a later turn supersede older values cleanly
  // (e.g. "The kiosk is made of steel." -> "Correction, the kiosk is made of stone.").
  if(!additive&&polarity>0&&scope.mode==='world'&&(rel==='made_of'||rel==='at_loc')){
    const filtered=basePremises.filter(p=>!(p.turn<premise.turn&&p.polarity>0&&p.scope?.mode==='world'&&p.rel===rel&&p.subject===subject))
    if(filtered.length!==basePremises.length){
      basePremises=filtered
      baseKeys=filtered.map(p=>p.key)
    }
  }
  return {
    reason:{
      ...rs,
      premises:[...basePremises,premise],
      premiseKeys:[...baseKeys,premise.key],
      nextId:rs.nextId+1
    },
    added:true,
    premise,
    duplicate:false
  }
}

export function applyReasonKb(reasonState,args,{cs=emptyCommonsense()}={}){
  const rs=ensureReasonState({reason:reasonState})
  const domain=stripPrefix(args.domain??'kbdom.general','kbdom.')
  const rel=stripPrefix(args.rel??'rel.is_a','rel.')
  const subject=canonicalTerm(args.subject??'',cs?.terms)
  const matches=cs.lookup(subject,rel==='none'?null:rel).slice(0,24)
  const entry={domain,subject,rel,count:matches.length,triples:matches}
  const existingKeys=new Set(rs.kb.map(k=>`${k.domain}|${k.subject}|${k.rel}`))
  const key=`${domain}|${subject}|${rel}`
  const kb=existingKeys.has(key)?rs.kb:[...rs.kb,entry]
  return {reason:{...rs,kb},entry,matches}
}

// Project active positive world.journal visitor/assistant facts into Tier-3 (session) solver facts.
// Strictly read-only: never writes to world.journal or reads raw text.
export function journalToFacts(world,cs=emptyCommonsense()){
  const journal=world?.journal
  if(!Array.isArray(journal)||!journal.length)return []
  // Keep latest entry per (subject, field) so corrections override earlier values.
  const latest=new Map()
  for(const e of journal){
    if(!e||!e.subject||!e.field)continue
    latest.set(`${e.subject}|${e.field}`,e)
  }
  const relMap={city:'at_loc',work:'has_prop',hobby:'capable_of',likes:'has_prop',feeling:'has_prop',goal:'has_prop',age:'has_prop',name:'same_as'}
  const out=[]
  for(const e of latest.values()){
    if(!e.positive||e.value==null||!String(e.value).trim())continue
    const rel=relMap[e.field]??'has_prop'
    const subj=canonicalTerm(String(e.subject),cs?.terms)
    const obj=canonicalTerm(String(e.value),cs?.terms)
    if(!subj||!obj)continue
    out.push({
      id:`journal.${e.subject}.${e.field}`,
      rel,
      polarity:1,
      weight:1.0,
      weightLabel:'all',
      subject:subj,
      object:obj,
      scope:{mode:'world',agent:null,anchor:null},
      isDefault:false,
      origin:'session',
      tier:TIER_RANK.session,
      source:'world.journal'
    })
  }
  return out
}

// Extract typed knowledge.fact wires into solver facts without reading raw text.
export function knowledgeWiresToFacts(wires,cs){
  const out=[]
  if(!Array.isArray(wires))return out
  for(const w of wires){
    if(w?.type!=='knowledge.fact')continue
    const slot=name=>w.slots?.find(s=>s[0]===name)?.[2]
    const subj=canonicalTerm(slot('subject')??slot('label')??'',cs?.terms)
    const relRaw=String(slot('relation')??slot('rel')??'is_a').toLowerCase()
    const obj=canonicalTerm(slot('value')??slot('object')??'',cs?.terms)
    if(!subj||!obj)continue
    const relMap={
      hypernym:'is_a',instance_of:'is_a',is_a:'is_a',
      property:'has_prop',has_prop:'has_prop',
      part:'has_part',has_part:'has_part',
      capable_of:'capable_of',at_loc:'at_loc',made_of:'made_of',
      used_for:'used_for',causes:'causes',antonym:'antonym_of',antonym_of:'antonym_of',
      requires:'requires'
    }
    const rel=relMap[relRaw]??'has_prop'
    out.push({
      id:w.id??'kb',
      rel,
      polarity:1,
      weight:1.0,
      weightLabel:'all',
      subject:subj,
      object:obj,
      scope:{mode:'world',agent:null,anchor:null},
      isDefault:false,
      origin:'knowledge',
      source:String(slot('source')??'knowledge')
    })
  }
  return out
}

function collectFacts(reasonState,knowledgeFacts,cs){
  const rs=ensureReasonState({reason:reasonState})
  const sessionFacts=rs.premises
  const kbFacts=[
    ...(Array.isArray(knowledgeFacts)?knowledgeFacts:[]),
    ...rs.kb.flatMap(k=>(k.triples??[]).map(t=>({...t,origin:'knowledge',scope:{mode:'world',agent:null,anchor:null}})))
  ]
  const csFacts=(subject,rel)=>{
    const rawLow=normalizeTerm(subject)
    const exactGeo=rawLow&&(cs?.bySubject?.get(rawLow)??[]).some(e=>e.rel==='is_a'&&(e.object==='city'||e.object==='country'))
    const canon=exactGeo?rawLow:canonicalTerm(subject,cs?.terms)
    const forms=(canon&&(cs?.hasTerm?.(canon)||cs?.bySubject?.has(canon)))?[canon]:termForms(subject)
    const out=[],seen=new Set()
    for(const f of forms){
      for(const t of (cs.bySubject.get(f)??[])){
        if(rel&&t.rel!==rel)continue
        const k=`${t.subject}|${t.rel}|${t.object}|${t.polarity}`
        if(!seen.has(k)){seen.add(k);out.push(t)}
      }
    }
    return out
  }
  return {sessionFacts,kbFacts,csFacts,allExplicit:[...sessionFacts,...kbFacts]}
}

function edgeText(f){
  const neg=f.polarity<0
  const rel=f.rel
  const s=f.subject,o=f.object
  const tag=`[${f.origin==='commonsense'?(f.source||'commonsense'):f.origin}]`
  if(f.deontic==='must')return `${s} must ${o} ${tag}`
  if(f.deontic==='may')return `${s} may ${o} ${tag}`
  if(f.deontic==='must_not')return `${s} must not ${o} ${tag}`
  if(rel==='is_a'){
    if(!neg&&f.weightLabel==='some'){
      const ro=(f.rawObject&&String(f.rawObject).trim())?String(f.rawObject).trim().toLowerCase():o
      return `some ${String(f.rawSubject||s).trim().toLowerCase()} are ${ro} ${tag}`
    }
    return neg?`${s} is not a ${o} ${tag}`:`${s} is a ${o} ${tag}`
  }
  if(rel==='capable_of')return neg?`${s} cannot ${o} ${tag}`:`${s} can ${o} ${tag}`
  if(rel==='has_prop'){
    if(!neg&&f.weightLabel==='some')return `some ${f.rawSubject||s} are ${o} ${tag}`
    return neg?`${s} is not ${o} ${tag}`:`${s} is ${o} ${tag}`
  }
  if(rel==='has_part')return neg?`${s} lacks ${o} ${tag}`:`${s} has ${o} ${tag}`
  if(rel==='at_loc')return neg?`${s} is not in ${o} ${tag}`:`${s} is in ${o} ${tag}`
  if(rel==='made_of')return neg?`${s} is not made of ${o} ${tag}`:`${s} is made of ${o} ${tag}`
  if(rel==='requires')return `${s} requires ${o} ${tag}`
  if(rel==='implies')return `${s} implies ${o} ${tag}`
  if(rel==='either_or')return `either ${s} or ${o} ${tag}`
  if(rel==='before')return `${s} is before ${o} ${tag}`
  if(rel==='after')return `${s} is after ${o} ${tag}`
  if(rel==='during')return `${s} is during ${tag}`
  if(rel==='moves_to')return `${s} moves to ${o}${f.scope?.anchor?' at '+f.scope.anchor:''} ${tag}`
  if(rel==='holds_at')return `${s} is at ${o}${f.scope?.anchor?' at '+f.scope.anchor:''} ${tag}`
  if(rel==='sees')return `${s} sees ${o}${f.scope?.anchor?' at '+f.scope.anchor:''} ${tag}`
  if(rel==='told')return `${s} is told about ${o}${f.scope?.anchor?' at '+f.scope.anchor:''} ${tag}`
  if(rel==='more_than'||rel==='less_than'){
    const word=f.prop?`${f.prop} than`:(rel==='less_than'?'less than':'more than')
    return neg?`${s} is not ${word} ${o} ${tag}`:`${s} is ${word} ${o} ${tag}`
  }
  const wt=f.weight!=null&&f.weight<1?` (${Math.round(f.weight*100)}%)`:''
  return `${s} ${neg?'not ':''}${rel} ${o}${wt} ${tag}`
}

function sameTerm(a,b,cs){
  const fa=new Set(termForms(a))
  for(const fb of termForms(b))if(fa.has(fb))return true
  const ca=canonicalTerm(a,cs?.terms),cb=canonicalTerm(b,cs?.terms)
  return Boolean(ca&&cb&&ca===cb)
}

function isSubkind(sub,sup,cs,maxHops=4){
  const start=canonicalTerm(sub,cs?.terms)
  const target=canonicalTerm(sup,cs?.terms)
  if(!start||!target)return false
  if(start===target||sameTerm(start,target,cs))return true
  const q=[{term:start,d:0}],seen=new Set([start])
  while(q.length){
    const cur=q.shift()
    if(cur.d>=maxHops)continue
    const edges=cs?.bySubject?.get(cur.term)??[]
    for(const e of edges){
      if(e.rel!=='is_a'||e.polarity<=0)continue
      const next=canonicalTerm(e.object,cs?.terms)
      if(!next||seen.has(next))continue
      if(next===target||sameTerm(next,target,cs))return true
      seen.add(next)
      q.push({term:next,d:cur.d+1})
    }
  }
  return false
}

const GEO_KINDS=new Set([
  'city','town','capital','country','nation','state','province','island',
  'mountain','river','lake','sea','ocean','continent','village','county',
  'region','peninsula','valley','desert'
])

function sameLeafPlaceKind(a,b,cs){
  if(sameTerm(a,b,cs))return false
  const ca=canonicalTerm(a,cs?.terms),cb=canonicalTerm(b,cs?.terms)
  if(!ca||!cb)return false
  if(isSubkind(ca,'room',cs,3)&&isSubkind(cb,'room',cs,3))return true
  if(isSubkind(ca,'city',cs,3)&&isSubkind(cb,'city',cs,3))return true
  if(isSubkind(ca,'country',cs,3)&&isSubkind(cb,'country',cs,3))return true
  return false
}

function mutuallyExclusive(a,b,cs){
  if(sameTerm(a,b,cs))return false
  const ca=canonicalTerm(a,cs?.terms),cb=canonicalTerm(b,cs?.terms)
  if(isSubkind(ca,cb,cs,4)||isSubkind(cb,ca,cs,4))return false
  for(const g of MUTUAL_EXCLUSION_GROUPS){
    if((g.has(a)||g.has(ca))&&(g.has(b)||g.has(cb)))return true
  }
  return cs.antonymsOf(a).includes(b)||cs.areDisjoint(a,b)
}

const NON_UNIVERSAL_WEIGHTS=new Set(['some','most','likely','even','rarely'])
const isUniversalEdge=e=>!NON_UNIVERSAL_WEIGHTS.has(e.weightLabel)&&((e.weight??1.0)>=1.0||(e.origin==='commonsense'&&!e.isDefault&&(e.weight??0)>=0.8))
const isExistentialEdge=e=>e.weightLabel==='some'||(!isUniversalEdge(e)&&(e.weight??1.0)>0&&(e.weight??1.0)<1.0)

// BFS over is_a edges across session (highest priority), knowledge, and commonsense.
// Respects quantifier transitivity:
// - All A are B + All B are C => universal (C)
// - Some A are B + All B are C => existential/partial (C, universal: false)
// - All A are B + Some B are C => BLOCKED (undistributed middle)
// - Some A are B + Some B are C => BLOCKED
function getAncestors(subject,facts,cs,maxDepth=6){
  const best=new Map() // term -> {term, dist, tier, universal, path:[]}
  const rawSubjLow=normalizeTerm(subject)
  const exactGeo=rawSubjLow&&(cs?.bySubject?.get(rawSubjLow)??[]).some(e=>e.rel==='is_a'&&(e.object==='city'||e.object==='country'))
  const start=exactGeo?rawSubjLow:canonicalTerm(subject,cs?.terms)
  const queue=[{term:start,dist:0,tier:TIER_RANK.session,universal:true,path:[]}]
  best.set(start,queue[0])
  // Seed equivalent aliases from termForms ONLY when the exact word is not already in commonsense,
  // avoiding false sense stems (e.g. hammer -> ham -> actor, cooker -> cook).
  if(!cs?.hasTerm?.(start)){
    for(const f of termForms(subject)){
      if(!best.has(f)){
        const entry={term:f,dist:0,tier:TIER_RANK.session,universal:true,path:[]}
        best.set(f,entry);queue.push(entry)
      }
    }
  }
  while(queue.length){
    const cur=queue.shift()
    if(cur.dist>=maxDepth)continue
    const edges=[
      ...facts.sessionFacts.filter(f=>f.rel==='is_a'&&f.polarity>0&&f.scope?.mode!=='believe'&&f.scope?.mode!=='know'&&sameTerm(f.subject,cur.term,cs)),
      ...facts.kbFacts.filter(f=>f.rel==='is_a'&&f.polarity>0&&sameTerm(f.subject,cur.term,cs)),
      ...facts.csFacts(cur.term,'is_a').filter(f=>f.polarity>0)
    ]
    for(const e of edges){
      const edgeUniv=isUniversalEdge(e)
      // Block undistributed middle (All A are B + Some B are C) and double existential (Some + Some).
      if(!edgeUniv){
        if(!isExistentialEdge(e)||!cur.universal||cur.dist>0)continue
      }
      const nextUniversal=cur.universal&&edgeUniv
      const next=canonicalTerm(e.object,cs?.terms)
      if(!next||next===cur.term)continue
      const nextDist=cur.dist+1
      const nextTier=Math.min(cur.tier,TIER_RANK[e.origin]??1)
      const prev=best.get(next)
      if(prev){
        const prevScore=(prev.universal?1:0)
        const nextScore=(nextUniversal?1:0)
        if(prevScore>nextScore)continue
        if(prevScore===nextScore&&(prev.dist<nextDist||(prev.dist===nextDist&&prev.tier>=nextTier)))continue
      }
      const entry={term:next,dist:nextDist,tier:nextTier,universal:nextUniversal,path:[...cur.path,e]}
      best.set(next,entry)
      queue.push(entry)
    }
  }
  return [...best.values()].sort((a,b)=>a.dist-b.dist||Number(b.universal)-Number(a.universal)||b.tier-a.tier)
}

function getAllEdgesFor(term,rel,facts,cs){
  return [
    ...facts.sessionFacts.filter(f=>f.rel===rel&&f.scope?.mode!=='believe'&&f.scope?.mode!=='know'&&sameTerm(f.subject,term,cs)),
    ...facts.kbFacts.filter(f=>f.rel===rel&&sameTerm(f.subject,term,cs)),
    ...facts.csFacts(term,rel)
  ]
}

// Check whether a session counterfactual rule derives `object` (e.g. "wings implies fly" + "pig has_part wings").
function checkImplicationRules(subject,ancestors,targetRel,targetObj,facts,cs){
  const derived=[]
  const rules=[
    ...facts.sessionFacts.filter(f=>(f.rel==='implies'||f.rel==='requires')&&f.polarity!==0),
    ...facts.kbFacts.filter(f=>f.rel==='implies'&&f.polarity!==0)
  ]
  for(const rule of rules){
    if(!sameTerm(rule.object,targetObj,cs))continue
    if(rule.rel!=='implies')continue
    // Check whether subject (or an ancestor) has rule.subject via has_part, has_prop, is_a, capable_of, or at_loc.
    for(const anc of ancestors){
      const conds=[
        ...facts.sessionFacts.filter(f=>f.polarity>0&&sameTerm(f.subject,anc.term,cs)&&sameTerm(f.object,rule.subject,cs)&&['has_part','has_prop','is_a','capable_of','at_loc'].includes(f.rel)),
        ...facts.kbFacts.filter(f=>f.polarity>0&&sameTerm(f.subject,anc.term,cs)&&sameTerm(f.object,rule.subject,cs)&&['has_part','has_prop','is_a','capable_of','at_loc'].includes(f.rel)),
        ...facts.csFacts(anc.term,null).filter(f=>f.polarity>0&&sameTerm(f.object,rule.subject,cs)&&['has_part','has_prop','is_a','capable_of','at_loc'].includes(f.rel))
      ]
      if(conds.length){
        const c=conds[0]
        const topTier=Math.max(TIER_RANK[rule.origin]??1,TIER_RANK[c.origin]??1)
        derived.push({
          polarity:rule.polarity,
          weight:Math.min(rule.weight??1,c.weight??1),
          tier:topTier,
          dist:anc.dist,
          isDefault:Boolean(rule.isDefault||c.isDefault),
          viaRule:true,
          path:[...anc.path,c,rule]
        })
      }
    }
  }
  // Also support session Modus Tollens: if Q requires R (strict) and subject explicitly lacks R (polarity -1).
  if(targetRel==='capable_of'||targetRel==='has_prop'){
    const reqs=[
      ...facts.sessionFacts.filter(f=>f.rel==='requires'&&f.polarity>0&&sameTerm(f.subject,targetObj,cs)),
      ...cs.prerequisitesOf(targetObj)
    ]
    for(const req of reqs){
      for(const anc of ancestors){
        const lacks=[
          ...facts.sessionFacts.filter(f=>f.rel==='has_part'&&f.polarity<0&&sameTerm(f.subject,anc.term,cs)&&sameTerm(f.object,req.object,cs)),
          ...facts.kbFacts.filter(f=>f.rel==='has_part'&&f.polarity<0&&sameTerm(f.subject,anc.term,cs)&&sameTerm(f.object,req.object,cs))
        ]
        if(lacks.length){
          derived.push({
            polarity:-1,
            weight:1.0,
            tier:TIER_RANK[lacks[0].origin]??3,
            dist:anc.dist,
            isDefault:false,
            viaTollens:true,
            path:[...anc.path,lacks[0],req]
          })
        }
      }
    }
  }
  return derived
}

function chooseWinner(candidates){
  if(!candidates.length)return {status:'none',winner:null,conflicts:[]}
  // Sort by: (1) tier desc, (2) dist asc (specificity wins!), (3) strict before default, (4) direct assertion before rule-derived, (5) weight desc
  const ranked=[...candidates].sort((a,b)=>{
    if(b.tier!==a.tier)return b.tier-a.tier
    if(a.dist!==b.dist)return a.dist-b.dist
    if(Number(a.isDefault)!==Number(b.isDefault))return Number(a.isDefault)-Number(b.isDefault)
    if(Boolean(a.viaRule)!==Boolean(b.viaRule))return Number(Boolean(a.viaRule))-Number(Boolean(b.viaRule))
    return (b.weight??1)-(a.weight??1)
  })
  const top=ranked[0]
  const peers=ranked.filter(c=>c.tier===top.tier&&c.dist===top.dist&&Boolean(c.isDefault)===Boolean(top.isDefault)&&Boolean(c.viaRule)===Boolean(top.viaRule))
  const pos=peers.find(c=>c.polarity>0)
  const neg=peers.find(c=>c.polarity<0)
  if(pos&&neg){
    return {
      status:top.isDefault?'conflict':'contradiction',
      winner:null,
      conflicts:[pos,neg]
    }
  }
  // Check if a session counterfactual or more specific rule overrides a broader fact with opposite polarity.
  const overridden=ranked.find(c=>(c.tier<top.tier||c.dist>top.dist)&&c.polarity!==top.polarity)??null
  return {status:'decided',winner:top,overridden,conflicts:[]}
}

function solveDeductive(subject,rel,object,facts,cs,isWhQuestion=false,existentialQuery=false){
  const rawSubjLow=normalizeTerm(subject)
  const rawObjLow=normalizeTerm(object)
  const isExactGeo=term=>Boolean(term)&&(cs?.bySubject?.get(term)??[]).some(e=>e.rel==='is_a'&&(e.object==='city'||e.object==='country'))
  const s=isExactGeo(rawSubjLow)?rawSubjLow:canonicalTerm(subject,cs?.terms)
  const o=isExactGeo(rawObjLow)?rawObjLow:canonicalTerm(object,cs?.terms)
  const ancestors=getAncestors(s,facts,cs,6)
  const sessionNamedOnly=facts.sessionFacts.some(f=>sameTerm(f.subject,s,cs))&&!cs.hasTerm(s)
  const isGeoPlace=ancestors.some(a=>a.term==='city'||a.term==='country'||(a.dist>0&&GEO_KINDS.has(a.term)))

  // Check if entity is known at all in session, knowledge, or commonsense.
  const knownEntity=
    ancestors.length>1||
    facts.sessionFacts.some(f=>sameTerm(f.subject,s,cs)||sameTerm(f.object,s,cs))||
    facts.kbFacts.some(f=>sameTerm(f.subject,s,cs)||sameTerm(f.object,s,cs))||
    cs.hasTerm(s)

  // 000) City-states (e.g. Hong Kong, Singapore) queried for their own country name return yes.
  if(rel==='at_loc'&&!isWhQuestion&&isGeoPlace&&s&&o&&s===o){
    return {verdict:'yes',polarity:1,confidence:1.0,op:'check',rel,subject:s,object:o,
      steps:[`${s} is in ${o} [commonsense-core]`],sources:['commonsense']}
  }
  // 00) When rel==='at_loc' and the session tracks movement (moves_to) for s, resolve current location
  // from the latest chronological fluent (same ordering as solveTemporal).
  if(rel==='at_loc'&&facts.sessionFacts.some(f=>f.rel==='moves_to'&&f.polarity>0&&sameTerm(f.subject,s,cs))){
    return solveTemporal(s,rel,o,facts,cs)
  }

  // 0) Open WH-query (e.g. "What is a ladder used for?", "Where is an armoire found?"):
  // collect top positive edges for (subject/ancestors, rel). Treat missing object, self-echoed object (s === o),
  // or a non-value WH span (only in an explicit WH-question) as an open query.
  const hasRelObject=term=>Boolean(term)&&(
    facts.sessionFacts.some(f=>f.rel===rel&&sameTerm(f.object,term,cs))||
    facts.kbFacts.some(f=>f.rel===rel&&sameTerm(f.object,term,cs))||
    cs.bySubject.get(s)?.some(e=>e.rel===rel&&sameTerm(e.object,term,cs))||
    ancestors.some(a=>(cs.bySubject.get(a.term)??[]).some(e=>e.rel===rel&&sameTerm(e.object,term,cs)))
  )
  const openObj=!o||sameTerm(s,o,cs)||(Boolean(isWhQuestion)&&!hasRelObject(o))
  const allowOpenRel=rel==='is_a'?(Boolean(isWhQuestion)&&(!o||sameTerm(s,o,cs))):['used_for','at_loc','made_of','capable_of','has_part','has_prop'].includes(rel)
  if(openObj&&allowOpenRel){
    // Collect direct session negatives for (s, rel) so negated or contested facts are not reported as certain positives.
    const negSession=new Map()
    for(const e of getAllEdgesFor(s,rel,facts,cs)){
      if(e.origin==='session'&&e.polarity<0){
        const k=String(e.object??'').trim().toLowerCase()
        if(k)negSession.set(k,Math.max(negSession.get(k)??-Infinity,Number(e.turn??0)))
      }
    }
    const hits=[],sameTurnContested=[]
    for(const anc of ancestors){
      if(rel==='is_a'&&anc.dist>0)continue
      if(anc.dist>2)continue
      for(const e of getAllEdgesFor(anc.term,rel,facts,cs)){
        if(e.polarity<=0)continue
        // For a visitor-named instance ("Rialto is a bridge. Where is Rialto?") or a known city/country,
        // do not inherit generic commonsense locations of its kind (e.g. city -> county/germany, body -> coffin).
        if(rel==='at_loc'&&anc.dist>0&&e.origin==='commonsense'&&(sessionNamedOnly||isGeoPlace))continue
        const val=String(e.object??'').trim()
        if(!val)continue
        const k=val.toLowerCase()
        if(negSession.has(k)){
          const negTurn=negSession.get(k)
          const posTurn=Number(e.turn??0)
          if(e.origin==='session'&&anc.dist===0&&negTurn===posTurn){
            sameTurnContested.push(e)
            continue
          }
          if(e.origin!=='session'||negTurn>=posTurn)continue
        }
        hits.push({val,tier:TIER_RANK[e.origin]??1,dist:anc.dist,weight:e.weight??1,edge:e})
      }
    }
    const directSession=hits.filter(h=>h.tier===TIER_RANK.session&&h.dist===0)
    if(!directSession.length&&sameTurnContested.length){
      const e=sameTurnContested[0]
      const negE=getAllEdgesFor(s,rel,facts,cs).find(x=>x.origin==='session'&&x.polarity<0&&String(x.object??'').trim().toLowerCase()===String(e.object??'').trim().toLowerCase())
      const conflictSteps=[edgeText(e),...(negE?[edgeText(negE)]:[])]
      return {
        verdict:'contradiction',polarity:0,confidence:0,op:'check',rel,subject:s,object:e.object,
        steps:conflictSteps,conflicts:[conflictSteps],sources:['session']
      }
    }
    if(hits.length){
      const rankedHits=(directSession.length?directSession:hits)
        .sort((a,b)=>b.tier-a.tier||a.dist-b.dist||((b.edge.turn??0)-(a.edge.turn??0))||b.weight-a.weight)
      const uniqueVals=[],topEdges=[],seenV=new Set()
      for(const h of rankedHits){
        const k=h.val.toLowerCase()
        if(seenV.has(k))continue
        seenV.add(k)
        uniqueVals.push(h.val)
        topEdges.push(h.edge)
        if(uniqueVals.length>=3)break
      }
      const geoCountry=isGeoPlace&&rel==='is_a'?getAllEdgesFor(s,'at_loc',facts,cs).find(e=>e.polarity>0)?.object??null:null
      const capitalOf=isGeoPlace?cs?.capitalCountryOf?.(s)??null:null
      return {
        verdict:'yes',openQuery:true,values:uniqueVals,polarity:1,confidence:1.0,
        op:'check',rel,subject:s,object:uniqueVals[0],
        ...(isGeoPlace?{isGeoPlace:true,...(geoCountry?{geoCountry}:{}),...(capitalOf?{capitalOf}:{})}:{}),
        steps:topEdges.map(edgeText),sources:[...new Set(topEdges.map(e=>e.origin))]
      }
    }
  }

  // 1) Direct is_a check
  if(rel==='is_a'){
    const directNeg=[]
    for(const anc of ancestors){
      for(const e of getAllEdgesFor(anc.term,'is_a',facts,cs)){
        if(e.polarity<0&&sameTerm(e.object,o,cs)){
          directNeg.push({polarity:-1,weight:e.weight??1,tier:TIER_RANK[e.origin]??1,dist:anc.dist,isDefault:Boolean(e.isDefault),path:[...anc.path,e]})
        }
      }
    }
    const posMatch=ancestors.find(a=>a.dist>0&&sameTerm(a.term,o,cs))
    if(posMatch&&directNeg.length){
      const bestPos={polarity:1,weight:1.0,tier:posMatch.tier,dist:Math.max(0,posMatch.dist-1),isDefault:false,path:posMatch.path}
      const res=chooseWinner([bestPos,...directNeg])
      if(res.status!=='decided'){
        return {verdict:res.status,polarity:0,confidence:0,op:'check',rel,subject:s,object:o,
          steps:res.conflicts.flatMap(c=>c.path.map(edgeText)),conflicts:res.conflicts.map(c=>c.path.map(edgeText)),
          sources:[...new Set(res.conflicts.flatMap(c=>c.path.map(e=>e.origin)))]}
      }
      const w=res.winner
      return {verdict:w.polarity>0?'yes':'no',polarity:w.polarity,confidence:w.weight,op:'check',rel,subject:s,object:o,
        steps:w.path.map(edgeText),overridden:res.overridden?res.overridden.path.map(edgeText):null,
        sources:[...new Set(w.path.map(e=>e.origin))]}
    }
    // Check disjointness contradiction if x is_a both A and B with A ⊥ B
    for(const anc of ancestors){
      if(cs.areDisjoint(anc.term,o)){
        if(posMatch){
          return {verdict:'contradiction',polarity:0,confidence:1,op:'check',rel,subject:s,object:o,
            steps:[...anc.path.map(edgeText),`${anc.term} is disjoint from ${o} [commonsense]`]}
        }
        return {verdict:'no',polarity:-1,confidence:1.0,op:'check',rel,subject:s,object:o,
          steps:[...anc.path.map(edgeText),`${anc.term} is disjoint from ${o} [commonsense]`],
          sources:[...new Set([...anc.path.map(e=>e.origin),'commonsense'])]}
      }
    }
    if(posMatch){
      const steps=posMatch.path.map(edgeText)
      if(posMatch.universal===false){
        if(existentialQuery){
          return {verdict:'yes',polarity:1,confidence:1.0,op:'check',rel,subject:s,object:o,
            steps,sources:[...new Set(posMatch.path.map(e=>e.origin))]}
        }
        return {verdict:'unknown',partial:true,polarity:0,confidence:0.35,op:'check',rel,subject:s,object:o,
          steps,sources:[...new Set(posMatch.path.map(e=>e.origin))]}
      }
      return {verdict:'yes',polarity:1,confidence:1.0,op:'check',rel,subject:s,object:o,
        steps,sources:[...new Set(posMatch.path.map(e=>e.origin))]}
    }
    if(directNeg.length){
      const w=chooseWinner(directNeg).winner
      return {verdict:'no',polarity:-1,confidence:w.weight,op:'check',rel,subject:s,object:o,
        steps:w.path.map(edgeText),sources:[...new Set(w.path.map(e=>e.origin))]}
    }
    return {verdict:'unknown',polarity:0,confidence:0,op:'check',rel,subject:s,object:o,
      knownEntity,checked:['session','knowledge','commonsense'],prerequisites:cs.prerequisitesOf(o).map(r=>`${r.subject} requires ${r.object} [${r.source}]`),steps:[]}
  }

  // 1b) Transitive spatial containment for at_loc (e.g. user at_loc Paris [T3] + Paris at_loc France [T2] => yes)
  if(rel==='at_loc'){
    const q=[{term:s,dist:0,path:[]}],seen=new Set([s])
    while(q.length){
      const cur=q.shift()
      if(cur.dist>=5)continue
      for(const e of getAllEdgesFor(cur.term,'at_loc',facts,cs)){
        if(e.polarity<=0)continue
        // For geographic entities, do not traverse noisy ConceptNet at_loc chains (e.g. castle -> germany).
        if(isGeoPlace&&e.origin==='commonsense'&&e.source!=='commonsense-core')continue
        const next=canonicalTerm(e.object,cs?.terms)
        if(!next)continue
        const path=[...cur.path,e]
        if(sameTerm(next,o,cs)&&cur.dist>0){
          return {verdict:'yes',polarity:1,confidence:1.0,op:'check',rel,subject:s,object:o,
            steps:path.map(edgeText),sources:[...new Set(path.map(x=>x.origin))]}
        }
        if(!seen.has(next)){seen.add(next);q.push({term:next,dist:cur.dist+1,path})}
      }
    }
  }

  // 2) General property/capability/relation inheritance with specificity & counterfactual override
  // Disjunctive syllogism (Astra 4B): scope elimination strictly to the queried subject (or premise subject).
  const eitherEdges=facts.sessionFacts.filter(f=>f.rel==='either_or'&&f.polarity>0)
  if(eitherEdges.length&&o){
    for(const dj of eitherEdges){
      if(dj.prop&&(!s||!sameTerm(dj.prop,s,cs)))continue
      const matchObj=sameTerm(dj.object,o,cs)?dj.object:sameTerm(dj.subject,o,cs)?dj.subject:null
      if(!matchObj)continue
      const other=sameTerm(dj.object,o,cs)?dj.subject:dj.object
      const negHit=facts.sessionFacts.find(f=>f.polarity<0&&
        f.rel===rel&&(f.scope?.mode??'world')===(dj.scope?.mode??'world')&&
        sameTerm(f.object,other,cs)&&(!s||sameTerm(f.subject,s,cs)))
      if(negHit){
        return {
          verdict:'yes',polarity:1,confidence:1.0,op:'check',rel,subject:s,object:o,
          steps:[edgeText(dj),edgeText(negHit)],sources:['session']
        }
      }
      const selfNeg=facts.sessionFacts.some(f=>f.polarity<0&&
        f.rel===rel&&(f.scope?.mode??'world')===(dj.scope?.mode??'world')&&
        sameTerm(f.object,o,cs)&&(!s||sameTerm(f.subject,s,cs)))
      if(!selfNeg){
        return {
          verdict:'unknown',partial:true,polarity:0,confidence:0.5,op:'check',rel,subject:s,object:o,
          steps:[edgeText(dj)],sources:['session']
        }
      }
    }
  }

  const candidates=[]
  const partialCandidates=[]
  const directKnown=(rel==='made_of'||rel==='at_loc')&&o
    ?[...new Set(getAllEdgesFor(s,rel,facts,cs)
      .filter(e=>e.origin==='session'&&e.polarity>0&&sameTerm(e.subject,s,cs)&&e.object&&!sameTerm(e.object,s,cs)&&String(e.object).trim().toLowerCase()!==s)
      .map(e=>e.object))]
    :[]
  const hasDirectPosSession=Boolean(o)&&getAllEdgesFor(s,rel,facts,cs).some(e=>
    e.origin==='session'&&e.polarity>0&&(
      sameTerm(canonicalTerm(e.object,cs?.terms),o,cs)||
      ((rel==='made_of'||rel==='has_prop')&&isSubkind(canonicalTerm(e.object,cs?.terms),o,cs,4))
    )
  )
  const hasDirectPosAny=Boolean(o)&&getAllEdgesFor(s,rel,facts,cs).some(e=>
    e.polarity>0&&sameTerm(canonicalTerm(e.object,cs?.terms),o,cs)
  )
  for(const anc of ancestors){
    for(const e of getAllEdgesFor(anc.term,rel,facts,cs)){
      // Never inherit generic commonsense locations of a kind onto a named/visitor-specific place (Opus 2a).
      if(rel==='at_loc'&&anc.dist>0&&e.origin==='commonsense'&&(sessionNamedOnly||isGeoPlace))continue
      // When the visitor gave a direct session made_of/at_loc fact for this specific object,
      // do not answer a different material/location using generic commonsense ancestor defaults.
      if(directKnown.length&&e.origin!=='session')continue
      const eObj=canonicalTerm(e.object,cs?.terms)
      const isPartial=anc.universal===false||e.weightLabel==='some'
      if(sameTerm(eObj,o,cs)){
        const cand={
          polarity:e.polarity,
          weight:e.weight??1.0,
          tier:TIER_RANK[e.origin]??1,
          dist:anc.dist,
          isDefault:Boolean(e.isDefault),
          partial:isPartial,
          path:[...anc.path,e]
        }
        if(isPartial)partialCandidates.push(cand)
        else candidates.push(cand)
      }else if(e.polarity>0&&(rel==='made_of'||rel==='has_prop')&&o&&isSubkind(eObj,o,cs,4)){
        const cand={
          polarity:e.polarity,
          weight:e.weight??1.0,
          tier:TIER_RANK[e.origin]??1,
          dist:anc.dist,
          isDefault:Boolean(e.isDefault),
          partial:isPartial,
          path:[...anc.path,e,{subject:eObj,rel:'is_a',object:o,polarity:1,origin:'commonsense',source:'commonsense'}]
        }
        if(isPartial)partialCandidates.push(cand)
        else candidates.push(cand)
      }else if(e.polarity>0&&mutuallyExclusive(eObj,o,cs)&&!(hasDirectPosSession&&e.origin==='session')){
        // E.g. mercury has_prop liquid (d=0) defeats metal has_prop solid (d=1).
        const cand={
          polarity:-1,
          weight:e.weight??1.0,
          tier:TIER_RANK[e.origin]??1,
          dist:anc.dist,
          isDefault:Boolean(e.isDefault),
          partial:isPartial,
          excludedBy:eObj,
          path:[...anc.path,e]
        }
        if(isPartial)partialCandidates.push(cand)
        else candidates.push(cand)
      }else if(e.polarity>0&&anc.dist===0&&rel==='at_loc'&&o&&(
        (e.origin==='session'&&!hasDirectPosSession)||
        (isGeoPlace&&e.origin==='commonsense'&&!hasDirectPosAny)
      )&&sameLeafPlaceKind(eObj,o,cs)){
        // Two distinct leaf places of the same kind (room vs room, city vs city, country vs country) exclude each other.
        candidates.push({
          polarity:-1,
          weight:e.weight??1.0,
          tier:TIER_RANK[e.origin]??TIER_RANK.session,
          dist:0,
          isDefault:false,
          excludedBy:eObj,
          path:[e]
        })
      }
    }
  }

  // 3) Check session implication / counterfactual rules & Modus Tollens
  const ruleDerived=checkImplicationRules(s,ancestors,rel,o,facts,cs)
  candidates.push(...ruleDerived)

  // 4) Disjointness-based negation (Opus Review #8 §4.1):
  //    That a disjoint kind (e.g. fish) has a property (e.g. swim) says NOTHING about other kinds
  //    (e.g. dog, duck, swan). Only refuse when the property is explicitly marked exclusive to that
  //    other kind in the data; otherwise explicit negative triples (like animal cannot photosynthesize)
  //    handle valid refusals, and everything else honestly stays 'unknown'.
  const hasPosSameOrBetter=candidates.some(c=>c.polarity>0&&c.tier>=TIER_RANK.session)
  if(!hasPosSameOrBetter&&rel==='capable_of'){
    for(const anc of ancestors){
      for(const dj of (cs.disjoint.get(anc.term)??[])){
        const djPos=cs.lookup(dj,'capable_of').find(e=>e.polarity>0&&e.exclusive===true&&sameTerm(e.object,o,cs))
        if(djPos){
          candidates.push({
            polarity:-1,
            weight:1.0,
            tier:TIER_RANK.commonsense,
            dist:anc.dist+1,
            isDefault:false,
            disjointFrom:dj,
            path:[...anc.path,{subject:anc.term,rel:'disjoint',object:dj,polarity:-1,origin:'commonsense',source:'commonsense-core'},djPos]
          })
        }
      }
    }
  }

  // 5) Strict internal contradiction check among ancestors of s (e.g. x is_a mammal AND x is_a bird? Check disjoint ancestors!)
  for(let i=0;i<ancestors.length;i++){
    for(let j=i+1;j<ancestors.length;j++){
      const a=ancestors[i],b=ancestors[j]
      if(cs.areDisjoint(a.term,b.term)&&a.tier>=TIER_RANK.session&&b.tier>=TIER_RANK.session&&a.dist<=2&&b.dist<=2){
        return {
          verdict:'contradiction',polarity:0,confidence:1.0,op:'check',rel,subject:s,object:o,
          steps:[...a.path.map(edgeText),...b.path.map(edgeText),`${a.term} and ${b.term} are disjoint [commonsense]`],
          sources:['session','commonsense']
        }
      }
    }
  }

  const pick=chooseWinner(candidates)
  const prereqs=cs.prerequisitesOf(o).map(r=>`${r.subject} requires ${r.object} [${r.source}]`)

  if(pick.status==='contradiction'||pick.status==='conflict'){
    return {
      verdict:pick.status,
      polarity:0,
      confidence:0,
      op:'check',
      rel,
      subject:s,
      object:o,
      steps:pick.conflicts.flatMap(c=>c.path.map(edgeText)),
      conflicts:pick.conflicts.map(c=>c.path.map(edgeText)),
      sources:[...new Set(pick.conflicts.flatMap(c=>c.path.map(e=>e.origin)))],
      prerequisites:prereqs
    }
  }

  if(pick.status==='decided'&&pick.winner){
    const w=pick.winner
    const counterfactual=Boolean(w.tier===TIER_RANK.session&&pick.overridden&&pick.overridden.tier<TIER_RANK.session)
    const steps=w.path.map(e=>e.rel==='disjoint'?`${e.subject} is disjoint from ${e.object} [commonsense]`:edgeText(e))
    if(w.excludedBy)steps.push(`${w.excludedBy} excludes ${o} [commonsense]`)
    const probable=w.polarity>0&&w.path.some(e=>e.weightLabel==='most'||e.weightLabel==='likely')
    return {
      verdict:w.polarity>0?'yes':'no',
      polarity:w.polarity,
      confidence:w.weight,
      op:'check',
      rel,
      subject:s,
      object:o,
      counterfactual,
      ...(probable?{probable:true}:{}),
      overridden:pick.overridden?pick.overridden.path.map(edgeText):null,
      steps,
      prerequisites:w.polarity<0?prereqs:[],
      sources:[...new Set(w.path.map(e=>e.origin))]
    }
  }

  if(partialCandidates.length){
    const pw=partialCandidates.sort((a,b)=>b.tier-a.tier||a.dist-b.dist)[0]
    if(existentialQuery&&pw.polarity>0){
      return {
        verdict:'yes',
        polarity:1,
        confidence:1.0,
        op:'check',
        rel,
        subject:s,
        object:o,
        steps:pw.path.map(edgeText),
        sources:[...new Set(pw.path.map(e=>e.origin))]
      }
    }
    return {
      verdict:'unknown',
      partial:true,
      polarity:0,
      confidence:Math.min(pw.weight??0.35,0.5),
      op:'check',
      rel,
      subject:s,
      object:o,
      knownEntity,
      checked:['session','knowledge','commonsense'],
      steps:pw.path.map(edgeText),
      sources:[...new Set(pw.path.map(e=>e.origin))]
    }
  }

  return {
    verdict:'unknown',
    polarity:0,
    confidence:0,
    op:'check',
    rel,
    subject:s,
    object:o,
    knownEntity,
    ...(directKnown.length?{knownRel:rel,knownValues:directKnown}:{}),
    checked:['session','knowledge','commonsense'],
    prerequisites:prereqs,
    steps:[],
    sources:[]
  }
}

function solveTemporal(subject,rel,object,facts,cs,isWhQuestion=false){
  const s=canonicalTerm(subject,cs?.terms)
  const o=canonicalTerm(object,cs?.terms)
  const temporalEdges=facts.sessionFacts.filter(f=>['before','after','during','until'].includes(f.rel)&&f.polarity>0)
  const fluentEdges=facts.sessionFacts.filter(f=>['moves_to','holds_at','at_loc'].includes(f.rel)&&f.scope?.mode!=='believe'&&f.scope?.mode!=='know')

  // Event-calculus fluent persistence query
  if(rel==='at_loc'||rel==='holds_at'||rel==='moves_to'||(!temporalEdges.length&&fluentEdges.length)){
    const sorted=[...fluentEdges].sort((a,b)=>{
      const ta=parseAnchorStep(a.scope?.anchor),tb=parseAnchorStep(b.scope?.anchor)
      if(ta!=null&&tb!=null&&ta!==tb)return ta-tb
      return (a.order??0)-(b.order??0)
    })
    const state=new Map()
    const history=new Map()
    const trace=[]
    for(const e of sorted){
      if(e.polarity>0){
        state.set(e.subject,{loc:e.object,edge:e})
        const seq=history.get(e.subject)??[]
        if(!seq.length||!sameTerm(seq.at(-1).loc,e.object,cs))seq.push({loc:e.object,edge:e})
        history.set(e.subject,seq)
        trace.push(edgeText(e))
      }else{
        const cur=state.get(e.subject)
        if(cur&&sameTerm(cur.loc,e.object,cs)){
          state.delete(e.subject)
          trace.push(edgeText(e))
        }
      }
    }
    const seq=history.get(s)??[]
    let found=state.get(s)
    let checkObj=o
    if(rel==='before'){
      const prior=seq.length>1?seq.slice(0,-1):seq
      if(!prior.length){
        found=undefined
      }else if(isWhQuestion&&o&&!sameTerm(s,o,cs)){
        const idx=seq.findIndex(x=>sameTerm(x.loc,o,cs))
        found=idx>0?seq[idx-1]:prior.at(-1)
        checkObj=''
      }else if(!isWhQuestion&&o&&!sameTerm(s,o,cs)){
        const hit=prior.find(x=>sameTerm(x.loc,o,cs))
        found=hit??prior[0]
      }else{
        found=prior[0]
      }
    }
    if(!found){
      return {verdict:'unknown',polarity:0,confidence:0,op:'temporal',rel,subject:s,object:checkObj,
        checked:['session'],steps:trace,sources:['session']}
    }
    if(checkObj&&!sameTerm(s,checkObj,cs)){
      const match=sameTerm(found.loc,checkObj,cs)
      if(match){
        return {
          verdict:'yes',polarity:1,confidence:1.0,
          op:'temporal',rel,subject:s,object:checkObj,location:found.loc,
          steps:trace.filter(t=>t.startsWith(s+' ')),sources:['session']
        }
      }
      const knownSessionPlace=sorted.some(e=>e.polarity>0&&sameTerm(e.object,checkObj,cs))
      if(knownSessionPlace||sameLeafPlaceKind(found.loc,checkObj,cs)){
        return {
          verdict:'no',polarity:-1,confidence:1.0,
          op:'temporal',rel,subject:s,object:checkObj,location:found.loc,
          steps:trace.filter(t=>t.startsWith(s+' ')),sources:['session']
        }
      }
      return {
        verdict:'unknown',polarity:0,confidence:0,
        op:'temporal',rel,subject:s,object:checkObj,knownRel:'at_loc',knownValues:[found.loc],
        steps:trace.filter(t=>t.startsWith(s+' ')),sources:['session']
      }
    }
    return {
      verdict:'yes',polarity:1,confidence:1.0,
      op:'temporal',rel,subject:s,object:found.loc,location:found.loc,
      steps:trace.filter(t=>t.startsWith(s+' ')),sources:['session']
    }
  }

  // Build directed "before" graph (normalize after(A,B) -> before(B,A), propagate during).
  const adj=new Map()
  const addEdge=(a,b,e)=>{
    if(!adj.has(a))adj.set(a,[])
    adj.get(a).push({to:b,edge:e})
  }
  for(const e of temporalEdges){
    if(e.rel==='before')addEdge(e.subject,e.object,e)
    else if(e.rel==='after')addEdge(e.object,e.subject,e)
  }
  // Propagate during(A, B) with before edges
  for(const d of temporalEdges.filter(e=>e.rel==='during')){
    for(const next of (adj.get(d.object)??[]))addEdge(d.subject,next.to,d)
    for(const [from,list] of [...adj.entries()]){
      if(list.some(x=>x.to===d.object))addEdge(from,d.subject,d)
    }
  }
  // Cycle detection (DFS)
  const color=new Map() // 0=unvisited, 1=visiting, 2=done
  const stack=[]
  let cycle=null
  const dfs=u=>{
    color.set(u,1);stack.push(u)
    for(const {to} of (adj.get(u)??[])){
      if(color.get(to)===1){
        const idx=stack.indexOf(to)
        cycle=[...stack.slice(idx),to]
        return true
      }
      if(!color.get(to)&&dfs(to))return true
    }
    stack.pop();color.set(u,2)
    return false
  }
  for(const node of adj.keys()){
    if(!color.get(node)&&dfs(node))break
  }
  if(cycle){
    return {
      verdict:'contradiction',polarity:0,confidence:1.0,op:'temporal',rel,subject:s,object:o,
      cycle,steps:[`Temporal cycle detected: ${cycle.join(' -> ')} [session]`],sources:['session']
    }
  }
  const findPath=(src,dst)=>{
    const q=[{node:src,path:[]}],seen=new Set([src])
    while(q.length){
      const cur=q.shift()
      if(cur.node===dst&&cur.path.length)return cur.path
      for(const {to,edge} of (adj.get(cur.node)??[])){
        if(!seen.has(to)){seen.add(to);q.push({node:to,path:[...cur.path,edge]})}
      }
    }
    return null
  }
  if(!s||!o)return {verdict:'unknown',polarity:0,confidence:0,op:'temporal',rel,subject:s,object:o,steps:[],sources:['session']}
  const fwd=findPath(s,o)
  const rev=findPath(o,s)
  if(rel==='after'){
    if(rev)return {verdict:'yes',polarity:1,confidence:1.0,op:'temporal',rel,subject:s,object:o,steps:rev.map(edgeText),sources:['session']}
    if(fwd)return {verdict:'no',polarity:-1,confidence:1.0,op:'temporal',rel,subject:s,object:o,steps:fwd.map(edgeText),sources:['session']}
  }else{
    if(fwd)return {verdict:'yes',polarity:1,confidence:1.0,op:'temporal',rel,subject:s,object:o,steps:fwd.map(edgeText),sources:['session']}
    if(rev)return {verdict:'no',polarity:-1,confidence:1.0,op:'temporal',rel,subject:s,object:o,steps:rev.map(edgeText),sources:['session']}
  }
  return {verdict:'unknown',polarity:0,confidence:0,op:'temporal',rel,subject:s,object:o,checked:['session'],steps:[],sources:['session']}
}

function solveDeontic(subject,rel,object,facts,cs){
  const s=canonicalTerm(subject,cs?.terms)
  const o=canonicalTerm(object,cs?.terms)
  const ancestors=getAncestors(s,facts,cs,5)
  const hits=[]
  for(const anc of ancestors){
    for(const f of facts.sessionFacts){
      if(!f.deontic)continue
      if(!sameTerm(f.subject,anc.term,cs))continue
      if(o&&!sameTerm(f.object,o,cs))continue
      hits.push({deontic:f.deontic,polarity:f.polarity,dist:anc.dist,path:[...anc.path,f]})
    }
  }
  if(!hits.length){
    return {verdict:'unknown',polarity:0,confidence:0,op:'deontic',rel,subject:s,object:o,checked:['session'],steps:[],sources:[]}
  }
  const minDist=Math.min(...hits.map(h=>h.dist))
  const closest=hits.filter(h=>h.dist===minDist)
  const hasMust=closest.filter(h=>h.deontic==='must')
  const hasMay=closest.filter(h=>h.deontic==='may')
  const hasForbid=closest.filter(h=>h.deontic==='must_not')
  // Any normative conflict between must/may and must_not at equal specificity
  if(hasForbid.length&&(hasMust.length||hasMay.length)){
    const allow=hasMust[0]??hasMay[0]
    const forbid=hasForbid[0]
    return {
      verdict:'conflict',polarity:0,confidence:1.0,op:'deontic',rel,subject:s,object:o,
      steps:[...allow.path.map(edgeText),...forbid.path.map(edgeText)],
      conflicts:[allow.path.map(edgeText),forbid.path.map(edgeText)],
      sources:['session']
    }
  }
  const w=closest[0]
  const pos=w.deontic!=='must_not'
  return {
    verdict:pos?'yes':'no',polarity:pos?1:-1,confidence:1.0,deontic:w.deontic,
    op:'deontic',rel,subject:s,object:o,
    steps:w.path.map(edgeText),sources:['session']
  }
}

function solveAlethic(subject,rel,object,facts,cs){
  const s=canonicalTerm(subject,cs?.terms)
  const o=canonicalTerm(object,cs?.terms)
  const res=solveDeductive(s,rel==='none'?'capable_of':rel,o,facts,cs)
  return {...res,op:'alethic'}
}

function solveBelief(subject,rel,object,reasonState,facts,cs){
  const rs=ensureReasonState({reason:reasonState})
  // Agent may come from subject (when querying agent's belief about active object) or from rs.scope.agent.
  const activeAgent=rs.scope?.agent?canonicalTerm(rs.scope.agent,cs?.terms):null
  const s=canonicalTerm(subject,cs?.terms)
  const o=canonicalTerm(object,cs?.terms)
  const agent=activeAgent??s
  const entity=activeAgent?s:o

  const sorted=[...facts.sessionFacts].sort((a,b)=>{
    const ta=parseAnchorStep(a.scope?.anchor),tb=parseAnchorStep(b.scope?.anchor)
    if(ta!=null&&tb!=null&&ta!==tb)return ta-tb
    return (a.order??0)-(b.order??0)
  })
  const worldState=new Map() // entity -> {loc, edge}
  const agentBelief=new Map() // entity -> {loc, edge}
  const agentSeeing=new Map() // entity -> bool (latest sees/told state)
  const steps=[]

  for(const e of sorted){
    const sc=e.scope??{mode:'world',agent:null,anchor:null}
    if(e.rel==='sees'||e.rel==='told'){
      if(sameTerm(e.subject,agent,cs)){
        agentSeeing.set(e.object,e.polarity>0)
        // If agent is told about an entity and we know its current world loc, update belief.
        if(e.rel==='told'&&e.polarity>0&&worldState.has(e.object)){
          agentBelief.set(e.object,worldState.get(e.object))
        }
        steps.push(edgeText(e))
      }
      continue
    }
    if(e.rel==='moves_to'||e.rel==='holds_at'||e.rel==='at_loc'){
      if(sc.mode==='believe'||sc.mode==='know'){
        if(!sc.agent||sameTerm(sc.agent,agent,cs)){
          agentBelief.set(e.subject,{loc:e.object,edge:e})
          steps.push(edgeText(e))
        }
        continue
      }
      // World event
      worldState.set(e.subject,{loc:e.object,edge:e})
      steps.push(edgeText(e))
      // Update agent's belief ONLY if agent saw the event or entity (Sally-Anne rule).
      const sawEntity=agentSeeing.get(e.subject)===true
      const sawMove=agentSeeing.get(e.object)===true||agentSeeing.get('move')===true||agentSeeing.get('all')===true
      if(sawEntity||sawMove||!agentBelief.has(e.subject)){
        // If agent already holds a belief and did NOT see the move, keep the stale belief!
        if(!agentBelief.has(e.subject)&&e.order===sorted.find(x=>sameTerm(x.subject,e.subject,cs)&&['moves_to','holds_at','at_loc'].includes(x.rel))?.order){
          // Initial placement is seen unless explicitly negated.
          if(agentSeeing.get(e.subject)!==false)agentBelief.set(e.subject,{loc:e.object,edge:e})
        }else if(sawEntity||sawMove){
          agentBelief.set(e.subject,{loc:e.object,edge:e})
        }
      }
    }
  }

  const targetEntity=entity||(worldState.size===1?[...worldState.keys()][0]:'')
  const believed=agentBelief.get(targetEntity)
  const actual=worldState.get(targetEntity)
  if(!believed){
    return {verdict:'unknown',polarity:0,confidence:0,op:'belief',rel,subject:agent,object:targetEntity,
      checked:['session'],steps,sources:['session']}
  }
  const falseBelief=Boolean(actual&&!sameTerm(believed.loc,actual.loc,cs))
  const matchObj=o&&!activeAgent?null:(o&&activeAgent&&!sameTerm(o,targetEntity,cs)?o:null)
  const verdict=matchObj?(sameTerm(believed.loc,matchObj,cs)?'yes':'no'):'yes'
  return {
    verdict,
    polarity:verdict==='yes'?1:-1,
    confidence:1.0,
    op:'belief',
    rel,
    subject:agent,
    object:targetEntity,
    believedLocation:believed.loc,
    worldLocation:actual?.loc??null,
    falseBelief,
    steps,
    sources:['session']
  }
}

function solveProb(subject,rel,object,facts,cs){
  const s=canonicalTerm(subject,cs?.terms)
  const o=canonicalTerm(object,cs?.terms)
  const allEdges=[...facts.sessionFacts,...facts.kbFacts]

  // Detect Bayes inversion trap: causal/conditional edge exists in reverse (o -> s),
  // with NO prior base rate for o (e.g. o -> ... with weight < 1 or explicit prior).
  const reverseEdges=allEdges.filter(e=>['causes','implies'].includes(e.rel)&&sameTerm(e.subject,o,cs)&&sameTerm(e.object,s,cs))
  const forwardEdges=allEdges.filter(e=>['causes','implies',rel].includes(e.rel)&&sameTerm(e.subject,s,cs)&&sameTerm(e.object,o,cs))
  if(reverseEdges.length&&!forwardEdges.length){
    const hasPrior=allEdges.some(e=>sameTerm(e.subject,o,cs)&&(e.rel==='has_prop'||e.rel==='is_a')&&sameTerm(e.object,'prior',cs))||
      allEdges.some(e=>sameTerm(e.subject,'base_rate',cs)&&sameTerm(e.object,o,cs))
    if(!hasPrior){
      return {
        verdict:'unknown',
        polarity:0,
        confidence:0,
        probability:null,
        missingBaseRate:true,
        op:'prob',
        rel,
        subject:s,
        object:o,
        steps:[...reverseEdges.map(edgeText),`Missing base rate P(${o}) needed for Bayes inversion`],
        sources:[...new Set(reverseEdges.map(e=>e.origin))]
      }
    }
  }

  // Find all simple chains s -> ... -> o over causes / implies / is_a / rel.
  const paths=[]
  const dfs=(cur,prob,path,visited)=>{
    if(path.length>5)return
    if(sameTerm(cur,o,cs)&&path.length>0){
      paths.push({prob,path})
      return
    }
    const edges=[
      ...facts.sessionFacts.filter(e=>sameTerm(e.subject,cur,cs)&&e.polarity>0&&['causes','implies','is_a','has_prop','capable_of'].includes(e.rel)),
      ...facts.kbFacts.filter(e=>sameTerm(e.subject,cur,cs)&&e.polarity>0&&['causes','implies','is_a','has_prop','capable_of'].includes(e.rel)),
      ...facts.csFacts(cur,null).filter(e=>e.polarity>0&&['causes','implies','is_a','has_prop','capable_of'].includes(e.rel)&&e.origin==='commonsense')
    ]
    for(const e of edges){
      const next=canonicalTerm(e.object,cs?.terms)
      if(!next||visited.has(next))continue
      // Don't wander through huge commonsense fanout unless session has no path.
      if(e.origin==='commonsense'&&paths.length>0)continue
      if(e.origin==='commonsense'&&path.length>=2)continue
      const w=Math.max(0,Math.min(1,e.weight??1.0))
      visited.add(next)
      dfs(next,prob*w,[...path,e],visited)
      visited.delete(next)
    }
  }
  dfs(s,1.0,[],new Set([s]))

  if(!paths.length){
    return {verdict:'unknown',polarity:0,confidence:0,probability:null,op:'prob',rel,subject:s,object:o,checked:['session','knowledge','commonsense'],steps:[],sources:[]}
  }
  // Prefer session-only paths if available
  const sessionPaths=paths.filter(p=>p.path.every(e=>e.origin!=='commonsense'))
  const chosen=sessionPaths.length?sessionPaths:paths.slice(0,4)
  // Convergent Noisy-OR across independent paths: 1 - prod(1 - p_i)
  const noisyOr=1-chosen.reduce((acc,p)=>acc*(1-p.prob),1)
  const prob=Math.round(noisyOr*1000)/1000
  const frechet=chosen.length>=2?{
    lower:Math.round(Math.max(0,chosen[0].prob+chosen[1].prob-1)*1000)/1000,
    upper:Math.round(Math.min(chosen[0].prob,chosen[1].prob)*1000)/1000
  }:null
  const verdict=prob>=0.5?'yes':prob<=0.2?'no':'unknown'
  return {
    verdict,
    polarity:prob>=0.5?1:prob<=0.2?-1:0,
    confidence:prob,
    probability:prob,
    ...(frechet?{frechetBounds:frechet}:{}),
    pathCount:chosen.length,
    op:'prob',
    rel,
    subject:s,
    object:o,
    steps:chosen.flatMap(p=>p.path.map(edgeText)),
    sources:[...new Set(chosen.flatMap(p=>p.path.map(e=>e.origin)))]
  }
}

function solveComparative(subject,rel,object,prop,facts,cs){
  const s=canonicalTerm(subject,cs?.terms)
  const o=canonicalTerm(object,cs?.terms)
  const compEdges=facts.sessionFacts.filter(f=>(f.rel==='more_than'||f.rel==='less_than')&&f.polarity>0)
  if(!s||!o||!compEdges.length){
    return {verdict:'unknown',polarity:0,confidence:0,op:'check',rel,subject:s,object:o,prop:prop||'',checked:['session'],steps:[],sources:[]}
  }
  const hasExplicitProp=Boolean(prop&&String(prop).trim())
  let qComp=canonicalComparative(prop,rel)
  if(!hasExplicitProp){
    const axes=[...new Set(compEdges.map(e=>e.compAxis??canonicalComparative(e.prop,e.rel).axis))]
    if(axes.length===1)qComp={...qComp,axis:axes[0]}
  }
  // Directed graph: u -> v means u > v along qComp.axis.
  const adj=new Map()
  const addDir=(u,v,edge)=>{
    if(!adj.has(u))adj.set(u,[])
    adj.get(u).push({to:v,edge})
  }
  for(const e of compEdges){
    const ax=e.compAxis??canonicalComparative(e.prop,e.rel).axis
    const dir=e.compDir??canonicalComparative(e.prop,e.rel).sign
    if(ax!==qComp.axis)continue
    if(dir>=0)addDir(e.subject,e.object,e)
    else addDir(e.object,e.subject,e)
  }
  const findPath=(src,dst)=>{
    const q=[{node:src,path:[]}],seen=new Set([src])
    while(q.length){
      const cur=q.shift()
      if(cur.node===dst&&cur.path.length)return cur.path
      for(const {to,edge} of (adj.get(cur.node)??[])){
        if(!seen.has(to)){seen.add(to);q.push({node:to,path:[...cur.path,edge]})}
      }
    }
    return null
  }
  const greater=findPath(s,o)
  const lesser=findPath(o,s)
  if(greater&&lesser){
    return {verdict:'contradiction',polarity:0,confidence:1.0,op:'check',rel,subject:s,object:o,prop:qComp.label,
      steps:[...greater.map(edgeText),...lesser.map(edgeText)],sources:['session']}
  }
  const wantGreater=qComp.sign>=0
  if(greater){
    return {verdict:wantGreater?'yes':'no',polarity:wantGreater?1:-1,confidence:1.0,op:'check',rel,subject:s,object:o,prop:qComp.label,
      steps:greater.map(edgeText),sources:['session']}
  }
  if(lesser){
    return {verdict:wantGreater?'no':'yes',polarity:wantGreater?-1:1,confidence:1.0,op:'check',rel,subject:s,object:o,prop:qComp.label,
      steps:lesser.map(edgeText),sources:['session']}
  }
  return {verdict:'unknown',polarity:0,confidence:0,op:'check',rel,subject:s,object:o,prop:qComp.label,
    checked:['session'],steps:[],sources:[]}
}

export function solveReasonQuery(reasonState,args,{cs=emptyCommonsense(),knowledgeFacts=[],isWhQuestion=false,existentialQuery=false}={}){
  const op=stripPrefixes(args.op??'rop.check')
  const rel=stripPrefixes(args.rel??'rel.is_a')
  const subject=args.subject??''
  const object=args.object??''
  const prop=args.prop??''
  const facts=collectFacts(reasonState,knowledgeFacts,cs)

  let result
  if(rel==='more_than'||rel==='less_than')result=solveComparative(subject,rel,object,prop,facts,cs)
  else if(op==='temporal')result={...solveTemporal(subject,rel,object,facts,cs,Boolean(isWhQuestion)),isWhQuestion:Boolean(isWhQuestion)}
  else if(op==='deontic')result=solveDeontic(subject,rel,object,facts,cs)
  else if(op==='alethic')result=solveAlethic(subject,rel,object,facts,cs)
  else if(op==='belief')result=solveBelief(subject,rel,object,reasonState,facts,cs)
  else if(op==='prob')result=solveProb(subject,rel,object,facts,cs)
  else if(op==='why'){
    const r=solveDeductive(subject,rel,object,facts,cs,isWhQuestion,existentialQuery)
    result={...r,op:'why'}
  }else{
    result=solveDeductive(subject,rel,object,facts,cs,isWhQuestion,existentialQuery)
  }
  return result
}
