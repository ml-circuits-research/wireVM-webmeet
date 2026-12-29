// Shared frozen schema and wire constructors for workingMemory (cognitive architecture §1 & §5).
// Keeps serialized wire type 'inferred.summary' unchanged for training/browser compatibility.
// Browser-bundleable: zero node: imports, zero raw-text parsers, zero regex literals.
import {wire,str,atom,ref} from '../wires.mjs'
import {ALL_POSSESSIVES} from '../knowledge-base/grammar.mjs'

const OUTER_PUNCT=new Set(['.',',',';',':','!','?','(',')','[',']','{','}','"','\'','\u201c','\u201d','\u2018','\u2019'])
const LEADING_STOP=new Set(['the','a','an','only','just','all'])
const LEADING_SUBJECT_DET=new Set([...LEADING_STOP,...ALL_POSSESSIVES])
const ORIGIN_TIER=Object.freeze({
  told:3,
  board:3,
  profile:3,
  public:2,
  commonsense:1
})

// Graphic board properties excluded from kb.other factual lookups (Astra Review #8).
export const GRAPHIC_RELATIONS=Object.freeze(new Set(['shape','colour','color','background','fill','size','style','route','x','y','width','height','font','arrow']))

export const HUMAN_RELATION_LABELS=Object.freeze({
  is_a:'is a',
  works_in:'works in',
  workplace_loc:'works in',
  lives_in:'lives in',
  residence:'lives in',
  born_in:'born in',
  birthplace:'born in',
  birth_year:'born in',
  grew_up_in:'grew up in',
  stayed_in:'stayed in',
  capital_of:'capital of',
  at_loc:'in',
  capable_of:'can',
  has_part:'has',
  made_of:'made of',
  used_for:'used for',
  has_prop:'is',
  occupation:'works as',
  role:'is',
  duration:'stayed',
  event_time:'is',
  event_place:'is'
})

export function humanizeRelation(rel){
  const raw=String(rel??'').trim()
  if(!raw)return ''
  const key=normKey(raw).replaceAll(' ','_')
  if(Object.hasOwn(HUMAN_RELATION_LABELS,key))return HUMAN_RELATION_LABELS[key]
  return raw.replaceAll('_',' ')
}

export function humanizeDuration(count,unit){
  const n=Number(count)
  const u=String(unit??'').trim().toLowerCase()
  if(!Number.isFinite(n)||!u)return String(unit??'')
  if(u==='day')return n===1?'1 day':n+' days'
  if(u==='week')return n===1?'1 week':n+' weeks'
  if(u==='month')return n===1?'1 month':n+' months'
  if(u==='year')return n===1?'1 year':n+' years'
  if(u==='hour')return n===1?'1 hour':n+' hours'
  if(u==='minute')return n===1?'1 minute':n+' minutes'
  return n+' '+u
}

export function normKey(raw){
  const s=String(raw??'').normalize('NFKC').toLowerCase()
  let start=0,end=s.length
  while(start<end&&OUTER_PUNCT.has(s[start]))start++
  while(end>start&&OUTER_PUNCT.has(s[end-1]))end--
  let out='',prevSpace=true
  for(let i=start;i<end;i++){
    const ch=s[i]
    const code=ch.charCodeAt(0)
    const isSpace=ch===' '||ch==='\t'||ch==='\n'||ch==='\r'||code===160
    if(isSpace){
      if(!prevSpace){out+=' ';prevSpace=true}
    }else{
      out+=ch
      prevSpace=false
    }
  }
  if(out.endsWith(' '))out=out.slice(0,-1)
  return out
}

export function stripLeading(norm){
  const parts=normKey(norm).split(' ').filter(Boolean)
  let i=0
  while(i<parts.length-1&&LEADING_STOP.has(parts[i]))i++
  return parts.slice(i).join(' ')
}

export function stripSubjectKey(norm){
  const parts=normKey(norm).split(' ').filter(Boolean)
  let i=0
  while(i<parts.length-1&&LEADING_SUBJECT_DET.has(parts[i]))i++
  return parts.slice(i).join(' ')
}

