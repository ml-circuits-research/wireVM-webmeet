// Stage 2: retrieveFacts — compositional 5-op retrieval (find, get, keep, rank, count)
// over (kind, relation, value, polarity) driven by knowledgeBase and syntactic-chunk wires.
// Enforces Opus §1 literal-name guard, Opus §4.2 surname guard, Opus §4.3 relation-scoped answers,
// Astra #1 explicit-negative-only semantics, and Astra #4 country area vs population scale.
// Browser-bundleable: zero node: imports, zero regex literals, zero open-class noun/verb lists.
import {normKey,stripLeading,stripSubjectKey,singularizeSimple,parseNumberStr,isCapitalized,humanizeRelation} from './schema.mjs'
import {groupsOf} from '../chunks.mjs'
import {
  NUMBER_WORDS,
  SHELL_HEADS,
  COPULA_VERBS,
  CLOSED_CLASS_WORDS,
  NEAR_DEICTIC,
  ARTICLES,
  DEMONSTRATIVES,
  ALL_POSSESSIVES,
  QUANTIFIERS,
  FIRST_PERSON_PRONOUNS,
  LOC_PRONOUNS,
  WH_WORDS
} from '../knowledge-base/grammar.mjs'

const NAMING_CUES=new Set(['called','named','titled','labelled','labeled'])
const DETERMINER_BEFORE_NOUN=new Set([...ARTICLES,...DEMONSTRATIVES,...ALL_POSSESSIVES,...QUANTIFIERS,'our','my','your','his','her','their'])
const NEG_ADJECTIVES=new Set(['unable','incapable','powerless','impossible'])
const NEG_MODIFIERS=new Set(['not','no','never','neither','none','cannot',"can't","don't","doesn't","didn't"])
const UNIVE_QUANT_MODS=new Set(['every','each','all','any','whatever','whichever'])
const SKIP_CANVAS_KEYS=new Set([
  'board','drawing','timeline','list','chart','diagram','map','graph','group','node','nodes','item','items','thing','things',
  'water','ground','land','air','desert','sea','forest','field','name','label','box','square','circle','row','column'
])
const MODAL_CAN_CUES=new Set(['can','could','able'])
const BOARD_REF_WORDS=new Set(['board','drawing','these','those','ones','anything','everything','thing','things','nodes','items'])

const isSkippedKey=k=>!k||CLOSED_CLASS_WORDS.has(k)||SKIP_CANVAS_KEYS.has(k)

function isCollectionKind(raw,kb){
  if(kb&&typeof kb.isCollectionKind==='function')return kb.isCollectionKind(raw)
  return false
}

function relationKeyOf(raw,kb,subjectKind=''){
  if(!raw||!kb||typeof kb.relationKeyFor!=='function')return ''
  return kb.relationKeyFor(raw,subjectKind)
}

function isPluralToken(raw,kb){
  const w=normKey(raw)
  if(!w)return false
  if(kb&&typeof kb.isPluralForm==='function')return kb.isPluralForm(w)
  return w.length>3&&w.endsWith('s')&&!w.endsWith('ss')&&!w.endsWith('us')&&!w.endsWith('is')
}

function chunkWords(c,order){
  return (c.parts??[]).map(i=>String(order[i]?.value??'')).filter(Boolean)
}

function getReadingsParts(reading){
  const out=[]
  for(const rows of (Array.isArray(reading)?reading:[])){
    const order=rows?.sourceOrder??[]
    if(!order.length)continue
    const chunks=Array.isArray(rows?.chunks)&&rows.chunks.length?rows.chunks:groupsOf(rows)
    out.push({rows,order,chunks})
  }
  return out
}

function findComparative(words,kb){
  for(const raw of words){
    const w=normKey(raw)
    if(typeof kb.comparativeOf==='function'){
      const c=kb.comparativeOf(w)
      if(c)return c
    }else if(kb.comparatives?.has(w)){
      return kb.comparatives.get(w)
    }
  }
  return null
}

function findLimit(words,chunkMeta){
  if(chunkMeta?.quantifier&&Number.isFinite(chunkMeta.quantifier)&&chunkMeta.quantifier>0)return chunkMeta.quantifier
  for(const raw of words){
    const w=normKey(raw)
    if(Object.hasOwn(NUMBER_WORDS,w))return NUMBER_WORDS[w]
    const n=parseNumberStr(w)
    if(n!==null&&Number.isInteger(n)&&n>0&&n<=100)return n
  }
  return null
}

// Opus §1: identify token indices that are literal labels (quoted or immediately after "called"/"named"/"titled"/"labelled").
export function literalLabelIndices(order){
  const blocked=new Set()
  for(let i=0;i<order.length;i++){
    const tok=order[i]
    if(tok?.literal==='quote')blocked.add(i)
    const prev=i>0?normKey(order[i-1]?.value):''
    if(NAMING_CUES.has(prev)){
      // Mark the entire contiguous name following the naming cue (stopping at punctuation/clause boundary/conjunction).
      for(let j=i;j<order.length;j++){
        const w=normKey(order[j]?.value)
        if(!w||w==='and'||w==='or'||w==='then'||order[j]?.boundary&&j>i)break
        blocked.add(j)
      }
    }
  }
  return blocked
}

function chunkIsLiteralLabel(chunk,order,blocked){
  if(!chunk?.parts?.length)return false
  return chunk.parts.every(idx=>blocked.has(idx))
}

function tokenBeforeIndex(idx,order){
  if(!Number.isFinite(idx)||idx<=0)return ''
  return normKey(order[idx-1]?.value)
}

// Opus §4.2: single-token surname match ONLY when capitalized and NOT preceded by an article/determiner.
function canMatchSurname(rawSpan,firstIdx,order){
  const words=String(rawSpan??'').trim().split(' ').filter(Boolean)
  if(!words.length)return false
  let i=0
  while(i<words.length-1&&DETERMINER_BEFORE_NOUN.has(normKey(words[i])))i++
  // If an article/determiner was part of the span itself ("The baker", "the ferry"), never match a surname!
  if(i>0&&words.length-i===1)return false
  const tail=words.slice(i)
  if(tail.length!==1)return true
  if(!isCapitalized(tail[0]))return false
  const prev=tokenBeforeIndex(firstIdx+i,order)
  if(prev&&DETERMINER_BEFORE_NOUN.has(prev))return false
  return true
}

// Opus Review #9 §2b: a capitalized singular or multi-word phrase without a leading article/determiner,
// number, or scope preposition (e.g. "Upper Lake", "Lower Lake", "Great River", "New City") is a proper
// name — NOT a knowledgeBase comparative/collection query!
function isProperNameNominal(ws,{scopeName,limit,hasRelClause,kb}){
  if(!ws?.length)return false
  if(scopeName||hasRelClause||limit!==null)return false
  const firstLow=normKey(ws[0])
  if(DETERMINER_BEFORE_NOUN.has(firstLow)||UNIVE_QUANT_MODS.has(firstLow))return false
  const headRaw=ws.at(-1)
  if(isPluralToken(headRaw,kb))return false
  // Multi-word capitalized phrase ("Upper Lake", "Lower Lake", "Great River", "New City") or single capitalized noun.
  return ws.every(w=>{
    const s=String(w??'').trim()
    return s.length>0&&isCapitalized(s)
  })
}

// Opus Review #9 §2c: a word in NEAR_DEICTIC ("around", "near", "nearby", "close") counts as a
// deictic "near me" location constraint ONLY when standing as a preposition before a deictic
// person/place nominal ("around me", "near us", "near here", "close to me"), NEVER as a clause-final
// verbal particle/adverb ("Turn the arrows around.", "Flip them around.") and NEVER on diagram nouns.
function hasNearDeicticPreposition(chunk,chunks,order){
  const parts=chunk?.parts??[]
  if(!parts.length)return false
  const isDeicticObj=w=>FIRST_PERSON_PRONOUNS.has(w)||LOC_PRONOUNS.has(w)
  // Case 1: attached PP chunk whose marker is NEAR_DEICTIC and whose object is deictic ("near me", "around here").
  for(const other of chunks){
    if(other.kind!=='nominal'||other.verb!==chunk.id)continue
    const mk=normKey(other.marker)
    const ows=chunkWords(other,order).map(normKey)
    if(mk&&NEAR_DEICTIC.has(mk)&&ows.some(isDeicticObj))return true
    if(mk==='to'&&ows.some(isDeicticObj)){
      const firstIdx=other.parts?.[0]
      if(firstIdx>=2&&normKey(order[firstIdx-2]?.value)==='close')return true
    }
  }
  // Case 2: immediate token sequence after the nominal: [near|around|nearby] [me|us|here] or [close] [to] [me|us|here].
  const endIdx=parts.at(-1)
  const sentId=order[endIdx]?.sent??0
  const tok=i=>(i>=0&&i<order.length&&(order[i]?.sent??0)===sentId)?normKey(order[i]?.value):''
  const t1=tok(endIdx+1),t2=tok(endIdx+2),t3=tok(endIdx+3)
  if(NEAR_DEICTIC.has(t1)&&t1!=='close'&&isDeicticObj(t2))return true
  if(t1==='close'&&t2==='to'&&isDeicticObj(t3))return true
  // Case 3: "nearby" as an explicit pre-nominal modifier inside the chunk itself (NOT clause-final particle!).
  if(parts.length>=2&&parts.slice(0,-1).some(i=>normKey(order[i]?.value)==='nearby'))return true
  return false
}