export function tokensOf(norm){
  const cleaned=normKey(norm)
  return cleaned?cleaned.split(' ').filter(Boolean):[]
}

export function singularizeSimple(word){
  const w=normKey(word)
  if(w.length<=3||w.includes(' '))return w
  if(w.endsWith('ies')&&w.length>4)return w.slice(0,-3)+'y'
  if(w.endsWith('sses')||w.endsWith('shes')||w.endsWith('ches')||w.endsWith('xes')||w.endsWith('zes'))return w.slice(0,-2)
  if(w.endsWith('s')&&!w.endsWith('ss')&&!w.endsWith('us')&&!w.endsWith('is'))return w.slice(0,-1)
  return w
}

export function parseIntegerStr(raw){
  const s=String(raw??'').trim()
  if(!s.length)return null
  let i=0
  if(s[0]==='-'||s[0]==='+'){
    if(s.length===1)return null
    i=1
  }
  for(;i<s.length;i++){
    const c=s.charCodeAt(i)
    if(c<48||c>57)return null
  }
  const n=Number(s)
  return Number.isSafeInteger(n)?n:null
}

export function parseNumberStr(raw){
  if(typeof raw==='number')return Number.isFinite(raw)?raw:null
  const s=String(raw??'').trim()
  if(!s.length)return null
  let clean=''
  let seenDot=false
  let seenDigit=false
  for(let i=0;i<s.length;i++){
    const ch=s[i]
    const c=s.charCodeAt(i)
    if(ch===',')continue
    if(ch==='-'&&clean===''){clean+=ch;continue}
    if(ch==='.'&&!seenDot){clean+=ch;seenDot=true;continue}
    if(c>=48&&c<=57){clean+=ch;seenDigit=true;continue}
    if(ch===' '&&seenDigit)break
    if((ch==='C'||ch==='c'||ch==='B'||ch==='b')&&seenDigit)break
    return null
  }
  if(!seenDigit)return null
  const n=Number(clean)
  return Number.isFinite(n)?n:null
}

export function isCapitalized(raw){
  const s=String(raw??'').trim()
  if(!s.length)return false
  const first=s[0]
  return first!==first.toLowerCase()&&first===first.toUpperCase()
}

export function referentWire(r){
  const slots=[
    str('spanLabel',r.spanLabel??''),
    str('normSpan',r.normSpan??''),
    str('entityId',r.entityId??''),
    atom('kind',r.kind??'public'),
    str('label',r.label??''),
    ...(r.recordType?[str('recordType',r.recordType)]:[]),
    atom('confidence',r.confidence??'strong'),
    str('source',r.source??'')
  ]
  for(const s of (r.support??[]))slots.push(str('support',String(s)))
  return wire(r.id,'inferred.referent',...slots)
}

export function factWire(f){
  const slots=[
    str('subject',f.subject??''),
    ...(f.subjectId?[str('subjectId',f.subjectId)]:[]),
    str('relation',f.relation??''),
    str('value',f.value??''),
    ...(f.numValue!==null&&f.numValue!==undefined&&Number.isFinite(f.numValue)?[atom('numValue',f.numValue)]:[]),
    ...(f.unit?[str('unit',f.unit)]:[]),
    atom('polarity',f.polarity??'pos'),
    ...(f.quantifier&&f.quantifier!=='all'?[atom('quantifier',f.quantifier)]:[]),
    ...(f.turn!==null&&f.turn!==undefined?[atom('turn',f.turn)]:[]),
    atom('origin',f.origin??'public'),
    atom('confidence',f.confidence??'strong'),
    str('source',f.source??'')
  ]
  return wire(f.id,'inferred.fact',...slots)
}

export function setWire(s){
  const slots=[
    str('spanLabel',s.spanLabel??''),
    str('normSpan',s.normSpan??''),
    atom('op',s.op??'find'),
    ...(s.kind?[str('kind',s.kind)]:[]),
    ...(s.axis?[str('axis',s.axis)]:[]),
    ...(s.scale?[str('scale',s.scale)]:[]),
    ...(s.unit?[str('unit',s.unit)]:[]),
    ...(s.way?[atom('way',s.way)]:[]),
    ...(s.limit!==null&&s.limit!==undefined?[atom('limit',s.limit)]:[]),
    ...(s.origin?[atom('origin',s.origin)]:[]),
    atom('confidence',s.confidence??'strong'),
    str('source',s.source??''),
    ...(s.summary?[str('summary',s.summary)]:[])
  ]
  for(const item of (s.items??[]))slots.push(str('item',String(item)))
  for(const bid of (s.boardIds??[]))slots.push(ref('boardId',String(bid)))
  for(const u of (s.keptUnknown??[]))slots.push(str('keptUnknown',String(u.label??u.id??'')+(u.reason?': '+u.reason:'')))
  for(const m of (s.measures??[]))if(Number.isFinite(m))slots.push(atom('measure',m))
  return wire(s.id,'inferred.set',...slots)
}

export function conclusionWire(c){
  const slots=[
    atom('verdict',c.verdict??'unknown'),
    str('subject',c.subject??''),
    str('rel',c.rel??''),
    ...(c.object?[str('object',c.object)]:[]),
    str('answer',c.answer??''),
    str('explanation',c.explanation??'')
  ]
  for(const s of (c.sources??[]))slots.push(str('source',String(s)))
  for(const st of (c.steps??[]))slots.push(str('step',String(st)))
  return wire(c.id,'inferred.conclusion',...slots)
}

export function nothingWire(n){
  const slots=[
    str('spanLabel',n.spanLabel??''),
    str('normSpan',n.normSpan??''),
    atom('reason',n.reason??'no-records'),
    ...(n.knownKind?[str('knownKind',n.knownKind)]:[]),
    str('detail',n.detail??''),
    str('source',n.source??'')
  ]
  return wire(n.id,'inferred.nothing',...slots)
}

export function doubtWire(d){
  const slots=[
    str('spanLabel',d.spanLabel??''),
    atom('kind',d.kind??'ambiguity'),
    ...(d.preferred?[str('preferred',d.preferred)]:[]),
    str('reason',d.reason??'')
  ]
  for(const cand of (d.candidates??[]))slots.push(str('candidate',String(cand)))
  return wire(d.id,'inferred.doubt',...slots)
}

export function graphWire(g){
  const slots=[]
  for(const e of (g?.entities??[])){
    slots.push(str('entity',e.id+':'+e.label+':'+(e.kind??'entity')+(e.role?':'+e.role:'')))
  }
  for(const ed of (g?.edges??[])){
    slots.push(str('edge',ed.from+'->'+ed.label+'->'+ed.to))
  }
  return wire('inf.graph','inferred.graph',...slots)
}

function spanScore(queryNorm,itemNorm){
  if(!queryNorm||!itemNorm)return 0
  if(queryNorm===itemNorm)return 100
  const qs=stripLeading(queryNorm)
  const is=stripLeading(itemNorm)
  if(qs&&is&&qs===is)return 90
  if(qs&&is&&(is.includes(qs)||qs.includes(is))){
    const shorter=Math.min(qs.length,is.length)
    const longer=Math.max(qs.length,is.length)
    if(shorter>=3)return Math.round(50+35*(shorter/longer))
  }
  const qt=new Set(tokensOf(qs))
  const it=tokensOf(is)
  if(!qt.size||!it.length)return 0
  let hit=0
  for(const tok of it)if(qt.has(tok)||qt.has(singularizeSimple(tok)))hit++
  if(!hit)return 0
  const ratio=hit/Math.max(qt.size,it.length)
  return ratio>=0.5?Math.round(ratio*50):0
}