// Check whether a nominal represents a constrained KB set (Opus #9 §2b):
// requires a plural kind noun (or definite/quantified collective kind) together with a rank, number,
// scope, or relative clause; OR "the" + superlative + singular kind + scope ("the longest river in Africa").
function hasSetConstraint({scopeName,comp,limit,words,hasRelClause,hasNear,kb}){
  if(hasRelClause||hasNear)return true
  if(!words?.length)return false
  const firstLow=normKey(words[0])
  const headPlural=isPluralToken(words.at(-1),kb)
  const hasDet=DETERMINER_BEFORE_NOUN.has(firstLow)||UNIVE_QUANT_MODS.has(firstLow)
  const isSuperlative=comp?.degree==='superlative'
  // Capitalized proper name without article/number/scope ("Upper Lake", "Lower Lake", "Great River").
  if(isProperNameNominal(words,{scopeName,limit,hasRelClause,kb}))return false
  if(scopeName)return headPlural||hasDet||Boolean(comp)||limit!==null
  if(limit!==null&&limit>1&&words.length>=2)return true
  if(isSuperlative&&(hasDet||headPlural))return true
  if(comp&&headPlural)return true
  if(comp&&hasDet&&firstLow==='the')return true
  return false
}

// Resolve a modifier word against KB habitats (e.g. "sea" in "sea animal", "water" in "water bird", "land" -> "ground").
function isKnownHabitatValue(modKey,kb){
  if(!modKey)return false
  if(kb&&typeof kb.isHabitatValue==='function')return kb.isHabitatValue(modKey)
  if(kb?.general?.livesIn?.has(modKey))return true
  if(kb?.general?.animals){
    for(const a of kb.general.animals.values()){
      if(a.habitat.some(h=>normKey(h)===modKey))return true
    }
  }
  return false
}

// Strip trailing resultative property adjective (e.g. colour word) governed by an outer edit verb
// ("Turn everything that lives in the sea green." -> "sea", NOT "sea green") (Opus #9 §4b Gap 2).
function stripResultativeProperty(rawTokens,kb,hasOuterEditVerb){
  const toks=[...rawTokens]
  if(toks.length<=1)return {tokens:toks,stripped:[]}
  const stripped=[]
  const isProp=w=>{
    if(!w||!kb)return false
    if(typeof kb.isColourWord==='function'&&kb.isColourWord(w))return true
    if(hasOuterEditVerb&&typeof kb.isVisualPropertyWord==='function'&&kb.isVisualPropertyWord(w))return true
    return false
  }
  while(toks.length>1){
    const last=normKey(toks.at(-1))
    if(isProp(last)){
      // Only strip if the remaining phrase isn't just articles/prepositions.
      const rest=toks.slice(0,-1).filter(t=>!DETERMINER_BEFORE_NOUN.has(normKey(t))&&!CLOSED_CLASS_WORDS.has(normKey(t)))
      if(rest.length>0){stripped.unshift(toks.pop());continue}
    }
    break
  }
  return {tokens:toks,stripped}
}

// Evaluate a single (relation, value, polarity) predicate against a board node.
// Astra #1: returns 'yes' | 'no' | 'unknown'; missing data ALWAYS returns 'unknown'.
function evaluateBoardPredicate(node,rel,val,kb){
  const labelKey=normKey(node.label)
  const valKey=normKey(val)
  const singVal=typeof kb.singularOf==='function'?kb.singularOf(valKey):singularizeSimple(valKey)
  if(rel==='habitat'||rel==='lives_in'){
    if(typeof kb.hasHabitat==='function'){
      const r1=kb.hasHabitat(labelKey,valKey)
      if(r1.status!=='unknown')return r1
      const r2=kb.hasHabitat(labelKey,singVal)
      if(r2.status!=='unknown')return r2
      // Also check direct animal habitat array for positive match when habitat value is e.g. "sea".
      const a=kb.lookupAnimal?.(labelKey)
      if(a&&a.habitat.length){
        if(a.habitat.some(h=>normKey(h)===valKey||normKey(h)===singVal))return {status:'yes',source:'general-0'}
      }
      return {status:'unknown',source:''}
    }
    return {status:'unknown',source:''}
  }
  if(rel==='eats'){
    if(typeof kb.checkPredicate==='function'){
      return kb.checkPredicate(labelKey,'eats',valKey,{includeCommonsense:false})
    }
    return {status:'unknown',source:''}
  }
  if(rel==='can'||rel==='capable_of'){
    if(typeof kb.canDo==='function'){
      return kb.canDo(labelKey,valKey,{includeCommonsense:false})
    }
    return {status:'unknown',source:''}
  }
  if(rel==='is_a'||rel==='kind'){
    if(typeof kb.isAStatus==='function'){
      const r1=kb.isAStatus(labelKey,valKey,{includeCommonsense:false})
      if(r1.status!=='unknown')return r1
      const r2=kb.isAStatus(labelKey,singVal,{includeCommonsense:false})
      if(r2.status!=='unknown')return r2
    }
    return {status:'unknown',source:''}
  }
  return {status:'unknown',source:''}
}