function pickBest(list,qNorm){
  let best=null,bestScore=0
  for(const item of list){
    const sc=spanScore(qNorm,item.normSpan||normKey(item.spanLabel))
    if(sc>bestScore){bestScore=sc;best=item}
  }
  return bestScore>=40?best:null
}

// Astra #3: keep occupation, workplace_loc, residence, and birthplace separate!
function mapRelForSolver(rel){
  const r=normKey(rel).replaceAll(' ','_')
  if(r==='is_a'||r==='kind'||r==='class'||r==='occupation'||r==='role')return 'is_a'
  if(r==='habitat'||r==='city'||r==='country'||r==='continent'||r==='at_loc'||r==='stayed_in')return 'at_loc'
  if(r==='lives_in'||r==='residence')return 'lives_in'
  if(r==='works_in'||r==='workplace_loc')return 'works_in'
  if(r==='born_in'||r==='birthplace')return 'born_in'
  if(r==='can'||r==='capable_of')return 'capable_of'
  if(r==='has'||r==='has_part')return 'has_part'
  if(r==='made_of'||r==='material')return 'made_of'
  if(r==='used_for')return 'used_for'
  return r||'has_prop'
}

function bucketCount(n){
  const v=Number(n??0)
  if(v<=0)return '0'
  if(v===1)return '1'
  if(v===2)return '2'
  if(v<=5)return '3-5'
  return '6+'
}

function normEnum(val,fallback){
  const k=normKey(val)
  return k?k.replaceAll(' ','-'):fallback
}

function conclusionScope(c){
  const srcs=(c?.sources??[]).map(s=>normKey(s))
  if(srcs.some(s=>s.includes('board')))return 'board'
  if(srcs.some(s=>s.includes('told')||s.includes('session')))return 'told'
  return 'public'
}

// Step 3 compact summary wires for the learned smallBrains (0..6 wires).
// Serialized wire type remains 'inferred.summary' for compatibility (cognitive architecture §5).
export function summarizeWorkingMemory(wm){
  if(!wm||typeof wm!=='object')return []
  const out=[]
  let sIdx=0
  for(const s of (wm.sets??[]).slice(0,3)){
    const src=normKey(s?.source)
    const origin=s?.origin==='board'||s?.kind==='board.node'?'board':src.startsWith('session')||s?.origin==='told'?'told':normEnum(s?.origin,'public')
    const count=bucketCount((s?.items??[]).length||(s?.boardIds??[]).length)
    const hasLimit=s?.limit!==null&&s?.limit!==undefined&&Number(s.limit)>0?'true':'false'
    const slots=[
      atom('kind','set'),
      atom('op',normEnum(s?.op,'find')),
      atom('origin',origin),
      atom('count',count),
      atom('hasLimit',hasLimit),
      atom('confidence',normEnum(s?.confidence,'strong'))
    ]
    if((s?.keptUnknown??[]).length>0)slots.push(atom('hasUnknown','true'))
    out.push(wire('inf.sum.set.'+(++sIdx),'inferred.summary',...slots))
  }
  let nIdx=0
  for(const n of (wm.nothings??[]).slice(0,2)){
    out.push(wire('inf.sum.nothing.'+(++nIdx),'inferred.summary',
      atom('kind','nothing'),
      atom('reason',normEnum(n?.reason,'no-records')),
      atom('knownKind',normEnum(n?.knownKind,'none'))
    ))
  }
  const g=wm.graph
  const nonSpeakerEntities=(g?.entities??[]).filter(e=>e?.id!=='party.user')
  if(g&&(nonSpeakerEntities.length>0||(g.edges??[]).length>0)){
    out.push(wire('inf.sum.graph','inferred.summary',
      atom('kind','graph'),
      atom('entities',bucketCount(nonSpeakerEntities.length)),
      atom('edges',bucketCount((g.edges??[]).length))
    ))
  }
  const firstConc=(wm.conclusions??[])[0]
  if(firstConc){
    out.push(wire('inf.sum.conclusion','inferred.summary',
      atom('kind','conclusion'),
      atom('verdict',normEnum(firstConc.verdict,'unknown')),
      atom('scope',conclusionScope(firstConc))
    ))
  }
  const hasDoubt=(wm.doubts??[]).length>0
  const hasRef=(wm.referents??[]).length>0
  const boardCompare=(wm.sets??[]).some(s=>(s?.origin==='board'||s?.kind==='board.node')&&(s?.op==='compare'||s?.op==='rank'||s?.op==='filter'||s?.op==='keep'))
    ||(wm.conclusions??[]).some(c=>(c?.sources??[]).some(src=>normKey(src).includes('board')))
  const kbOrBio=(wm.referents??[]).some(r=>r?.kind==='public'&&(normKey(r?.recordType).includes('bio')||normKey(r?.recordType).includes('person')||normKey(r?.source).includes('bio')))
    ||(wm.facts??[]).some(f=>f?.origin==='public'&&(normKey(f?.source).includes('bio')||f?.relation==='birth_year'||f?.relation==='born'||f?.relation==='died'||f?.relation==='nationality'||f?.relation==='occupation'))
  const calc=(wm.conclusions??[]).some(c=>{
    const rel=normKey(c?.rel)
    if(rel==='sum'||rel==='diff'||rel==='duration'||rel==='time'||rel==='arithmetic'||rel==='calc'||rel==='ratio'||rel==='percent'||rel==='count')return true
    return (c?.sources??[]).some(src=>{const k=normKey(src);return k.includes('calc')||k.includes('time')})
  })
  if(boardCompare||kbOrBio||calc||hasDoubt||hasRef){
    out.push(wire('inf.sum.turn','inferred.summary',
      atom('kind','turn'),
      atom('boardCompare',boardCompare?'true':'false'),
      atom('kbOrBio',kbOrBio?'true':'false'),
      atom('calc',calc?'true':'false'),
      atom('hasDoubt',hasDoubt?'true':'false'),
      atom('hasRef',hasRef?'true':'false')
    ))
  }
  return out.slice(0,6)
}