// Run a compositional KEEP op over live board nodes given (relation, value, polarity).
function runBoardKeep(boardNodes,{relation,value,polarity,spanLabel},kb,addSet,addNothing,addConclusion,isQuestion,isDestructive=false){
  const matched=[]
  const keptUnknown=[]
  const positiveMatches=[]
  const usedSources=new Set()
  const isNeg=polarity==='neg'
  const desc=relation==='habitat'?(isNeg?'do not live in ':'live in ')+value
    :relation==='eats'?(isNeg?'do not eat ':'eat ')+value
    :relation==='can'?(isNeg?'cannot ':'can ')+value
    :(isNeg?'are not ':'are ')+value
  for(const n of boardNodes){
    const ev=evaluateBoardPredicate(n,relation,value,kb)
    if(ev.source)usedSources.add(ev.source)
    if(ev.status==='unknown'){
      keptUnknown.push({id:n.id,label:n.label,reason:'unknown whether '+n.label+' '+desc})
    }else if(isNeg?ev.status==='no':ev.status==='yes'){
      matched.push(n)
    }else if(isNeg&&ev.status==='yes'){
      positiveMatches.push(n)
    }
  }
  const src=usedSources.size?[...usedSources][0]:'general-0'
  const origin=src==='commonsense'?'commonsense':'public'
  // Astra #1 & #9 destructive-safety invariant:
  // `contrastNotes` NEVER modifies `matched`, `items`, or `boardIds` (`keptUnknown` always stays untouched
  // for any board edit or deletion). It ONLY informs non-destructive `isQuestion && !isDestructive`
  // explanations when positive board matches exist and the contrasting node carries an explicit
  // disjoint/non-ancestor `taxonomy-0` kind (never a supertype or subtype of `value`).
  const contrastNotes=[]
  if(isNeg&&isQuestion&&!isDestructive&&!matched.length&&positiveMatches.length&&keptUnknown.length&&kb?.taxonomy?.parents){
    const valKey=normKey(value)
    const valAncs=typeof kb.ancestorSet==='function'?kb.ancestorSet(valKey,5):new Set([valKey])
    for(const u of keptUnknown){
      const uk=normKey(u.label)
      const uAncs=typeof kb.ancestorSet==='function'?kb.ancestorSet(uk,5):new Set([uk])
      if(uAncs.has(valKey)||valAncs.has(uk))continue
      const kinds=(kb.taxonomy.parents.get(uk)??[])
        .filter(p=>(!p.dimension||p.dimension==='kind')&&normKey(p.isA)!==uk&&normKey(p.isA)!==valKey)
        .map(p=>normKey(p.isA))
      const distinct=kinds.find(k=>{
        if(!k||k===valKey||valAncs.has(k))return false
        const kAncs=typeof kb.ancestorSet==='function'?kb.ancestorSet(k,5):new Set([k])
        return !kAncs.has(valKey)
      })
      if(distinct)contrastNotes.push({id:u.id,label:u.label,kind:distinct})
    }
  }
  if(matched.length||keptUnknown.length){
    const summaryParts=[]
    if(matched.length)summaryParts.push(matched.map(n=>n.label).join(', ')+' '+desc)
    if(contrastNotes.length)summaryParts.push('distinct kind: '+contrastNotes.map(c=>c.label+' ('+c.kind+')').join(', '))
    if(keptUnknown.length)summaryParts.push('left untouched (unknown): '+keptUnknown.map(u=>u.label).join(', '))
    addSet({
      spanLabel,normSpan:normKey(spanLabel),
      op:'keep',kind:'board.node',
      items:matched.map(n=>n.label),
      boardIds:matched.map(n=>n.id),
      keptUnknown,
      relation,value,polarity,
      origin,confidence:matched.length?'strong':(contrastNotes.length?'medium':'weak'),source:src,
      summary:summaryParts.join('; ')
    })
    if(isQuestion){
      if(matched.length){
        addConclusion({
          verdict:'yes',
          subject:matched.map(n=>n.label).join(', '),
          rel:relation,
          object:value,
          answer:matched.map(n=>n.label).join(', '),
          explanation:matched.map(n=>n.label).join(', ')+' '+desc+'.',
          sources:[src],
          steps:boardNodes.map(n=>n.label+(matched.includes(n)?' matches ':' does not match ')+desc)
        })
      }else if(contrastNotes.length){
        const names=contrastNotes.map(c=>c.label)
        const details=contrastNotes.map(c=>'“'+c.label+'” is a '+c.kind)
        addConclusion({
          verdict:'yes',
          subject:names.join(', '),
          rel:relation,
          object:value,
          answer:names.join(', '),
          explanation:details.join(', ')+', not a '+value+' (unlike '+positiveMatches.map(n=>'“'+n.label+'”').join(', ')+').',
          sources:['taxonomy-0',src],
          steps:[...details,...positiveMatches.map(n=>n.label+' is a '+value)]
        })
      }else if(!keptUnknown.length){
        addConclusion({
          verdict:'no',subject:'board',rel:relation,object:value,
          answer:'no',
          explanation:'No: none of the nodes on the board '+desc+'.',
          sources:[src],
          steps:boardNodes.map(n=>n.label+' does not match '+desc)
        })
      }else{
        addConclusion({
          verdict:'unknown',subject:'board',rel:relation,object:value,
          answer:'unknown',
          explanation:'I’m not sure which nodes '+desc+'; left '+keptUnknown.map(u=>'“'+u.label+'”').join(', ')+' untouched.',
          sources:[src],
          steps:keptUnknown.map(u=>u.reason)
        })
      }
    }
    if(!matched.length&&!contrastNotes.length&&keptUnknown.length){
      addNothing({
        spanLabel,normSpan:normKey(spanLabel),
        reason:'unknown-membership',knownKind:'board.node',
        detail:'Left '+keptUnknown.map(u=>'“'+u.label+'”').join(', ')+' untouched (unknown whether '+(keptUnknown.length===1?'it':'they')+' '+desc+').',
        source:src
      })
    }
  }else{
    addNothing({
      spanLabel,normSpan:normKey(spanLabel),
      reason:'no-match',knownKind:'board.node',
      detail:'None of the nodes on the board '+desc+'.',
      source:src
    })
  }
}

// Parse a condition (relation, value, polarity) from a verb/adjective clause or modifier phrase.
// Strips trailing resultative visual property values (e.g. "green" in "lives in the sea green").
function parseConditionFromClause(chunks,relVerb,order,kb,hasOuterEditVerb=false){
  const rvWords=chunkWords(relVerb,order).map(normKey)
  const auxChunks=chunks.filter(x=>x.kind==='auxiliary'&&x.verb===relVerb.id)
  const auxWords=auxChunks.flatMap(x=>chunkWords(x,order).map(normKey))
  const negChunks=chunks.filter(x=>x.kind==='negation'&&x.verb===relVerb.id)
  const negWords=negChunks.flatMap(x=>chunkWords(x,order).map(normKey))
  const allVerbWords=[...auxWords,...negWords,...rvWords]
  const pp=chunks.find(x=>x.kind==='nominal'&&x.marker&&x.verb===relVerb.id)
  const comp=chunks.find(x=>x.kind==='nominal'&&x.role==='complement'&&x.verb===relVerb.id)
  const rawTargetWords=pp?chunkWords(pp,order):comp?chunkWords(comp,order):[]
  const {tokens:cleanTargetWords}=stripResultativeProperty(rawTargetWords,kb,hasOuterEditVerb)
  const targetRaw=stripLeading(cleanTargetWords.join(' '))
  const targetKey=normKey(targetRaw)
  const targetNeg=comp?chunkWords(comp,order).some(w=>NEG_MODIFIERS.has(normKey(w))):false
  const isNeg=Boolean(
    relVerb.negated||relVerb.meta?.negated||negChunks.length||targetNeg||
    allVerbWords.some(w=>NEG_MODIFIERS.has(w))
  )
  const polarity=isNeg?'neg':'pos'

  if(rvWords.some(w=>relationKeyOf(w,kb)==='habitat')&&targetKey){
    return {relation:'habitat',value:targetKey,polarity,extraChunk:pp??comp,cleanTargetWords}
  }
  if(rvWords.some(w=>relationKeyOf(w,kb)==='eats')&&targetKey){
    return {relation:'eats',value:targetKey,polarity,extraChunk:pp??comp,cleanTargetWords}
  }
  // Capability: "cannot swim", "can fly", "is unable to fly"
  const hasUnable=allVerbWords.some(w=>NEG_ADJECTIVES.has(w))||
    (comp&&chunkWords(comp,order).some(w=>NEG_ADJECTIVES.has(normKey(w))))
  const hasModal=allVerbWords.some(w=>MODAL_CAN_CUES.has(w)||w==='cannot'||w==="can't")||hasUnable
  let bareCap=''
  if(!hasModal&&!targetKey&&kb?.general?.animals){
    for(const w of rvWords){
      if(!w||COPULA_VERBS.has(w)||NEG_MODIFIERS.has(w))continue
      const stem=typeof kb.singularOf==='function'?normKey(kb.singularOf(w)):singularizeSimple(w)
      for(const anim of kb.general.animals.values()){
        if(anim.can.includes(w)||anim.cannot.includes(w)){bareCap=w;break}
        if(stem&&(anim.can.includes(stem)||anim.cannot.includes(stem))){bareCap=stem;break}
      }
      if(bareCap)break
    }
  }
  if(hasModal||bareCap){
    const nextV=bareCap?null:chunks.find(v=>v.kind==='verb'&&v.id!==relVerb.id&&(v.verb===relVerb.id||(v.parts?.[0]??0)>(relVerb.parts?.at(-1)??-1)))
    const ability=bareCap
      ||rvWords.find(w=>!MODAL_CAN_CUES.has(w)&&!NEG_MODIFIERS.has(w)&&!NEG_ADJECTIVES.has(w)&&!COPULA_VERBS.has(w)&&!['do','does','did','to'].includes(w))
      ||(nextV?chunkWords(nextV,order).map(normKey).find(w=>w&&w!=='to'):'')
      ||''
    if(ability){
      return {relation:'can',value:ability,polarity:hasUnable?'neg':polarity,extraChunk:nextV??null}
    }
  }
  if(rvWords.some(w=>COPULA_VERBS.has(w))&&targetKey){
    // Clean leading "no" / "not" from target value ("no tool" -> "tool").
    const tWords=targetKey.split(' ').filter(w=>w&&!NEG_MODIFIERS.has(w))
    const cleaned=stripLeading(tWords.join(' '))
    if(cleaned&&!isSkippedKey(cleaned)){
      return {relation:'is_a',value:cleaned,polarity,extraChunk:comp??pp,cleanTargetWords}
    }
  }
  return null
}

// Parse "unable to <verb>" directly from ordered tokens inside a clause (fallback when chunker splits adjective from verb).
function scanUnableClause(order){
  const low=order.map(p=>normKey(p?.value))
  for(let i=0;i<low.length;i++){
    if(!NEG_ADJECTIVES.has(low[i]))continue
    if(low[i+1]==='to'&&i+2<low.length&&low[i+2]){
      return {relation:'can',value:low[i+2],polarity:'neg',spanLabel:order.slice(i,i+3).map(p=>p.value).join(' ')}
    }
  }
  return null
}

// Parse "is/are no/not [a/an] <multi-word kind>" (including "not a musical instrument", "is no tool").
function scanNegKindClause(order,kb,hasOuterEditVerb=false){
  const low=order.map(p=>normKey(p?.value))
  if(!low.some(w=>COPULA_VERBS.has(w)))return null
  for(let i=0;i<low.length;i++){
    if(low[i]!=='no'&&low[i]!=='not')continue
    let j=i+1
    while(j<low.length&&DETERMINER_BEFORE_NOUN.has(low[j]))j++
    const rawPhrase=[]
    for(let k=j;k<order.length&&rawPhrase.length<3;k++){
      const w=normKey(order[k]?.value)
      if(!w||CLOSED_CLASS_WORDS.has(w))break
      rawPhrase.push(order[k].value)
    }
    const {tokens:cleanPhrase}=stripResultativeProperty(rawPhrase,kb,hasOuterEditVerb)
    const kind=normKey(cleanPhrase.join(' '))
    if(kind&&!isSkippedKey(kind)){
      return {relation:'is_a',value:kind,polarity:'neg',spanLabel:order.slice(i,j+cleanPhrase.length).map(p=>p.value).join(' ')}
    }
  }
  return null
}

// Resolve a country's requested property via knowledgeBase (no hardcoded property branches).
function countryProperty(country,propKey,kb){
  if(kb&&typeof kb.countryProperty==='function')return kb.countryProperty(country,propKey)
  return null
}