export const summaryWires=summarizeWorkingMemory

export function freezeWorkingMemory(raw){
  const referents=Object.freeze((raw.referents??[]).map(r=>Object.freeze({...r,support:Object.freeze([...(r.support??[])])})))
  const facts=Object.freeze((raw.facts??[]).map(f=>Object.freeze({...f})))
  const sets=Object.freeze((raw.sets??[]).map(s=>Object.freeze({
    ...s,
    items:Object.freeze([...(s.items??[])]),
    boardIds:Object.freeze([...(s.boardIds??[])]),
    keptUnknown:Object.freeze((s.keptUnknown??[]).map(u=>Object.freeze({...u}))),
    pairs:Object.freeze((s.pairs??[]).map(p=>Object.freeze({...p}))),
    measures:Object.freeze([...(s.measures??[])])
  })))
  const conclusions=Object.freeze((raw.conclusions??[]).map(c=>Object.freeze({
    ...c,
    sources:Object.freeze([...(c.sources??[])]),
    steps:Object.freeze([...(c.steps??[])]),
    premises:Object.freeze([...(c.premises??c.steps??[])])
  })))
  const nothings=Object.freeze((raw.nothings??[]).map(n=>Object.freeze({...n})))
  const doubts=Object.freeze((raw.doubts??[]).map(d=>Object.freeze({...d,candidates:Object.freeze([...(d.candidates??[])])})))
  const unresolved=Object.freeze((raw.unresolved??[]).map(u=>Object.freeze({...u})))
  const graph=Object.freeze({
    entities:Object.freeze((raw.graph?.entities??[]).map(e=>Object.freeze({...e}))),
    edges:Object.freeze((raw.graph?.edges??[]).map(e=>Object.freeze({...e})))
  })
  const wires=[
    ...referents.map(referentWire),
    ...facts.map(factWire),
    ...sets.map(setWire),
    ...conclusions.map(conclusionWire),
    ...nothings.map(nothingWire),
    ...doubts.map(doubtWire),
    ...(graph.entities.length||graph.edges.length?[graphWire(graph)]:[])
  ]
  const frozenWires=Object.freeze(wires)

  function forSpan(rawOrNorm){
    const q=normKey(rawOrNorm)
    if(!q)return {set:null,nothing:null,referent:null,facts:[],doubt:null}
    const set=pickBest(sets,q)
    const nothing=pickBest(nothings,q)
    const referent=pickBest(referents,q)
    const doubt=pickBest(doubts,q)
    const subjKeys=new Set()
    if(referent){
      subjKeys.add(normKey(referent.label))
      subjKeys.add(normKey(referent.entityId))
    }
    for(const item of (set?.items??[]))subjKeys.add(normKey(item))
    subjKeys.add(stripLeading(q))
    const matchedFacts=facts.filter(f=>subjKeys.has(normKey(f.subject))||subjKeys.has(normKey(f.subjectId)))
    return {set,nothing,referent,facts:matchedFacts,doubt}
  }

  function forSubject(nameOrId){
    const q=normKey(nameOrId)
    const sq=stripSubjectKey(q)
    if(!q)return {referent:null,facts:[],graph:{entities:[],edges:[]}}
    const referent=referents.find(r=>normKey(r.entityId)===q||normKey(r.label)===q||normKey(r.normSpan)===q||stripLeading(normKey(r.normSpan))===q||(sq&&stripSubjectKey(r.label)===sq))??null
    const ids=new Set([q,...(sq?[sq,'told:'+sq]:[])])
    if(referent){
      if(referent.entityId)ids.add(normKey(referent.entityId))
      if(referent.label){ids.add(normKey(referent.label));ids.add(stripSubjectKey(referent.label))}
      if(referent.normSpan)ids.add(normKey(referent.normSpan))
    }
    const matchedFacts=facts.filter(f=>ids.has(normKey(f.subject))||ids.has(stripSubjectKey(f.subject))||ids.has(normKey(f.subjectId)))
    const entities=graph.entities.filter(e=>ids.has(normKey(e.id))||ids.has(normKey(e.label)))
    const entLabels=new Set([...ids,...entities.map(e=>normKey(e.label)),...entities.map(e=>normKey(e.id))])
    const edges=graph.edges.filter(ed=>entLabels.has(normKey(ed.from))||entLabels.has(normKey(ed.to)))
    return {referent,facts:matchedFacts,graph:{entities,edges}}
  }

  function knowledgeFacts(){
    const out=[]
    const seen=new Set()
    for(const f of facts){
      // Astra #2: preserve quantifiers — non-universal premises (some/few/most/many/several)
      // must NOT be flattened into universal 'all' rules for the solver.
      const qLabel=f.quantifier||'all'
      if(qLabel!=='all')continue
      // Astra: exclude graphic board properties from reasoning knowledge facts.
      const rawRel=normKey(f.relation).replaceAll(' ','_')
      if(GRAPHIC_RELATIONS.has(rawRel))continue
      const subject=normKey(f.subject)
      const object=normKey(f.value)
      if(!subject||!object)continue
      const rel=mapRelForSolver(f.relation)
      const polarity=f.polarity==='neg'?-1:1
      const tier=ORIGIN_TIER[f.origin]??2
      const key=subject+'|'+rel+'|'+object+'|'+polarity
      if(seen.has(key))continue
      seen.add(key)
      out.push({
        subject,
        rel,
        object,
        polarity,
        weight:1.0,
        weightLabel:qLabel,
        tier,
        origin:f.origin==='public'?'knowledge':f.origin==='commonsense'?'commonsense':'session',
        source:f.source||f.origin
      })
    }
    return out
  }

  return Object.freeze({
    wires:frozenWires,
    referents,
    facts,
    sets,
    conclusions,
    nothings,
    doubts,
    unresolved,
    rounds:raw.rounds??1,
    graph,
    forSpan,
    forSubject,
    knowledgeFacts
  })
}

export const freezeInferred=freezeWorkingMemory