export function retrieveFacts(sessionCtx,kb,reading){
  const referents=[...sessionCtx.referents]
  const facts=[...sessionCtx.facts]
  const sets=[]
  const conclusions=[]
  const nothings=[]
  const doubts=[...sessionCtx.doubts]
  const graph={entities:[...sessionCtx.graph.entities],edges:[...sessionCtx.graph.edges]}

  let rSeq=referents.length
  let fSeq=facts.length
  let sSeq=0,cSeq=0,nSeq=0,dSeq=0

  const hasRef=(normSpan,label)=>referents.some(r=>r.normSpan===normSpan&&normKey(r.label)===normKey(label))
  const addRef=item=>{
    const ns=item.normSpan??normKey(item.spanLabel)
    if(hasRef(ns,item.label))return
    referents.push({id:'ir'+(++rSeq),support:[],...item,normSpan:ns})
  }
  const addFact=item=>{
    if(facts.some(f=>normKey(f.subject)===normKey(item.subject)&&normKey(f.relation)===normKey(item.relation)&&normKey(f.value)===normKey(item.value)&&f.polarity===(item.polarity??'pos')))return
    facts.push({id:'if'+(++fSeq),numValue:null,unit:'',polarity:'pos',quantifier:'all',turn:null,origin:'public',confidence:'strong',source:'kb',...item})
  }
  const addSet=item=>{
    const ns=item.normSpan??normKey(item.spanLabel)
    if(sets.some(s=>s.normSpan===ns&&s.op===item.op))return
    sets.push({id:'is'+(++sSeq),boardIds:[],keptUnknown:[],pairs:[],measures:[],axis:'',scale:'',unit:'',way:'up',limit:null,origin:'public',confidence:'strong',source:'inferred',summary:'',...item,normSpan:ns})
  }
  const addConclusion=item=>{
    if(conclusions.some(c=>c.verdict===item.verdict&&normKey(c.subject)===normKey(item.subject)&&normKey(c.rel)===normKey(item.rel)&&normKey(c.answer)===normKey(item.answer)))return
    conclusions.push({id:'ic'+(++cSeq),object:'',sources:[],steps:[],premises:item.steps??[],...item})
  }
  const addNothing=item=>{
    const ns=item.normSpan??normKey(item.spanLabel)
    if(nothings.some(n=>n.normSpan===ns&&n.reason===item.reason))return
    nothings.push({id:'in'+(++nSeq),knownKind:'',detail:'',source:'kb',...item,normSpan:ns})
  }
  const addDoubt=item=>{
    doubts.push({id:'id'+(++dSeq),candidates:[],preferred:'',reason:'',...item})
  }

  const partsList=getReadingsParts(reading)

  // 1. Entity resolution & `get` ("each with its capital") — respecting Opus §1 literal-name guard & Opus §4.2 surname guard.
  for(const {order,chunks} of partsList){
    const blocked=literalLabelIndices(order)
    const msgLow=order.map(p=>normKey(p.value))
    const isQuestion=order.some(p=>p?.ask)||chunks.some(c=>c.kind==='verb'&&c.form==='interrogative')

    // Collect all countries mentioned in this part (supports "Add Kenya, Egypt and Ghana, each with its capital.").
    const partCountries=[]
    let withItsRel=''
    for(let i=0;i+1<msgLow.length;i++){
      if((msgLow[i]==='its'||msgLow[i]==='their')&&msgLow[i+1]){
        const cand=msgLow[i+1]
        const relKey=relationKeyOf(cand,kb,'country')
        if(relKey){
          withItsRel=relKey
          break
        }
      }
    }

    for(const c of chunks){
      if(c.kind!=='nominal')continue
      if(chunkIsLiteralLabel(c,order,blocked))continue
      const rawSpan=chunkWords(c,order).join(' ')
      const clean=stripLeading(rawSpan)
      const ck=normKey(clean)
      if(isSkippedKey(ck))continue
      const singCk=typeof kb.singularOf==='function'?kb.singularOf(ck):singularizeSimple(ck)
      if(isCollectionKind(singCk,kb)||isCollectionKind(ck,kb))continue
      if(sessionCtx.boardNodes.some(n=>normKey(n.label)===ck))continue
      if(sessionCtx.referents.some(r=>r.kind==='told'&&(normKey(r.label)===ck||r.normSpan===ck||stripSubjectKey(r.label)===ck)))continue
      if(sessionCtx.graph?.entities?.some(e=>typeof e?.id==='string'&&e.id.startsWith('told:')&&(normKey(e.label)===ck||stripSubjectKey(e.label)===ck)))continue
      if((sessionCtx.mentionedPeople??[]).some(p=>normKey(p)===ck))continue

      // Country entity
      const country=kb.lookupCountry(ck)
      if(country){
        if(!partCountries.some(x=>x.iso3===country.iso3&&x.name===country.name))partCountries.push(country)
        addRef({
          spanLabel:rawSpan,normSpan:normKey(rawSpan),entityId:country.iso3||ck,
          kind:'public',label:country.name,recordType:'k.geo.country',
          confidence:'strong',source:'places-2',support:country.iso3?[country.iso3]:[]
        })
        if(country.capital)addFact({subject:country.name,subjectId:country.iso3,relation:'capital',value:country.capital,origin:'public',source:'places-2'})
        if(country.continent)addFact({subject:country.name,subjectId:country.iso3,relation:'continent',value:country.continent,origin:'public',source:'places-2'})
        if(country.population!==null)addFact({subject:country.name,subjectId:country.iso3,relation:'population',value:String(country.population),numValue:country.population,unit:'people',origin:'public',source:'places-2'})
        if(country.area!==null)addFact({subject:country.name,subjectId:country.iso3,relation:'area',value:String(country.area),numValue:country.area,unit:'km²',origin:'public',source:'places-2'})
        continue
      }

      // City entity
      const cities=kb.lookupCity(ck)
      if(cities.length){
        const best=cities.slice().sort((a,b)=>(b.population??0)-(a.population??0))[0]
        const label=best.canonical||best.name
        addRef({
          spanLabel:rawSpan,normSpan:normKey(rawSpan),entityId:best.id||ck,
          kind:'public',label,recordType:'k.geo.city',
          confidence:'strong',source:'places-2'
        })
        if(best.country)addFact({subject:label,subjectId:best.id,relation:'country',value:best.country,origin:'public',source:'places-2'})
        if(best.population!==null)addFact({subject:label,subjectId:best.id,relation:'population',value:String(best.population),numValue:best.population,unit:'people',origin:'public',source:'places-2'})
        continue
      }

      // Biography entity — Opus §4.2: surname allowed ONLY when capitalized & NOT preceded by article/determiner!
      // Astra #10 §7: verify entity identity and requested biographical relation before matching single-token given names
      // (so narrative/unknown questions like a note or hummed tune mentioning "Idris" never leak ancient biography facts).
      const hasBirthCue=msgLow.some(w=>relationKeyOf(w,kb,'person')==='birthplace'||relationKeyOf(w,kb,'person')==='birth_year')
      const hasOccCue=msgLow.some(w=>relationKeyOf(w,kb,'person')==='occupation')
      const asksWhereBorn=isQuestion&&msgLow.includes('where')&&hasBirthCue
      const asksWhenBorn=isQuestion&&msgLow.includes('when')&&hasBirthCue
      const asksWho=isQuestion&&msgLow.includes('who')&&(msgLow.includes('was')||msgLow.includes('is'))
      const asksOverview=msgLow.includes('about')&&msgLow.some(w=>w==='tell'||w==='share'||w==='know'||w==='facts')
      const hasTimelineCue=msgLow.some(w=>w==='timeline'||w==='chronology'||w==='biography')
      const hasBioRelationCue=hasBirthCue||hasOccCue||asksWho||asksOverview||hasTimelineCue
      const isSingleGivenName=!ck.includes(' ')&&Boolean(kb.general?.givenNames?.has(ck))
      const lastRawWord=String(rawSpan??'').trim().split(' ').filter(Boolean).at(-1)??''
      const singleUncapitalized=!ck.includes(' ')&&!isCapitalized(lastRawWord)
      const allowSurname=canMatchSurname(rawSpan,c.parts?.[0]??0,order)
      const bios=(singleUncapitalized||(isSingleGivenName&&!hasBioRelationCue))?[]:kb.lookupPerson(ck,{allowSurname})
      if(bios.length){
        const best=bios[0]
        addRef({
          spanLabel:rawSpan,normSpan:normKey(rawSpan),entityId:best.id,
          kind:'public',label:best.name,recordType:'k.biographies.person',
          confidence:bios.length===1?'strong':'weak',source:'biography-0',
          support:best.birthYear!==null?['born '+best.birthYear]:[]
        })
        if(best.birthYear!==null&&(hasBioRelationCue||ck.includes(' ')))addFact({subject:best.name,subjectId:best.id,relation:'birth_year',value:String(best.birthYear),numValue:best.birthYear,unit:'year',origin:'public',source:'biography-0'})
        if(best.birthplace&&(hasBioRelationCue||ck.includes(' ')))addFact({subject:best.name,subjectId:best.id,relation:'birthplace',value:best.birthplace,origin:'public',source:'biography-0'})
        if(best.occupation&&(hasBioRelationCue||ck.includes(' ')))addFact({subject:best.name,subjectId:best.id,relation:'occupation',value:best.occupation,origin:'public',source:'biography-0'})

        // Opus §4.3: answer ONLY the queried relation in full sentence form!
        if(asksWhereBorn){
          if(best.birthplace){
            addConclusion({
              verdict:'value',subject:best.name,rel:'birthplace',
              answer:best.birthplace,
              explanation:best.name+' was born in '+best.birthplace+'.',
              sources:['biography-0'],
              steps:[best.name+' birthplace is '+best.birthplace]
            })
          }else{
            addConclusion({
              verdict:'unknown',subject:best.name,rel:'birthplace',
              answer:'unknown',
              explanation:'I don’t know where '+best.name+' was born.',
              sources:['biography-0'],steps:[]
            })
          }
        }else if(asksWhenBorn){
          if(best.birthYear!==null){
            addConclusion({
              verdict:'value',subject:best.name,rel:'birth_year',
              answer:String(best.birthYear),
              explanation:best.name+' was born in '+best.birthYear+'.',
              sources:['biography-0'],
              steps:[best.name+' birth year is '+best.birthYear]
            })
          }else{
            addConclusion({
              verdict:'unknown',subject:best.name,rel:'birth_year',
              answer:'unknown',
              explanation:'I don’t know when '+best.name+' was born.',
              sources:['biography-0'],steps:[]
            })
          }
        }else if(asksWho){
          const desc=[]
          if(best.occupation)desc.push(best.occupation.toLowerCase())
          if(best.birthYear!==null&&best.birthplace)desc.push('born '+best.birthYear+' in '+best.birthplace)
          else if(best.birthYear!==null)desc.push('born '+best.birthYear)
          else if(best.birthplace)desc.push('born in '+best.birthplace)
          const body=desc.length?best.name+' was '+desc.join(', ')+'.':best.name+'.'
          addConclusion({
            verdict:'value',subject:best.name,rel:'biography',
            answer:best.name,explanation:body,
            sources:['biography-0'],steps:desc
          })
        }
        if(bios.length>1&&(bios[1].popularity??0)>=((best.popularity??0)*0.85)){
          addDoubt({
            spanLabel:rawSpan,kind:'ambiguous-person',
            candidates:bios.slice(0,3).map(b=>b.name),
            preferred:best.name,
            reason:'Multiple biographical records match '+rawSpan
          })
        }
        continue
      }

      // Animal entity
      const animal=kb.lookupAnimal(ck)??kb.lookupAnimal(singularizeSimple(ck))
      if(animal){
        addRef({spanLabel:rawSpan,normSpan:normKey(rawSpan),entityId:'animal:'+normKey(animal.name),kind:'public',label:animal.name,recordType:'k.animals.animal',confidence:'strong',source:'general-0'})
        for(const h of animal.habitat)addFact({subject:animal.name,relation:'habitat',value:h,origin:'public',source:'general-0'})
        for(const e of animal.eats)addFact({subject:animal.name,relation:'eats',value:e,origin:'public',source:'general-0'})
        for(const cap of animal.can)addFact({subject:animal.name,relation:'can',value:cap,origin:'public',source:'general-0'})
        for(const cap of animal.cannot)addFact({subject:animal.name,relation:'can',value:cap,polarity:'neg',origin:'public',source:'general-0'})
        if(animal.animalClass)addFact({subject:animal.name,relation:'is_a',value:animal.animalClass,origin:'public',source:'general-0'})
      }
    }

    // Opus §3: fallback scan for multi-word names or countries separated by commas ("Add Kenya, Egypt and Ghana, each with its capital.")
    if(withItsRel){
      for(let i=0;i<order.length;i++){
        if(blocked.has(i))continue
        const w=normKey(order[i]?.value)
        if(!w||isSkippedKey(w)||isCollectionKind(w,kb))continue
        const c=kb.lookupCountry(w)
        if(c&&!partCountries.some(x=>x.iso3===c.iso3&&x.name===c.name)){
          partCountries.push(c)
          addRef({
            spanLabel:String(order[i].value),normSpan:w,entityId:c.iso3||w,
            kind:'public',label:c.name,recordType:'k.geo.country',
            confidence:'strong',source:'places-2',support:c.iso3?[c.iso3]:[]
          })
          if(c.capital)addFact({subject:c.name,subjectId:c.iso3,relation:'capital',value:c.capital,origin:'public',source:'places-2'})
        }
      }
    }

    // `get` op: materialize 0-hop relation ("with its capital", "each with its capital") for ALL mentioned countries!
    const hasRankWord=msgLow.some(w=>kb.comparativeOf?.(w)?.degree==='superlative')
    if(withItsRel&&partCountries.length&&!hasRankWord){
      const allItems=[]
      const allPairs=[]
      for(const country of partCountries){
        const prop=countryProperty(country,withItsRel,kb)
        if(!prop)continue
        if(!graph.entities.some(e=>normKey(e.label)===normKey(country.name))){
          graph.entities.push({id:country.iso3||normKey(country.name),label:country.name,kind:'place',role:'country'})
        }
        if(!graph.entities.some(e=>normKey(e.label)===normKey(prop.label))){
          graph.entities.push({id:prop.id,label:prop.label,kind:prop.kind,role:prop.rel})
        }
        if(!graph.edges.some(e=>normKey(e.from)===normKey(country.name)&&normKey(e.to)===normKey(prop.label)&&normKey(e.label)===prop.rel)){
          graph.edges.push({from:country.name,to:prop.label,label:prop.rel,origin:'public',source:'places-2'})
        }
        allItems.push(country.name,prop.label)
        allPairs.push({from:country.name,to:prop.label,label:prop.rel})
        if(partCountries.length===1){
          addRef({
            spanLabel:'its '+withItsRel,normSpan:'its '+withItsRel,
            entityId:prop.id,kind:'public',label:prop.label,recordType:'k.geo.'+prop.kind,
            confidence:'strong',source:'places-2',support:[prop.rel+' of '+country.name]
          })
          addSet({
            spanLabel:'its '+withItsRel,normSpan:'its '+withItsRel,
            op:'get',kind:withItsRel,items:[prop.label],
            origin:'public',confidence:'strong',source:'places-2',
            summary:prop.rel+' of '+country.name+': '+prop.label
          })
        }
      }
      if(allPairs.length){
        const uniqueItems=[...new Set(allItems)]
        const span=partCountries.length===1?partCountries[0].name+' with its '+withItsRel:'each with its '+withItsRel
        addSet({
          spanLabel:span,normSpan:normKey(span),
          op:'get',kind:'place',items:uniqueItems,pairs:allPairs,
          origin:'public',confidence:'strong',source:'places-2',
          summary:allPairs.map(p=>p.from+' ('+p.label+': '+p.to+')').join(', ')
        })
      }
    }

    // Opus §4.3: relation-specific factual question checks ("Is Tokyo in Germany?", "How long does an elephant live?", "What do bees make?")
    if(isQuestion){
      // "Is <city> in <country>?"
      if(msgLow[0]==='is'&&msgLow.includes('in')){
        const inIdx=msgLow.indexOf('in')
        const subjTok=stripLeading(msgLow.slice(1,inIdx).join(' '))
        const objTok=stripLeading(msgLow.slice(inIdx+1).join(' '))
        if(subjTok&&objTok){
          const cityHits=kb.lookupCity(subjTok)
          const targetCountry=kb.lookupCountry(objTok)
          if(cityHits.length&&targetCountry){
            const best=cityHits.slice().sort((a,b)=>(b.population??0)-(a.population??0))[0]
            if(best.country){
              const actualCountry=kb.lookupCountry(best.country)
              const match=normKey(best.country)===normKey(targetCountry.name)||(actualCountry&&actualCountry.iso3===targetCountry.iso3)
              addConclusion({
                verdict:match?'yes':'no',subject:best.canonical||best.name,rel:'country',object:targetCountry.name,
                answer:match?'yes':'no',
                explanation:match
                  ?'Yes — '+(best.canonical||best.name)+' is in '+targetCountry.name+'.'
                  :'No — '+(best.canonical||best.name)+' is in '+best.country+', not '+targetCountry.name+'.',
                sources:['places-2'],
                steps:[(best.canonical||best.name)+' is in '+best.country]
              })
            }
          }
        }
      }
      // "How long does <animal> live?" -> lifespan is NOT in general-0; return honest unknown (NEVER habitat!).
      if(msgLow[0]==='how'&&msgLow[1]==='long'&&msgLow.some(w=>{const r=relationKeyOf(w,kb,'animal');return r==='habitat'||r==='lifespan'})){
        const animalTok=msgLow.find(w=>kb.lookupAnimal(w)||kb.lookupAnimal(singularizeSimple(w)))
        if(animalTok){
          addConclusion({
            verdict:'unknown',subject:animalTok,rel:'lifespan',
            answer:'unknown',
            explanation:'I don’t know — I don’t have how long a '+animalTok+' lives on record.',
            sources:[],steps:['lifespan not on record']
          })
        }
      }
      // "What do <animal>s make/produce?" -> return honest unknown if not on record (NEVER habitat!).
      if(msgLow[0]==='what'&&msgLow.some(w=>relationKeyOf(w,kb,'animal')==='produces')){
        const animalTok=msgLow.find(w=>kb.lookupAnimal(w)||kb.lookupAnimal(singularizeSimple(w)))
        if(animalTok){
          addConclusion({
            verdict:'unknown',subject:animalTok,rel:'produces',
            answer:'unknown',
            explanation:'I don’t know — I don’t have what '+animalTok+' make on record.',
            sources:[],steps:['produces not on record']
          })
        }
      }
    }
  }

  // Enrich board nodes with KB facts so filters & tools share them.
  for(const node of sessionCtx.boardNodes){
    const nk=normKey(node.label)
    const animal=kb.lookupAnimal(nk)??kb.lookupAnimal(singularizeSimple(nk))
    if(animal){
      for(const h of animal.habitat)addFact({subject:node.label,subjectId:node.id,relation:'habitat',value:h,origin:'public',source:'general-0'})
      for(const at of kb.habitatsOf(nk))addFact({subject:node.label,subjectId:node.id,relation:'at_loc',value:at,origin:'public',source:'general-0'})
      for(const e of animal.eats)addFact({subject:node.label,subjectId:node.id,relation:'eats',value:e,origin:'public',source:'general-0'})
      for(const cap of animal.can)addFact({subject:node.label,subjectId:node.id,relation:'can',value:cap,origin:'public',source:'general-0'})
      for(const cap of animal.cannot)addFact({subject:node.label,subjectId:node.id,relation:'can',value:cap,polarity:'neg',origin:'public',source:'general-0'})
      if(animal.animalClass)addFact({subject:node.label,subjectId:node.id,relation:'is_a',value:animal.animalClass,origin:'public',source:'general-0'})
    }
    if(kb.taxonomy?.parents?.has(nk)){
      for(const p of kb.taxonomy.parents.get(nk)){
        if(!p.dimension||p.dimension==='kind')addFact({subject:node.label,subjectId:node.id,relation:'is_a',value:p.isA,origin:'public',source:'taxonomy-0'})
      }
    }
  }

  // 2. Public collection queries (`rank`, `find`, `count`) — STRICT Opus §1 literal-name guard!
  for(const {order,chunks} of partsList){
    const blocked=literalLabelIndices(order)
    const allWords=order.map(p=>normKey(p.value))
    const hasCountCue=allWords.some((w,i)=>w==='how'&&allWords[i+1]==='many')
    for(let i=0;i<chunks.length;i++){
      const c=chunks[i]
      if(c.kind!=='nominal')continue
      // Opus §1: literal label (quoted or after "called"/"named") is NEVER a KB collection!
      if(chunkIsLiteralLabel(c,order,blocked))continue
      const ws=chunkWords(c,order)
      const low=ws.map(normKey)
      const headRaw=low.at(-1)??''
      const headSing=typeof kb.singularOf==='function'?kb.singularOf(headRaw):singularizeSimple(headRaw)
      if(isCollectionKind(headSing,kb)){
        const isScopePrep=m=>m==='in'||m==='of'||m==='within'||m==='across'||m==='inside'||m==='throughout'
        const directPP=chunks.find(x=>x.kind==='nominal'&&isScopePrep(normKey(x.marker))&&x.verb===c.id)
          ??(chunks[i+1]?.kind==='marker'&&isScopePrep(normKey(chunkWords(chunks[i+1],order).join(' ')))&&chunks[i+2]?.kind==='nominal'?chunks[i+2]:null)
        // Also support clause-level scope PP when `c` is the subject of a stative verb ("Which seas belong to Bolivia?", "What seas are in Austria?").
        const hostVerb=c.role==='subject'&&c.verb?chunks.find(v=>v.kind==='verb'&&v.id===c.verb):null
        const verbPP=!directPP&&hostVerb?chunks.find(x=>{
          if(x.kind!=='nominal'||x.id===c.id||x.verb!==hostVerb.id)return false
          const mk=normKey(x.marker)
          return mk==='in'||mk==='of'||mk==='to'
        }):null
        const pp=directPP??verbPP
        const scopeName=pp&&!chunkIsLiteralLabel(pp,order,blocked)?stripLeading(chunkWords(pp,order).join(' ')):''
        // Support copular predicate superlatives ("Which three rivers in Africa are the longest?").
        const predChunks=hostVerb&&chunkWords(hostVerb,order).some(w=>COPULA_VERBS.has(normKey(w)))
          ?chunks.filter(x=>x.id!==c.id&&x.verb===hostVerb.id&&(x.kind==='nominal'||x.kind==='modifier'))
          :[]
        const comp=findComparative(ws,kb)??(predChunks.length?findComparative(predChunks.flatMap(x=>chunkWords(x,order)),kb):null)
        const limit=findLimit(ws,c.meta)
        const hasNear=hasNearDeicticPreposition(c,chunks,order)
        const hasRelClause=chunks.some(v=>v.kind==='verb'&&v.verb===c.id)
        // Opus #1 & Opus #9 §2b: bare nouns AND capitalized proper names ("Upper Lake", "Lower Lake")
        // without article/determiner/number/scope are ALWAYS literal labels, never KB collections!
        if(!hasSetConstraint({scopeName,comp,limit,words:ws,hasRelClause,hasNear,kb})){
          continue
        }
        const nearNoScope=Boolean(hasNear&&!scopeName)
        if(!nearNoScope&&!scopeName&&!comp&&limit===null){
          continue
        }
        const fullSpan=pp?ws.join(' ')+' '+(pp.marker||chunkWords(chunks[i+1],order).join(' '))+' '+chunkWords(pp,order).join(' '):ws.join(' ')
        // Astra #4: pass comparative scale so country "largest" uses area (size) vs "most populous" (amount).
        const qRes=!nearNoScope&&typeof kb.queryEntities==='function'
          ?kb.queryEntities({kind:headSing,scopeName,orderByScale:comp?.scale||'',way:comp?.way||'',limit})
          :{status:'no-records',items:[],measures:[],axis:'',unit:'',scale:'',way:'up',source:''}
        // Opus #9 §4b Gap 3: whenever an explicit scope place is present and yields 0 records
        // (or the scope cannot apply to that kind, e.g. "seas of Switzerland"), ALWAYS emit `nothing`
        // and NEVER fall back to an unfiltered global list!
        if((qRes.status==='no-records'&&scopeName)||nearNoScope){
          addNothing({
            spanLabel:fullSpan,normSpan:normKey(fullSpan),
            reason:nearNoScope?'unknown-location':(qRes.reason||'no-records'),knownKind:headSing,
            detail:nearNoScope?('No '+headSing+' records near you (location is unknown).'):('No '+headSing+' records found for '+scopeName+'.'),
            source:qRes.source||'places-2'
          })
          continue
        }
        if(qRes.status==='found'&&qRes.items.length>0){
          const chosen=qRes.items
          const op=hasCountCue?'count':(comp&&qRes.measures.length?'rank':'find')
          const names=chosen.map(x=>x.label)
          addSet({
            spanLabel:fullSpan,normSpan:normKey(fullSpan),
            op,kind:headSing,items:names,measures:qRes.measures,
            axis:qRes.axis,scale:comp?.scale||qRes.scale,unit:qRes.unit,way:qRes.way,limit,
            origin:'public',confidence:'strong',source:qRes.source||'places-2',
            summary:(names.length+' '+headSing+(names.length===1?'':'s')+(scopeName?' of '+scopeName:'')+(op==='rank'?' ranked by '+qRes.axis:''))
          })
          if(op==='count'){
            addConclusion({
              verdict:'value',subject:scopeName||headSing,rel:'count',
              answer:String(names.length),
              explanation:'There are '+names.length+' '+headSing+(names.length===1?'':'s')+(scopeName?' in '+scopeName:'')+'.',
              sources:[qRes.source||'places-2'],steps:[names.length+' matching records']
            })
          }else if(op==='rank'&&names.length){
            addConclusion({
              verdict:'value',subject:scopeName||headSing,rel:qRes.axis,
              answer:names.join(', '),
              explanation:names.join(', ')+' (by '+humanizeRelation(qRes.axis)+', from '+(qRes.source||'places-2')+').',
              sources:[qRes.source||'places-2'],
              steps:chosen.map(x=>x.label+': '+x.measure+(qRes.unit?' '+qRes.unit:''))
            })
          }
        }
        continue
      }
      // Opus §1 & Opus §9 §2c: common nouns with no entity table (e.g. "Hotel", "Bakery", "Station")
      // produce `nothing` ONLY when explicitly constrained by a deictic preposition ("near me") or
      // comparative ("best restaurants") — NEVER for verbal particles ("Turn the arrows around.") or diagram nouns!
      if(headRaw&&!isSkippedKey(headRaw)&&!SHELL_HEADS.has(headRaw)&&typeof kb.queryEntities==='function'){
        const hasNear=hasNearDeicticPreposition(c,chunks,order)
        const hasComp=Boolean(findComparative(ws,kb))&&!isProperNameNominal(ws,{scopeName:'',limit:null,hasRelClause:false,kb})
        if((hasNear||hasComp)&&!kb.lookupCountry(headRaw)&&!kb.lookupCity(headRaw).length&&!kb.lookupPerson(headRaw).length&&!kb.lookupAnimal(headRaw)){
          const qRes=kb.queryEntities({kind:headRaw})
          if(qRes.status==='no-records'&&qRes.knownKind){
            const tail=hasNear?' (location is unknown)':''
            addNothing({
              spanLabel:ws.join(' '),normSpan:normKey(ws.join(' ')),
              reason:'no-records',knownKind:qRes.kind,
              detail:'No records of '+headRaw+' in my knowledge base'+tail+'.',
              source:'kb'
            })
          }
        }
      }
    }
  }

  // 3. Biographical / temporal timelines (`rank` over birth_year)
  for(const {order,chunks} of partsList){
    const blocked=literalLabelIndices(order)
    const lowAll=order.map(p=>normKey(p.value))
    const hasTimeline=Boolean(kb.diagramAdvice?.({kind:'timeline'})?.diagramKind)&&lowAll.some(w=>w==='timeline'||w==='chronology'||w==='sequence')
    const hasBorn=lowAll.some(w=>relationKeyOf(w,kb,'person')==='birthplace'||relationKeyOf(w,kb,'person')==='birth_year')
    if(!hasTimeline&&!hasBorn)continue
    const people=[]
    for(const c of chunks){
      if(c.kind!=='nominal'||chunkIsLiteralLabel(c,order,blocked))continue
      const raw=chunkWords(c,order).join(' ')
      const ck=normKey(stripLeading(raw))
      if(isSkippedKey(ck))continue
      const allowSurname=canMatchSurname(raw,c.parts?.[0]??0,order)
      const hits=kb.lookupPerson(ck,{allowSurname})
      if(hits.length&&hits[0].birthYear!==null){
        if(!people.some(p=>p.name===hits[0].name))people.push(hits[0])
      }
    }
    if(people.length>=2){
      people.sort((a,b)=>a.birthYear-b.birthYear)
      const names=people.map(p=>p.name)
      const years=people.map(p=>p.birthYear)
      const pairs=[]
      for(let i=0;i<people.length-1;i++){
        pairs.push({from:people[i].name,to:people[i+1].name,label:people[i].birthYear+' -> '+people[i+1].birthYear})
      }
      const tlChunk=chunks.find(c=>c.kind==='nominal'&&chunkWords(c,order).some(w=>{const k=normKey(w);return k==='timeline'||k==='chronology'||k==='sequence'}))
      const spanLabel=tlChunk?order.slice(tlChunk.parts[0]).map(p=>p.value).join(' '):names.join(', ')
      addSet({
        spanLabel,normSpan:normKey(spanLabel),
        op:'rank',kind:'person',items:names,pairs,measures:years,
        axis:'birth_year',scale:'time',unit:'year',way:'up',limit:names.length,
        confidence:'strong',source:'biography-0',
        summary:'Ordered by birth year: '+people.map(p=>p.name+' ('+p.birthYear+')').join(', ')
      })
      addConclusion({
        verdict:'value',subject:names.join(', '),rel:'birth_year',
        answer:people.map(p=>p.name+' ('+p.birthYear+')').join(', '),
        explanation:'Birth years from biography-0: '+people.map(p=>p.name+' ('+p.birthYear+')').join(', ')+'.',
        sources:['biography-0'],
        steps:people.map(p=>p.name+' was born in '+p.birthYear)
      })
    }
  }

  // 4. Compositional `keep` and `rank` on the live board — NO Pattern A/A2/B hardcoding!
  if(sessionCtx.boardNodes.length){
    for(const {order,chunks} of partsList){
      const allLow=order.map(p=>normKey(p.value))
      const hasOuterEditVerb=chunks.some(c=>c.kind==='verb'&&c.form==='imperative')
      const isBoardQuestion=!hasOuterEditVerb&&(
        chunks.some(c=>c.kind==='verb'&&c.form==='interrogative')||
        order.some(p=>p.ask)||
        (allLow.length>0&&WH_WORDS.has(allLow[0]))
      )
      const mentionsBoard=allLow.some(w=>BOARD_REF_WORDS.has(w))
      let handledKeep=false

      // 4A. Relative-clause / shell-nominal condition ("the ones that live in water", "whatever dwells in the sea", "the ones living in the sea")
      for(let ci=0;ci<chunks.length;ci++){
        const c=chunks[ci]
        if(c.kind!=='nominal')continue
        const ws=chunkWords(c,order)
        const low=ws.map(normKey)
        const head=low.at(-1)??''
        if(SHELL_HEADS.has(head)||low.some(w=>UNIVE_QUANT_MODS.has(w))){
          const adjVerb=chunks[ci+1]?.kind==='verb'&&(!chunks[ci+1].form||chunks[ci+1].form==='nonfinite')?chunks[ci+1]:null
          const relVerb=chunks.find(v=>v.kind==='verb'&&v.verb===c.id)
            ??chunks.find(v=>v.kind==='verb'&&v.id===c.verb&&Boolean(v.verb))
            ??adjVerb
          if(relVerb){
            // Include trailing bare colour/property modifiers attached directly to relVerb or outer verb so stripResultativeProperty sees them cleanly.
            const cond=parseConditionFromClause(chunks,relVerb,order,kb,hasOuterEditVerb)
            if(cond){
              const targetSpan=cond.cleanTargetWords??(cond.extraChunk?chunkWords(cond.extraChunk,order):[])
              const verbModTokens=[...chunks.filter(x=>(x.kind==='auxiliary'||x.kind==='negation')&&x.verb===relVerb.id),relVerb]
                .flatMap(x=>x.parts??[])
                .sort((a,b)=>a-b)
                .map(idx=>String(order[idx]?.value??''))
                .filter(Boolean)
              const spanParts=[...ws,...(relVerb.marker?[relVerb.marker]:[]),...verbModTokens]
              if(cond.extraChunk)spanParts.push(...(cond.extraChunk.marker?[cond.extraChunk.marker]:[]),...targetSpan)
              runBoardKeep(sessionCtx.boardNodes,{relation:cond.relation,value:cond.value,polarity:cond.polarity,spanLabel:spanParts.join(' ')},kb,addSet,addNothing,addConclusion,isBoardQuestion,hasOuterEditVerb)
              handledKeep=true
              continue
            }
          }
          // 4B. Modifier + kind noun phrase ("every sea animal", "water bird", "the land animals")
          if(low.length>=2){
            const headSing=typeof kb.singularOf==='function'?kb.singularOf(head):singularizeSimple(head)
            for(const tok of low.slice(0,-1)){
              if(DETERMINER_BEFORE_NOUN.has(tok)||UNIVE_QUANT_MODS.has(tok)||CLOSED_CLASS_WORDS.has(tok))continue
              if(isKnownHabitatValue(tok,kb)){
                const spanLabel=ws.join(' ')
                runBoardKeep(sessionCtx.boardNodes,{relation:'habitat',value:tok,polarity:'pos',spanLabel},kb,addSet,addNothing,addConclusion,isBoardQuestion,hasOuterEditVerb)
                handledKeep=true
                break
              }
              if(headSing==='animal'&&kb.general?.animals){
                // Check if modifier matches a known animal class (e.g. "every bird", "marine mammal").
                const hasClass=[...kb.general.animals.values()].some(a=>normKey(a.animalClass)===tok)
                if(hasClass){
                  runBoardKeep(sessionCtx.boardNodes,{relation:'is_a',value:tok,polarity:'pos',spanLabel:ws.join(' ')},kb,addSet,addNothing,addConclusion,isBoardQuestion,hasOuterEditVerb)
                  handledKeep=true
                  break
                }
              }
            }
          }
        }
        // 4C. Comparative ranking on live board ("colour the larger one" when Peru and Chile are on board)
        if(sessionCtx.boardNodes.length>=2&&low.some(w=>SHELL_HEADS.has(w))){
          const comp=findComparative(ws,kb)
          if(comp){
            const scored=[]
            let axis='',unit='',src='places-2'
            for(const n of sessionCtx.boardNodes){
              const country=kb.lookupCountry(normKey(n.label))
              if(country){
                const useArea=comp.scale==='size'&&(country.area??null)!==null
                const val=useArea?country.area:(country.population??null)
                if(val!==null){
                  axis=useArea?'area':'population'
                  unit=useArea?'km²':'people'
                  scored.push({node:n,measure:val})
                  continue
                }
              }
              const cityHits=kb.lookupCity(normKey(n.label))
              if(cityHits.length){
                const best=cityHits.slice().sort((a,b)=>(b.population??0)-(a.population??0))[0]
                if(best.population!==null){
                  axis='population';unit='people'
                  scored.push({node:n,measure:best.population})
                }
              }
            }
            if(scored.length>=2){
              scored.sort((a,b)=>comp.way==='down'?a.measure-b.measure:b.measure-a.measure)
              const tied=scored[0].measure===scored[1].measure
              const winners=tied?scored.filter(x=>x.measure===scored[0].measure):[scored[0]]
              const spanLabel=ws.join(' ')
              addSet({
                spanLabel,normSpan:normKey(spanLabel),
                op:'rank',kind:'board.node',
                items:winners.map(w=>w.node.label),
                boardIds:winners.map(w=>w.node.id),
                measures:scored.map(x=>x.measure),
                axis,scale:comp.scale,unit,way:comp.way,limit:winners.length,
                origin:'public',confidence:tied?'weak':'strong',source:src,
                summary:tied
                  ?'Tie between '+winners.map(w=>w.node.label).join(' and ')+' ('+scored[0].measure+' '+unit+' by '+axis+')'
                  :winners[0].node.label+' ('+winners[0].measure+' '+unit+', '+comp.label+' by '+axis+')'
              })
              addConclusion({
                verdict:tied?'tie':'value',
                subject:winners.map(w=>w.node.label).join(', '),
                rel:axis,
                answer:tied?'tie':winners[0].node.label,
                explanation:tied
                  ?'Tie between '+winners.map(w=>w.node.label).join(' and ')+' by '+axis+' ('+scored[0].measure+' '+unit+').'
                  :winners[0].node.label+' is '+comp.label+' by '+axis+' ('+scored.map(x=>x.node.label+': '+x.measure+' '+unit).join(' vs ')+'; from '+src+').',
                sources:[src],
                steps:scored.map(x=>x.node.label+': '+x.measure+' '+unit)
              })
            }
          }
        }
      }

      // 4D. Unattached "unable to <verb>" phrase ("Erase whatever is unable to fly")
      if(!handledKeep){
        const unable=scanUnableClause(order)
        if(unable){
          runBoardKeep(sessionCtx.boardNodes,unable,kb,addSet,addNothing,addConclusion,isBoardQuestion,hasOuterEditVerb)
          handledKeep=true
        }
      }

      // 4E. Negated kind check on the board ("Is anything on my board not an instrument?", "Which thing on the board is no tool?", "Which one is not a musical instrument?")
      if(!handledKeep&&(mentionsBoard||isBoardQuestion)){
        const negKind=scanNegKindClause(order,kb,hasOuterEditVerb)
        if(negKind){
          // Verify either explicit board reference OR at least one board node matches/contrasts the kind.
          const anyBoardHit=sessionCtx.boardNodes.some(n=>{
            const s=evaluateBoardPredicate(n,negKind.relation,negKind.value,kb).status
            return s==='yes'||s==='no'
          })
          if(mentionsBoard||anyBoardHit){
            runBoardKeep(sessionCtx.boardNodes,negKind,kb,addSet,addNothing,addConclusion,isBoardQuestion,hasOuterEditVerb)
            handledKeep=true
          }
        }
      }

      // 4F. Opus #9 §4b Gap 1: Kind given by plain noun referencing the live board
      // ("Group the mammals.", "Make the land animals yellow.", "Paint the fruit orange.", "Which of these are birds?")
      if(!handledKeep&&(hasOuterEditVerb||isBoardQuestion||mentionsBoard)){
        const isNegSent=allLow.some(w=>NEG_MODIFIERS.has(w))
        if(!isNegSent){
          for(const c of chunks){
            if(c.kind!=='nominal')continue
            const ws=chunkWords(c,order)
            const {tokens:cleanWs}=stripResultativeProperty(ws,kb,hasOuterEditVerb)
            if(!cleanWs.length)continue
            const low=cleanWs.map(normKey)
            const firstLow=low[0]
            const hasDefDet=DETERMINER_BEFORE_NOUN.has(firstLow)||UNIVE_QUANT_MODS.has(firstLow)
            const headRaw=low.at(-1)??''
            const headSing=typeof kb.singularOf==='function'?kb.singularOf(headRaw):singularizeSimple(headRaw)
            if(!headSing||isSkippedKey(headSing)||SHELL_HEADS.has(headRaw))continue
            // Skip plain bare singular proper names / labels that match a node already on the board.
            if(!hasDefDet&&!isPluralToken(headRaw,kb)&&!isBoardQuestion)continue
            if(sessionCtx.boardNodes.some(n=>normKey(n.label)===normKey(stripLeading(cleanWs.join(' ')))))continue
            // Subcase 4F-1: pre-nominal habitat modifier + kind noun ("the land animals", "the sea animals").
            let matchedMod=false
            if(low.length>=2){
              const modWords=low.slice(0,-1).filter(t=>!DETERMINER_BEFORE_NOUN.has(t)&&!UNIVE_QUANT_MODS.has(t)&&!CLOSED_CLASS_WORDS.has(t))
              for(const mod of modWords){
                if(isKnownHabitatValue(mod,kb)){
                  const hits=sessionCtx.boardNodes.some(n=>evaluateBoardPredicate(n,'habitat',mod,kb).status==='yes')
                  if(hits){
                    runBoardKeep(sessionCtx.boardNodes,{relation:'habitat',value:mod,polarity:'pos',spanLabel:cleanWs.join(' ')},kb,addSet,addNothing,addConclusion,isBoardQuestion)
                    handledKeep=true
                    matchedMod=true
                    break
                  }
                }
              }
            }
            if(matchedMod)break
            // Subcase 4F-2: plain taxonomic / collective kind noun ("the mammals", "the fruit", "birds").
            const anyYes=sessionCtx.boardNodes.some(n=>evaluateBoardPredicate(n,'is_a',headSing,kb).status==='yes')
            if(anyYes){
              runBoardKeep(sessionCtx.boardNodes,{relation:'is_a',value:headSing,polarity:'pos',spanLabel:cleanWs.join(' ')},kb,addSet,addNothing,addConclusion,isBoardQuestion)
              handledKeep=true
              break
            }
          }
        }
      }
    }
  }

  return {referents,facts,sets,conclusions,nothings,doubts,graph}
}
