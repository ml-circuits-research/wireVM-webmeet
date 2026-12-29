// Stage 1: retrieveFromSession — reads sessionState and history (journal, reason premises,
// prior readings, and live scene.objects).
// Preserves quantifiers/negations (Astra #2), separates occupation/workplace/residence (Astra #3),
// ignores negated historical quantities (Astra #4), and unifies speaker with 'Me' (Opus §4.4).
// Browser-bundleable: zero node: imports, zero regex literals, zero open-class noun/verb lists.
import {normKey,stripLeading,stripSubjectKey,parseNumberStr,isCapitalized,humanizeDuration} from './schema.mjs'
import {groupsOf} from '../chunks.mjs'
import {deletedObjectsFromHistory} from '../state.mjs'
import {
  NUMBER_WORDS,
  LEADING_ART,
  FIRST_PERSON_POSSESSIVES,
  FIRST_PERSON_PRONOUNS,
  SECOND_PERSON,
  FEMALE_PRONOUNS,
  MALE_PRONOUNS,
  PLURAL_PRONOUNS,
  LOC_PRONOUNS,
  OBJ_PRONOUNS,
  COPULA_VERBS,
  HAVE_VERBS,
  CORRECTION_CUES
} from '../knowledge-base/grammar.mjs'

const POSSESSIVES=FIRST_PERSON_POSSESSIVES
const FIRST_PERSON=FIRST_PERSON_PRONOUNS
const NON_UNIVERSAL_QUANTIFIERS=new Set(['some','most','many','few','several','partly','sometimes','occasionally'])
const UNIVERSAL_QUANTIFIERS=new Set(['all','every','each'])
const NEG_QUANTIFIERS=new Set(['no','none'])
const SINGLE_VALUED_RELS=new Set(['city','works_in','workplace_loc','lives_in','residence','at_loc','name','age','duration','occupation','born_in','grew_up_in','event_time','event_place'])
const SKIP_GENERIC=new Set(['city','place','country','town','person','thing','node','nodes','one','ones','anything','everything','something','nothing','board','drawing'])
const JOURNAL_REL_MAP=Object.freeze({
  city:'residence',
  work:'occupation',
  hobby:'capable_of',
  likes:'likes',
  feeling:'feeling',
  goal:'goal',
  age:'age',
  name:'name'
})

function verbPersonRelation(vWords,kb){
  if(!kb||typeof kb.relationKeyFor!=='function')return ''
  for(const w of vWords){
    const pr=kb.relationKeyFor(w,'person')
    if(pr==='birthplace'||pr==='birth_year')return 'born_in'
    if(pr==='occupation')return 'work'
  }
  for(const w of vWords){
    const info=typeof kb.wordInfo==='function'?kb.wordInfo(w):null
    if(info?.supersenses?.includes('verb.motion'))continue
    const gr=kb.relationKeyFor(w)
    if(gr==='habitat')return 'residence'
    if(gr==='grow')return 'grow'
  }
  return ''
}

function stripLeadingWords(raw){
  const parts=String(raw??'').trim().split(' ').filter(Boolean)
  let i=0
  while(i<parts.length-1&&LEADING_ART.has(parts[i].toLowerCase()))i++
  return parts.slice(i).join(' ')
}

function isPluralWord(raw,kb){
  if(kb&&typeof kb.isPluralForm==='function')return kb.isPluralForm(raw)
  const w=normKey(raw)
  if(!w||w.length<=3||w.includes(' '))return false
  if(w.endsWith('ss')||w.endsWith('us')||w.endsWith('is'))return false
  return w.endsWith('s')
}

function isRoleWord(raw,kb){
  if(!kb||typeof kb.wordInfo!=='function')return false
  const k=normKey(raw)
  if(!k)return false
  return Boolean(kb.wordInfo(k).isPersonRole)
}

function genderOfRoleOrName(role,name,kb){
  if(!kb||typeof kb.wordInfo!=='function')return ''
  if(role){
    const rg=kb.wordInfo(role).roleGender
    if(rg)return rg
  }
  if(name){
    const first=String(name).trim().split(' ')[0]
    if(first){
      const gg=kb.wordInfo(first).givenNameGender
      if(gg)return gg
    }
  }
  return ''
}

function isPlaceKindWord(raw,kb){
  if(!kb||typeof kb.wordInfo!=='function')return false
  return Boolean(kb.wordInfo(raw).isPlaceKind)
}

function numOfWord(raw){
  const k=normKey(raw)
  if(Object.hasOwn(NUMBER_WORDS,k))return NUMBER_WORDS[k]
  return parseNumberStr(k)
}

function detectQuantifier(words){
  for(const raw of words){
    const w=normKey(raw)
    if(NON_UNIVERSAL_QUANTIFIERS.has(w))return w
    if(NEG_QUANTIFIERS.has(w))return 'no'
    if(UNIVERSAL_QUANTIFIERS.has(w))return 'all'
  }
  return 'all'
}

function isCurrencyWord(unitRaw,kb){
  if(!unitRaw||!kb||typeof kb.lookupCurrency!=='function')return false
  return kb.lookupCurrency(unitRaw,'in').length>0
}

function parseNumberUnit(tokens,kb,{allowUnknownUnit=false}={}){
  if(!tokens?.length)return null
  for(let i=0;i<tokens.length;i++){
    const q=numOfWord(tokens[i])
    if(q===null||!Number.isFinite(q))continue
    const unitRaw=i+1<tokens.length?normKey(tokens[i+1]):''
    if(unitRaw&&kb&&typeof kb.durationOf==='function'&&kb.durationOf(q,unitRaw))return null
    if(unitRaw&&kb&&typeof kb.measureOf==='function'){
      const m=kb.measureOf(q,unitRaw)
      if(m)return {value:q,canonicalValue:m.canonicalValue,unit:unitRaw,quantity:m.quantity,scale:m.scale,label:q+' '+unitRaw}
    }
    if(unitRaw&&isCurrencyWord(unitRaw,kb)){
      return {value:q,canonicalValue:q,unit:unitRaw,quantity:'currency',scale:'price',label:q+' '+unitRaw}
    }
    if(unitRaw&&kb&&typeof kb.wordInfo==='function'){
      const info=kb.wordInfo(unitRaw)
      if(info.isCommonNoun&&(info.supersenses.includes('noun.quantity')||kb.isA?.(kb.singularOf?.(unitRaw)||unitRaw,'work unit')||kb.isA?.(kb.singularOf?.(unitRaw)||unitRaw,'unit'))){
        return {value:q,canonicalValue:q,unit:unitRaw,quantity:'quantity',scale:'amount',label:q+' '+unitRaw}
      }
    }
    if(allowUnknownUnit){
      return {value:q,canonicalValue:q,unit:unitRaw||'',quantity:'',scale:'',label:q+(unitRaw?' '+unitRaw:'')}
    }
  }
  return null
}

function parseDurationFromTokens(tokens,kb){
  if(!tokens.length)return null
  for(let i=0;i<tokens.length;i++){
    const u=normKey(tokens[i])
    if(!u)continue
    const prevQ=i>0?numOfWord(tokens[i-1]):null
    if(kb&&typeof kb.durationOf==='function'){
      const d=kb.durationOf(prevQ,u)
      if(d)return {count:d.count,unit:d.unit,days:d.days,label:humanizeDuration(d.days,'day')}
    }
  }
  return null
}

function chunkWords(chunk,order){
  return (chunk.parts??[]).map(i=>String(order[i]?.value??'')).filter(Boolean)
}

function splitSentences(reading){
  const out=[]
  for(const rows of (Array.isArray(reading)?reading:[])){
    const order=rows?.sourceOrder??[]
    if(!order.length)continue
    const chunks=Array.isArray(rows?.chunks)&&rows.chunks.length?rows.chunks:groupsOf(rows)
    const sentIds=[...new Set(order.map(p=>p?.sent??0))].sort((a,b)=>a-b)
    for(const sid of sentIds){
      const idxs=new Set()
      order.forEach((p,i)=>{if((p?.sent??0)===sid)idxs.add(i)})
      const sChunks=chunks.filter(c=>(c.parts??[]).some(i=>idxs.has(i)))
      const sOrder=order.map((p,i)=>idxs.has(i)?p:null)
      out.push({order:sOrder,fullOrder:order,chunks:sChunks,rawChunks:chunks,sentId:sid})
    }
  }
  return out
}

function collectPriorReadings(state){
  const out=[]
  const seen=new Set()
  const add=r=>{
    if(!Array.isArray(r)||!r.length||seen.has(r))return
    seen.add(r)
    out.push(r)
  }
  // Prefer history exchange records when available, falling back to talk.historyReadings.
  if(Array.isArray(state?.history)){
    for(const ex of state.history){
      if(ex?.reading)add(ex.reading)
    }
  }
  if(Array.isArray(state?.talk?.historyReadings)){
    for(const r of state.talk.historyReadings)add(r)
  }
  return out
}

// Strip trailing copula particles like "too" / "also" from predicate values ("a painter too" -> "painter").
function cleanPredicateValue(words){
  const copy=[...words]
  while(copy.length>1){
    const last=normKey(copy.at(-1))
    if(last==='too'||last==='also'||last==='as well')copy.pop()
    else break
  }
  return stripLeading(copy.join(' '))
}

// Reconstruct nominal phrase including an attached genitive possessor ("Rita" + "'s" + "place" -> "Rita's place").
function fullChunkPhrase(chunk,chunks,fullOrder){
  if(!chunk?.parts?.length)return ''
  const poss=chunks.find(x=>
    x.kind==='nominal'&&x.verb===chunk.id&&
    (x.marker==="'s"||x.marker==='\u2019s'||x.marker==="'")&&
    (x.parts?.[0]??Infinity)<chunk.parts[0]
  )
  if(poss?.parts?.length){
    const startIdx=poss.parts[0]
    const endIdx=chunk.parts.at(-1)
    let out=''
    for(let i=startIdx;i<=endIdx;i++){
      const val=String(fullOrder[i]?.value??'').trim()
      if(!val)continue
      if(!out)out=val
      else if(val[0]==="'"||val[0]==='\u2019')out+=val
      else out+=' '+val
    }
    return out
  }
  return chunkWords(chunk,fullOrder).join(' ').trim()
}

function looksClockTokens(words){
  for(let i=0;i<words.length;i++){
    const w=normKey(words[i])
    if(!w)continue
    const colon=w.indexOf(':')
    if(colon>0&&colon<w.length-1){
      const h=parseNumberStr(w.slice(0,colon))
      const m=parseNumberStr(w.slice(colon+1))
      if(h!==null&&m!==null&&h>=0&&h<=23&&m>=0&&m<60)return true
    }
    if((w==='am'||w==='pm')&&i>0){
      const prev=numOfWord(words[i-1])
      if(prev!==null&&prev>=1&&prev<=12)return true
    }
  }
  return false
}

function isTemporalPhrase(headWords,kb){
  if(!headWords?.length)return false
  if(looksClockTokens(headWords))return true
  for(const raw of headWords){
    const w=normKey(raw)
    if(!w||Object.hasOwn(NUMBER_WORDS,w)||parseNumberStr(w)!==null)continue
    if(kb?.wordInfo?.(w)?.supersenses?.includes('noun.time'))return true
  }
  return false
}

function isSpatialEventPhrase(headWords,fullPhrase,mk,kb){
  if((mk!=='in'&&mk!=='at')||!headWords?.length)return false
  if(isTemporalPhrase(headWords,kb))return false
  const cleanFull=normKey(stripLeading(fullPhrase))
  if(cleanFull&&(kb?.lookupCountry?.(cleanFull)||(kb?.lookupCity?.(cleanFull)?.length??0)>0))return true
  if(isCapitalized(headWords[0]))return true
  const head=normKey(headWords.at(-1))
  const info=kb?.wordInfo?.(head)
  if(!info)return false
  return Boolean(info.isPlaceKind||info.supersenses?.includes('noun.location')||info.supersenses?.includes('noun.artifact'))
}

function isEventOrScheduledSubject(subjWordsRaw,hasTemporalInClause,scheduledSubjects,kb){
  const rawJoin=subjWordsRaw.join(' ')
  const sKey=stripSubjectKey(rawJoin)
  if(!sKey||SKIP_GENERIC.has(sKey))return false
  if(hasTemporalInClause||scheduledSubjects.has(sKey))return true
  const head=normKey(subjWordsRaw.at(-1)??'')
  const info=kb?.wordInfo?.(head)
  const ss=info?.supersenses??[]
  if(ss.includes('noun.artifact')&&!ss.includes('noun.event')&&!ss.includes('noun.act'))return false
  return Boolean(ss.includes('noun.event')||ss.includes('noun.act')||ss.includes('verb.social')||(ss.includes('noun.group')&&!info?.isAnimalKind))
}

// Detect whether a preposition marker indicates role/occupation ("as") vs location ("in"/"at").
function markerOf(chunk,fullOrder){
  if(chunk?.marker)return normKey(chunk.marker)
  const firstIdx=chunk?.parts?.[0]
  if(firstIdx>0&&fullOrder[firstIdx-1]?.value){
    return normKey(fullOrder[firstIdx-1].value)
  }
  return ''
}

export function retrieveFromSession(state,reading,kb=null){
  const referents=[]
  const facts=[]
  const doubts=[]
  const entities=new Map()
  const edges=[]
  const durations=[]
  const quantities=[]
  const renames=[]
  const deletions=[]
  let rSeq=0,fSeq=0

  // Opus §4.4: unify party.user with story.speaker label ("Me"), never adding a separate "user" node.
  const speakerLabel='Me'
  const speakerId='party.user'

  const ensureEntity=(id,label,kind='person',role='')=>{
    const key=id||normKey(label)
    if(!key)return null
    const existing=entities.get(key)
    if(existing){
      if(label&&(!existing.label||existing.label===key))existing.label=label
      if(role&&!existing.role)existing.role=role
      if(kind&&existing.kind==='entity')existing.kind=kind
      return existing
    }
    const ent={id:key,label:label||key,kind,role:role||''}
    entities.set(key,ent)
    return ent
  }

  const addRef=item=>{
    const id='lr'+(++rSeq)
    referents.push({id,support:[],...item})
    return referents.at(-1)
  }

  const addFact=item=>{
    const normSubj=normKey(item.subject)
    const normRel=normKey(item.relation)
    const isEventRel=normRel==='event_time'||normRel==='event_place'
    const subjMatchKey=isEventRel?stripSubjectKey(item.subject):normSubj
    const isSingle=SINGLE_VALUED_RELS.has(normRel)
    if(isSingle&&(item.polarity??'pos')==='pos'&&(item.quantifier??'all')==='all'){
      for(let i=facts.length-1;i>=0;i--){
        const prev=facts[i]
        const prevKey=isEventRel?stripSubjectKey(prev.subject):normKey(prev.subject)
        if(prev.origin===item.origin&&prevKey===subjMatchKey&&normKey(prev.relation)===normRel){
          facts.splice(i,1)
        }
      }
      for(let i=edges.length-1;i>=0;i--){
        const prev=edges[i]
        const prevFrom=isEventRel?stripSubjectKey(prev.from):normKey(prev.from)
        if(prev.origin===item.origin&&prevFrom===subjMatchKey&&normKey(prev.label)===normRel){
          edges.splice(i,1)
        }
      }
    }
    const id='lf'+(++fSeq)
    const rec={
      id,
      numValue:null,
      unit:'',
      polarity:'pos',
      quantifier:'all',
      turn:state?.index??0,
      origin:'told',
      confidence:'strong',
      source:'local',
      ...item
    }
    facts.push(rec)
    return rec
  }

  const addEdge=(from,to,label,origin,source)=>{
    if(!from||!to||!label)return
    if(edges.some(e=>normKey(e.from)===normKey(from)&&normKey(e.to)===normKey(to)&&normKey(e.label)===normKey(label)&&e.origin===origin))return
    edges.push({from,to,label,origin,source})
  }

  // Pull previous rename and deletion records from history (cognitive architecture §3).
  if(Array.isArray(state?.history)){
    for(const ex of state.history){
      if(Array.isArray(ex?.renames)){
        for(const r of ex.renames){
          if(!r?.from||!r?.to)continue
          renames.push({...r,turn:ex?.turn??null,seq:ex?.seq??null,exchangeId:ex?.id??''})
          addFact({
            subject:String(r.to),
            subjectId:r.id||('renamed:'+normKey(r.to)),
            relation:'previous_label',
            value:String(r.from),
            polarity:'pos',
            quantifier:'all',
            turn:ex?.turn??(state?.index??0),
            origin:'history',
            confidence:'strong',
            source:'history.rename'
          })
        }
      }
    }
    for(const d of deletedObjectsFromHistory(state.history)){
      deletions.push(d)
      addFact({
        subject:String(d.label),
        subjectId:d.id||('deleted:'+normKey(d.label)),
        relation:'deleted',
        value:String(d.label),
        polarity:'pos',
        quantifier:'all',
        turn:d.turn??(state?.index??0),
        origin:'history',
        confidence:'strong',
        source:'history.delete'
      })
    }
  }

  // 1A. world.entities & world.journal (latest entry per subject+field wins).
  const world=state?.world
  const entRows=Array.isArray(world?.entities)?world.entities:[]
  const entMeta=new Map()
  for(const row of entRows){
    if(!Array.isArray(row)||!row[0])continue
    entMeta.set(row[0],{parent:row[1]||'user',role:String(row[2]??''),name:'',category:''})
  }
  const journal=Array.isArray(world?.journal)?world.journal:[]
  const latestJournal=new Map()
  for(const entry of journal){
    if(!entry||!entry.subject||!entry.field)continue
    latestJournal.set(entry.subject+'|'+entry.field,entry)
    if(entry.field==='name'&&entry.positive&&entry.value){
      const m=entMeta.get(entry.subject)??{parent:'user',role:'',name:'',category:entry.category||''}
      m.name=String(entry.value)
      m.category=entry.category||m.category
      entMeta.set(entry.subject,m)
    }
  }

  let lastPerson=null,lastFemale=null,lastMale=null,lastPlural=null,lastPlace=null,lastObject=null
  let hasSpeakerFact=false

  for(const entry of latestJournal.values()){
    const subjKey=entry.subject
    const meta=entMeta.get(subjKey)
    const isUser=subjKey==='user'||subjKey==='party.user'
    const label=isUser?speakerLabel:(meta?.name||meta?.role||subjKey)
    const kind=isUser?'person':(entry.category||meta?.category||'person')
    if(isUser)hasSpeakerFact=true
    ensureEntity(isUser?speakerId:subjKey,label,kind,meta?.role||'')
    if(meta?.role&&!isUser){
      const parentIsUser=meta.parent==='user'||meta.parent==='party.user'
      const parentLabel=parentIsUser?speakerLabel:(entMeta.get(meta.parent)?.name||meta.parent)
      if(parentIsUser){hasSpeakerFact=true;ensureEntity(speakerId,speakerLabel,'person','speaker')}
      addEdge(parentLabel,label,meta.role,'told','world.journal')
      const g=genderOfRoleOrName(meta.role,meta.name||label,kb)
      if(g==='female')lastFemale=label
      else if(g==='male')lastMale=label
      lastPerson=label
    }
    const rel=JOURNAL_REL_MAP[entry.field]??entry.field
    const val=String(entry.value??'').trim()
    if(!val)continue
    const origin=isUser?'profile':'told'
    addRef({
      spanLabel:label,
      normSpan:normKey(label),
      entityId:isUser?speakerId:subjKey,
      kind:origin,
      label,
      recordType:isUser?'profile.user':'told.entity',
      confidence:'strong',
      source:'world.journal',
      support:meta?.role?[meta.role]:[]
    })
    addFact({
      subject:label,
      subjectId:isUser?speakerId:subjKey,
      relation:rel,
      value:val,
      polarity:entry.positive?'pos':'neg',
      quantifier:'all',
      turn:entry.turn??0,
      origin,
      confidence:'strong',
      source:'world.journal'
    })
    if(rel!=='name'){
      addEdge(label,val,rel,origin,'world.journal')
    }
    if(entry.field==='city'){
      ensureEntity('place:'+normKey(val),val,'place','')
      lastPlace=val
    }
  }

  // 1B. world.reason.premises — preserve quantifiers & negations (Astra #2).
  const premises=Array.isArray(world?.reason?.premises)?world.reason.premises:[]
  for(const p of premises){
    if(!p?.subject||!p?.object)continue
    const subj=String(p.rawSubject??p.subject)
    const obj=String(p.rawObject??p.object)
    const pol=p.polarity<0?'neg':'pos'
    const qLabel=p.weightLabel||((p.weight!==undefined&&p.weight<1)?'some':'all')
    addFact({
      subject:subj,
      subjectId:'reason:'+normKey(subj),
      relation:p.rel||'has_prop',
      value:obj,
      polarity:pol,
      quantifier:qLabel,
      turn:p.turn??0,
      origin:'told',
      confidence:qLabel==='all'?'strong':'weak',
      source:'world.reason'
    })
    if(pol==='pos'&&qLabel==='all'){
      ensureEntity('reason:'+normKey(subj),subj,'entity','')
      ensureEntity('reason:'+normKey(obj),obj,'entity','')
      addEdge(subj,obj,p.rel||'has_prop','told','world.reason')
    }
  }

  // 1C. Live scene.objects (nodes, properties, edges).
  const sceneObjs=Array.isArray(state?.scene?.objects)?state.scene.objects:[]
  const boardNodes=sceneObjs.filter(o=>o?.kind==='node')
  const boardById=new Map(boardNodes.map(n=>[n.id,n]))
  for(const n of boardNodes){
    const label=String(n.label??n.id)
    ensureEntity(n.id,label,'board','')
    addRef({
      spanLabel:label,
      normSpan:normKey(label),
      entityId:n.id,
      kind:'board',
      label,
      recordType:'board.node',
      confidence:'strong',
      source:'scene'
    })
    for(const prop of ['shape','colour','background','size','style']){
      const val=n[prop]
      if(val!==undefined&&val!==null&&String(val).trim()!==''){
        addFact({
          subject:label,
          subjectId:n.id,
          relation:prop,
          value:String(val),
          polarity:'pos',
          quantifier:'all',
          origin:'board',
          confidence:'strong',
          source:'scene.'+n.id
        })
      }
    }
  }
  for(const e of sceneObjs){
    if(e?.kind!=='edge')continue
    const fromNode=boardById.get(e.start)
    const toNode=boardById.get(e.end)
    if(fromNode&&toNode){
      addEdge(fromNode.label,toNode.label,e.label||'arrow','board','scene.'+e.id)
      addFact({
        subject:fromNode.label,
        subjectId:fromNode.id,
        relation:e.label||'arrow',
        value:toNode.label,
        polarity:'pos',
        quantifier:'all',
        origin:'board',
        confidence:'strong',
        source:'scene.'+e.id
      })
    }
  }
  if(state?.focus&&boardById.has(state.focus))lastObject=boardById.get(state.focus).label
  else if(boardNodes.length===1)lastObject=boardNodes[0].label

  // 1D. Conversational facts & coreference from reading clauses (prior turns + current reading).
  const priorReadings=collectPriorReadings(state)
  const completeExtra=Array.isArray(reading?.completeReading)&&reading.completeReading.length>1
    ?splitSentences(reading.completeReading).filter(s=>!splitSentences(reading).some(cur=>cur.fullOrder===s.fullOrder))
    :[]
  const allSentGroups=[...priorReadings.flatMap(r=>splitSentences(r)),...completeExtra,...splitSentences(reading)]
  const mentionedPlaces=[]
  const mentionedPeople=[]
  const scheduledSubjects=new Set()

  const resolvePronoun=raw=>{
    const k=normKey(raw)
    if(FIRST_PERSON.has(k)||POSSESSIVES.has(k))return {label:speakerLabel,id:speakerId,kind:'profile',confidence:'strong'}
    if(SECOND_PERSON.has(k))return null
    if(FEMALE_PRONOUNS.has(k)){
      const target=lastFemale??lastPerson
      return target?{label:target,id:'told:'+normKey(target),kind:'told',confidence:lastFemale?'strong':'weak'}:null
    }
    if(MALE_PRONOUNS.has(k)){
      const target=lastMale??lastPerson
      return target?{label:target,id:'told:'+normKey(target),kind:'told',confidence:lastMale?'strong':'weak'}:null
    }
    if(PLURAL_PRONOUNS.has(k)){
      if(lastPlural)return {label:lastPlural,id:Array.isArray(lastPlural)?'set:plural':'told:'+normKey(lastPlural),kind:'told',confidence:'strong',plural:true}
      if(Array.isArray(state?.mentions)&&state.mentions.length>1){
        const names=state.mentions.map(id=>boardById.get(id)?.label).filter(Boolean)
        if(names.length>1)return {label:names.join(', '),id:'board:mentions',kind:'board',confidence:'strong',plural:true}
      }
      if(boardNodes.length>1){
        return {label:boardNodes.map(n=>n.label).join(', '),id:'board:nodes',kind:'board',confidence:'weak',plural:true}
      }
      return null
    }
    if(LOC_PRONOUNS.has(k)){
      return lastPlace?{label:lastPlace,id:'place:'+normKey(lastPlace),kind:'told',confidence:'strong'}:null
    }
    if(OBJ_PRONOUNS.has(k)){
      const target=lastObject??lastPlace
      if(!target||String(target).includes(','))return null
      const hitBoard=boardNodes.find(n=>n.label===target)
      return {label:target,id:hitBoard?hitBoard.id:'told:'+normKey(target),kind:hitBoard?'board':'told',confidence:'strong',plural:false}
    }
    return null
  }

  for(const sent of allSentGroups){
    const {chunks,fullOrder}=sent
    const hasCorrection=chunks.some(c=>chunkWords(c,fullOrder).some(w=>CORRECTION_CUES.has(normKey(w))))
    const sentIsQuestion=chunks.some(c=>c.kind==='verb'&&c.form==='interrogative')||fullOrder.some(p=>p?.ask&&(p.sent??0)===sent.sentId)

    const appositiveNameFor=roleChunk=>{
      const app=chunks.find(x=>x.kind==='nominal'&&!x.marker&&x.verb===roleChunk.id)
      if(!app)return []
      const aws=chunkWords(app,fullOrder)
      return aws.length&&isCapitalized(aws[0])?aws:[]
    }

    // Possessive role + proper name introductions (uses kb.wordInfo().isPersonRole — zero role word list!).
    // Handles "My sister Irina", "My mentor Elena", and "Our gardener Wim".
    for(const c of chunks){
      if(c.kind!=='nominal')continue
      const ws=chunkWords(c,fullOrder)
      const low=ws.map(normKey)
      if(low.length>=2&&POSSESSIVES.has(low[0])){
        const roleIdx=low.findIndex((w,idx)=>idx>0&&isRoleWord(w,kb))
        if(roleIdx>0){
          const role=low[roleIdx]
          const inlineNameParts=ws.slice(roleIdx+1)
          const nameParts=inlineNameParts.length?inlineNameParts:appositiveNameFor(c)
          const personLabel=nameParts.length?nameParts.join(' '):role
          const pid='told:'+normKey(personLabel)
          hasSpeakerFact=true
          ensureEntity(speakerId,speakerLabel,'person','speaker')
          ensureEntity(pid,personLabel,'person',role)
          addEdge(speakerLabel,personLabel,role,'told','session.clause')
          addRef({
            spanLabel:inlineNameParts.length?ws.join(' '):[...ws,...nameParts].join(' '),
            normSpan:normKey(inlineNameParts.length?ws.join(' '):[...ws,...nameParts].join(' ')),
            entityId:pid,
            kind:'told',
            label:personLabel,
            recordType:'told.person',
            confidence:'strong',
            source:'session.clause',
            support:[role]
          })
          if(nameParts.length){
            addFact({
              subject:personLabel,
              subjectId:pid,
              relation:'role',
              value:role,
              polarity:'pos',
              quantifier:'all',
              origin:'told',
              confidence:'strong',
              source:'session.clause'
            })
          }
          const g=genderOfRoleOrName(role,nameParts.join(' '),kb)
          if(g==='female')lastFemale=personLabel
          else if(g==='male')lastMale=personLabel
          lastPerson=personLabel
          if(!mentionedPeople.includes(personLabel))mentionedPeople.push(personLabel)
        }
      }
      const normSpan=normKey(ws.join(' '))
      if(!sentIsQuestion&&(normSpan==='the city'||normSpan==='that city')&&lastPlace){
        addRef({
          spanLabel:ws.join(' '),
          normSpan,
          entityId:'place:'+normKey(lastPlace),
          kind:'told',
          label:lastPlace,
          recordType:'told.place',
          confidence:'strong',
          source:'session.coref',
          support:['last-mentioned-place']
        })
      }
    }

    // Track explicit "the city I mentioned"
    for(let i=0;i<chunks.length;i++){
      const c=chunks[i]
      if(c.kind!=='nominal')continue
      const ws=chunkWords(c,fullOrder)
      const low=ws.map(normKey)
      if(low.length>=2&&(low[0]==='the'||low[0]==='that')&&isPlaceKindWord(low.at(-1),kb)&&lastPlace){
        const next=chunks[i+1]
        const nextWords=next?chunkWords(next,fullOrder).map(normKey):[]
        const nextNext=chunks[i+2]
        const nextNextWords=nextNext?chunkWords(nextNext,fullOrder).map(normKey):[]
        const isMentioned=nextWords.includes('i')&&nextNextWords.some(w=>w==='mentioned'||w==='named'||w==='said')
        if(isMentioned){
          const span=ws.join(' ')+' '+nextWords.join(' ')+' '+nextNextWords.join(' ')
          addRef({
            spanLabel:span,
            normSpan:normKey(span),
            entityId:'place:'+normKey(lastPlace),
            kind:'told',
            label:lastPlace,
            recordType:'told.place',
            confidence:'strong',
            source:'session.coref',
            support:['mentioned-place']
          })
        }
      }
    }

    // Count verb lemmas in this sentence so paired clauses sharing a verb allow OOV/inherited units.
    const sentVerbCounts=new Map()
    for(const vc of chunks){
      if(vc.kind!=='verb'||vc.form==='interrogative'||vc.form==='imperative')continue
      const vl=chunkWords(vc,fullOrder).map(normKey).join(' ')
      if(vl)sentVerbCounts.set(vl,(sentVerbCounts.get(vl)??0)+1)
    }

    // Track shared unit and coordinated-VP subject across paired clauses in the same sentence.
    let sentLastUnit=''
    let sentLastSubjLabel=null
    let sentLastSubjId=null
    let prevDeclVerbIdx=-1

    for(let vIdx=0;vIdx<chunks.length;vIdx++){
      const v=chunks[vIdx]
      if(v.kind!=='verb'||v.form==='interrogative'||v.form==='imperative')continue
      if(sentIsQuestion&&!v.form)continue
      const vWords=chunkWords(v,fullOrder).map(normKey)
      const vLow=vWords.join(' ')
      const negChunk=chunks.find(x=>x.kind==='negation'&&x.verb===v.id)
      const isNeg=Boolean(v.negated||v.meta?.negated||negChunk)
      const pol=isNeg?'neg':'pos'
      const subjChunk=chunks.find(c=>c.kind==='nominal'&&c.verb===v.id&&c.role==='subject')
      const compChunks=chunks.filter(c=>(c.kind==='nominal'&&c.verb===v.id&&c.role==='complement')||(c.kind==='modifier'&&c.verb===v.id))
      const directPPs=chunks.filter(c=>c.kind==='nominal'&&c.marker&&(c.verb===v.id||compChunks.some(cc=>cc.id===c.verb)))
      // Also capture 1-hop chained PPs (e.g. "works [as an audiologist] [in Brno]" where "in Brno" attaches to "audiologist").
      const ppChunks=[...directPPs]
      for(const c of chunks){
        if(c.kind==='nominal'&&c.marker&&!ppChunks.includes(c)&&directPPs.some(p=>p.id===c.verb)){
          ppChunks.push(c)
        }
      }

      // Astra #2: detect quantifier on the subject chunk (e.g. "Some otters are shy").
      const subjWordsRaw=subjChunk?chunkWords(subjChunk,fullOrder):[]
      const subjQuant=detectQuantifier(subjWordsRaw)
      const effectivePol=subjQuant==='no'?'neg':pol

      let subjLabel=null,subjId=null
      if(subjChunk){
        const sws=subjWordsRaw
        const sNorm=normKey(sws.join(' '))
        const pron=resolvePronoun(sNorm)
        if(pron){
          subjLabel=pron.label
          subjId=pron.id
          if(subjId===speakerId)hasSpeakerFact=true
          if(!FIRST_PERSON.has(sNorm)){
            addRef({
              spanLabel:sws.join(' '),
              normSpan:sNorm,
              entityId:pron.id,
              kind:pron.kind,
              label:pron.label,
              recordType:'coref',
              confidence:pron.confidence,
              source:'session.coref',
              support:[pron.label]
            })
          }
        }else if(sws.length>=2&&POSSESSIVES.has(normKey(sws[0]))){
          const roleIdx=sws.findIndex((w,idx)=>idx>0&&isRoleWord(normKey(w),kb))
          const appName=roleIdx>=0&&sws.length<=roleIdx+1?appositiveNameFor(subjChunk):[]
          subjLabel=roleIdx>=0&&sws.length>roleIdx+1?sws.slice(roleIdx+1).join(' '):(appName.length?appName.join(' '):sws.slice(1).join(' '))
          subjId='told:'+normKey(subjLabel)
        }else{
          // Strip leading quantifier for subject label when non-universal ("Some otters" -> "otters").
          const strippedSws=(subjQuant!=='all'&&sws.length>1&&NON_UNIVERSAL_QUANTIFIERS.has(normKey(sws[0])))?sws.slice(1):sws
          subjLabel=strippedSws.join(' ')
          subjId='told:'+normKey(subjLabel)
          if(isCapitalized(strippedSws[0])&&!SKIP_GENERIC.has(sNorm)){
            ensureEntity(subjId,subjLabel,'person','')
            lastPerson=subjLabel
            const g=genderOfRoleOrName('',strippedSws[0],kb)
            if(g==='female')lastFemale=subjLabel
            else if(g==='male')lastMale=subjLabel
          }else if(!SKIP_GENERIC.has(sNorm)&&!PLURAL_PRONOUNS.has(sNorm)&&!OBJ_PRONOUNS.has(sNorm)&&!FIRST_PERSON.has(sNorm)&&!SECOND_PERSON.has(sNorm)){
            if(sws.length===1&&isPluralWord(sws[0],kb))lastPlural=stripLeading(subjLabel)
            else if(sws.length>=2&&isPluralWord(sws.at(-1),kb)&&!sws.some(w=>normKey(w)==='and'))lastPlural=stripLeading(subjLabel)
            else if(sws.length>=3&&sws.some(w=>normKey(w)==='and'))lastPlural=stripLeading(subjLabel)
            else if(!lastObject)lastObject=stripLeading(subjLabel)
          }
        }
        if(subjLabel){
          sentLastSubjLabel=subjLabel
          sentLastSubjId=subjId
        }
      }else if(sentLastSubjLabel&&prevDeclVerbIdx>=0&&v.form==='declarative'){
        let conjIdx=-1
        for(let k=prevDeclVerbIdx+1;k<vIdx;k++){
          if(chunks[k].kind==='conjunction')conjIdx=k
        }
        if(conjIdx>=0){
          let hasInterveningNominal=false
          for(let k=conjIdx+1;k<vIdx;k++){
            if(chunks[k].kind==='nominal'&&!chunks[k].marker){
              hasInterveningNominal=true
              break
            }
          }
          if(!hasInterveningNominal){
            subjLabel=sentLastSubjLabel
            subjId=sentLastSubjId
          }
        }
      }
      prevDeclVerbIdx=vIdx

      // Resolve person-relation verbs via knowledgeBase (zero local verb lists: Astra #10 §9).
      const vRel=verbPersonRelation(vWords,kb)
      const isBirthVerb=vRel==='born_in'
      const isWorkVerb=vRel==='work'
      const isLiveVerb=vRel==='residence'
      const isGrewUp=vRel==='grow'&&(
        vWords.includes('up')||
        chunks.some(c=>c.kind==='particle'&&c.verb===v.id&&chunkWords(c,fullOrder).some(w=>normKey(w)==='up'))||
        fullOrder.some((p,idx)=>p&&(p.sent??0)===sent.sentId&&normKey(p.value)==='up'&&v.parts?.includes(idx-1))
      )
      const clauseHasDuration=[...compChunks,...ppChunks].some(ch=>Boolean(parseDurationFromTokens(chunkWords(ch,fullOrder),kb)))

      // Quantitative facts for declarative clauses with subject + number (+ unit or inherited unit in paired clause).
      // Copula clauses ("A rope is 4 m long") require an explicit known physical unit from knowledgeBase.
      const isCopula=COPULA_VERBS.has(vLow)
      if(subjLabel&&compChunks.length&&!clauseHasDuration){
        const allowUnknownUnit=!isCopula&&((sentVerbCounts.get(vLow)??0)>=2||Boolean(sentLastUnit))
        let matchedQuantity=false
        for(const cc of compChunks){
          const ccIdx=chunks.indexOf(cc)
          const adjUnit=ccIdx>=0&&chunks[ccIdx+1]?.kind==='nominal'&&!chunks[ccIdx+1].role&&!chunks[ccIdx+1].marker&&chunks[ccIdx+1].verb===v.id
            ?chunkWords(chunks[ccIdx+1],fullOrder)
            :[]
          const q=parseNumberUnit([...chunkWords(cc,fullOrder),...adjUnit],kb,{allowUnknownUnit})
          if(!q)continue
          const unit=q.unit||(!isCopula?(sentLastUnit||quantities.at(-1)?.unit||''):'')
          const cleanSubj=stripLeadingWords(subjLabel)
          if(SKIP_GENERIC.has(normKey(cleanSubj)))continue
          if(!unit)continue
          sentLastUnit=unit
          matchedQuantity=true
          const label=q.value+(unit?' '+unit:'')
          addFact({
            subject:cleanSubj,
            subjectId:subjId,
            relation:unit||vLow,
            value:label,
            numValue:q.value,
            unit,
            polarity:effectivePol,
            quantifier:subjQuant,
            origin:'told',
            confidence:'strong',
            source:'session.quantity'
          })
          // Astra #4: ignore negated historical quantities in comparison pool!
          if(effectivePol==='pos'){
            quantities.push({
              subject:cleanSubj,
              verb:vLow,
              value:q.value,
              canonicalValue:q.canonicalValue??q.value,
              unit,
              quantity:q.quantity||'',
              scale:q.scale||'',
              polarity:'pos',
              label,
              source:'session.quantity'
            })
          }
        }
        if(matchedQuantity)continue
      }

      // Copular facts:
      // 1) Event/schedule dates & places via closed-class prepositions ('on', 'at', 'in') + KB temporal/location categories
      //    ("The dentist is on Thursday.", "The party is on Saturday at Rita's place.", "Our meeting is on Friday in Berlin.").
      // 2) Predicative nominals/adjectives ("My sister Irina is a nurse.", "Some otters are shy.").
      if(!sentIsQuestion&&COPULA_VERBS.has(vLow)&&subjLabel&&(compChunks.length||ppChunks.length)){
        const eventSubj=subjWordsRaw.length?subjWordsRaw.join(' '):subjLabel
        const eventKey=stripSubjectKey(eventSubj)
        const eventId='told:'+eventKey
        const subjHeadInfo=kb?.wordInfo?.(normKey(subjWordsRaw.at(-1)??subjLabel))
        const subjIsTemporal=Boolean(subjHeadInfo?.supersenses?.includes('noun.time'))
        const clauseHasTemporal=ppChunks.some(pp=>{
          const m=markerOf(pp,fullOrder)
          return (m==='on'||m==='at'||m==='in')&&isTemporalPhrase(chunkWords(pp,fullOrder),kb)
        })||(!subjIsTemporal&&compChunks.some(cc=>isTemporalPhrase(chunkWords(cc,fullOrder),kb)))

        let handledCopula=false
        for(const pp of ppChunks){
          const mk=markerOf(pp,fullOrder)
          if(mk!=='on'&&mk!=='at'&&mk!=='in')continue
          const headWords=chunkWords(pp,fullOrder)
          const phrase=fullChunkPhrase(pp,chunks,fullOrder)
          if(!phrase)continue
          if(isTemporalPhrase(headWords,kb)&&eventKey&&!SKIP_GENERIC.has(eventKey)){
            scheduledSubjects.add(eventKey)
            ensureEntity(eventId,eventSubj,'event','')
            addRef({
              spanLabel:eventSubj,
              normSpan:eventKey,
              entityId:eventId,
              kind:'told',
              label:eventSubj,
              recordType:'told.event',
              confidence:'strong',
              source:'session.clause'
            })
            addFact({
              subject:eventSubj,
              subjectId:eventId,
              relation:'event_time',
              value:phrase,
              unit:mk,
              polarity:effectivePol,
              quantifier:subjQuant,
              origin:'told',
              confidence:'strong',
              source:'session.clause'
            })
            if(effectivePol==='pos'&&subjQuant==='all'){
              addEdge(eventSubj,phrase,mk,'told','session.clause')
            }
            handledCopula=true
          }else if((mk==='at'||mk==='in')&&isSpatialEventPhrase(headWords,phrase,mk,kb)&&isEventOrScheduledSubject(subjWordsRaw,clauseHasTemporal,scheduledSubjects,kb)){
            ensureEntity(eventId,eventSubj,'event','')
            addRef({
              spanLabel:eventSubj,
              normSpan:eventKey,
              entityId:eventId,
              kind:'told',
              label:eventSubj,
              recordType:'told.event',
              confidence:'strong',
              source:'session.clause'
            })
            addFact({
              subject:eventSubj,
              subjectId:eventId,
              relation:'event_place',
              value:phrase,
              unit:mk,
              polarity:effectivePol,
              quantifier:subjQuant,
              origin:'told',
              confidence:'strong',
              source:'session.clause'
            })
            if(effectivePol==='pos'&&subjQuant==='all'){
              addEdge(eventSubj,phrase,mk,'told','session.clause')
            }
            if(isCapitalized(headWords[0])){
              lastPlace=phrase
              if(!mentionedPlaces.includes(phrase))mentionedPlaces.push(phrase)
            }
            handledCopula=true
          }
        }
        for(const cc of compChunks){
          const cws=chunkWords(cc,fullOrder)
          if(!subjIsTemporal&&isTemporalPhrase(cws,kb)&&eventKey&&!SKIP_GENERIC.has(eventKey)){
            const tVal=cws.join(' ').trim()
            if(tVal){
              scheduledSubjects.add(eventKey)
              ensureEntity(eventId,eventSubj,'event','')
              addFact({
                subject:eventSubj,
                subjectId:eventId,
                relation:'event_time',
                value:tVal,
                unit:'',
                polarity:effectivePol,
                quantifier:subjQuant,
                origin:'told',
                confidence:'strong',
                source:'session.clause'
              })
              handledCopula=true
              continue
            }
          }
          const rawVal=cleanPredicateValue(cws)
          if(!rawVal||SKIP_GENERIC.has(normKey(rawVal)))continue
          const leadArt=(cws.length>1&&(normKey(cws[0])==='a'||normKey(cws[0])==='an'))?normKey(cws[0]):''
          ensureEntity(subjId,subjLabel,'person','')
          addFact({
            subject:subjLabel,
            subjectId:subjId,
            relation:hasCorrection?'occupation':'is_a',
            value:rawVal,
            unit:leadArt,
            polarity:effectivePol,
            quantifier:subjQuant,
            origin:'told',
            confidence:subjQuant==='all'?'strong':'weak',
            source:'session.clause'
          })
          if(effectivePol==='pos'&&subjQuant==='all'){
            addEdge(subjLabel,rawVal,'is_a','told','session.clause')
          }
          handledCopula=true
        }
        if(handledCopula)continue
      }

      // Possessive 'have / has / had' facts ("Kurt has a boat.", "My brother has two dogs.").
      if(!sentIsQuestion&&HAVE_VERBS.has(vLow)&&subjLabel&&compChunks.length&&!clauseHasDuration){
        let handledHave=false
        for(const cc of compChunks){
          if(cc.kind!=='nominal')continue
          const cws=chunkWords(cc,fullOrder)
          if(isTemporalPhrase(cws,kb))continue
          const rawVal=cleanPredicateValue(cws)
          if(!rawVal||SKIP_GENERIC.has(normKey(rawVal)))continue
          const leadArt=(cws.length>1&&(normKey(cws[0])==='a'||normKey(cws[0])==='an'))?normKey(cws[0]):''
          ensureEntity(subjId,subjLabel,'person','')
          addRef({
            spanLabel:subjLabel,
            normSpan:normKey(subjLabel),
            entityId:subjId,
            kind:'told',
            label:subjLabel,
            recordType:'told.person',
            confidence:'strong',
            source:'session.clause'
          })
          addFact({
            subject:subjLabel,
            subjectId:subjId,
            relation:'has_part',
            value:rawVal,
            unit:leadArt,
            polarity:effectivePol,
            quantifier:subjQuant,
            origin:'told',
            confidence:subjQuant==='all'?'strong':'weak',
            source:'session.clause'
          })
          if(effectivePol==='pos'&&subjQuant==='all'){
            addEdge(subjLabel,rawVal,'has_part','told','session.clause')
          }
          handledHave=true
        }
        if(handledHave)continue
      }

      // Work / live / born / grew up PP facts — Astra #3: keep occupation, workplace_loc, residence, birthplace separate!
      if(subjLabel&&!clauseHasDuration&&(isWorkVerb||isLiveVerb||isBirthVerb||isGrewUp)){
        const allTargetPPs=[...ppChunks]
        // Also pick up immediately following "as <role>" / "in <place>" PP chunks attached to the same verb or clause.
        if(!allTargetPPs.length){
          const vIdx=chunks.indexOf(v)
          for(let j=vIdx+1;j<chunks.length;j++){
            const cand=chunks[j]
            if(cand.kind==='verb')break
            if(cand.kind==='nominal'&&cand.marker)allTargetPPs.push(cand)
          }
        }
        for(const pp of allTargetPPs){
          const mk=markerOf(pp,fullOrder)
          const pws=chunkWords(pp,fullOrder)
          const rawPlace=pws.join(' ').trim()
          if(!rawPlace)continue
          // Astra #3: "works as an audiologist in Brno" -> occupation='audiologist', workplace_loc='Brno'!
          if(isWorkVerb&&mk==='as'){
            const roleVal=stripLeading(rawPlace)
            if(roleVal){
              ensureEntity(subjId,subjLabel,'person','')
              addFact({
                subject:subjLabel,
                subjectId:subjId,
                relation:'occupation',
                value:roleVal,
                polarity:effectivePol,
                quantifier:subjQuant,
                origin:'told',
                confidence:'strong',
                source:'session.clause'
              })
              if(effectivePol==='pos'&&subjQuant==='all'){
                addEdge(subjLabel,roleVal,'works as','told','session.clause')
              }
            }
            continue
          }
          const rel=isWorkVerb?'workplace_loc'
            :isLiveVerb?'residence'
            :isGrewUp?'grew_up_in'
            :'born_in'
          const pNorm=normKey(rawPlace)
          const placeRef=resolvePronoun(pNorm)
          const targetLabel=placeRef?placeRef.label:rawPlace
          const targetId=placeRef?placeRef.id:'place:'+pNorm
          ensureEntity(subjId,subjLabel,'person','')
          ensureEntity(targetId,targetLabel,'place','')
          addFact({
            subject:subjLabel,
            subjectId:subjId,
            relation:rel,
            value:targetLabel,
            polarity:effectivePol,
            quantifier:subjQuant,
            origin:'told',
            confidence:'strong',
            source:'session.clause'
          })
          if(effectivePol==='pos'&&subjQuant==='all'){
            const edgeLabel=rel==='workplace_loc'?'works in':rel==='residence'?'lives in':rel==='grew_up_in'?'grew up in':'born in'
            addEdge(subjLabel,targetLabel,edgeLabel,'told','session.clause')
          }
          if(!placeRef&&isCapitalized(pws[0])){
            lastPlace=targetLabel
            if(!mentionedPlaces.includes(targetLabel))mentionedPlaces.push(targetLabel)
          }
        }
        continue
      }

      // Duration + place pairing (backed purely by kb.durationOf & clause syntax — zero local verb lists!):
      // handles "[five days] [in Oslo]" AND "[Prague] [for four nights]".
      if(clauseHasDuration&&(compChunks.length||ppChunks.length)){
        const usedPPs=new Set()
        const durPairs=[]
        for(const cc of compChunks){
          const d=parseDurationFromTokens(chunkWords(cc,fullOrder),kb)
          if(d){
            const ccIdx=chunks.indexOf(cc)
            let pp=chunks.find(x=>x.kind==='nominal'&&x.marker&&x.verb===cc.id&&!usedPPs.has(x.id))
            if(!pp){
              for(let j=ccIdx+1;j<chunks.length;j++){
                const cand=chunks[j]
                if(cand.kind==='verb')break
                if(cand.kind==='nominal'&&cand.marker&&!usedPPs.has(cand.id)){pp=cand;break}
              }
            }
            if(pp){
              usedPPs.add(pp.id)
              const place=chunkWords(pp,fullOrder).join(' ').trim()
              if(place)durPairs.push({place,duration:d})
            }
            continue
          }
          // "[Prague] [for four nights]" where the place is the complement and the duration is in a "for" PP.
          const placeWords=chunkWords(cc,fullOrder)
          if(placeWords.length&&isCapitalized(placeWords[0])){
            const ccIdx=chunks.indexOf(cc)
            let durPP=chunks.find(x=>x.kind==='nominal'&&x.marker&&x.verb===cc.id&&!usedPPs.has(x.id)&&Boolean(parseDurationFromTokens(chunkWords(x,fullOrder),kb)))
            if(!durPP){
              for(let j=ccIdx+1;j<chunks.length;j++){
                const cand=chunks[j]
                if(cand.kind==='verb')break
                if(cand.kind==='nominal'&&cand.marker&&!usedPPs.has(cand.id)&&Boolean(parseDurationFromTokens(chunkWords(cand,fullOrder),kb))){durPP=cand;break}
              }
            }
            if(durPP){
              usedPPs.add(durPP.id)
              const dPP=parseDurationFromTokens(chunkWords(durPP,fullOrder),kb)
              const place=placeWords.join(' ').trim()
              if(place&&dPP)durPairs.push({place,duration:dPP})
            }
          }
        }
        for(const {place,duration} of durPairs){
          const pNorm=normKey(place)
          const pid='place:'+pNorm
          ensureEntity(pid,place,'place','')
          addRef({
            spanLabel:place,
            normSpan:pNorm,
            entityId:pid,
            kind:'told',
            label:place,
            recordType:'told.place',
            confidence:'strong',
            source:'session.clause',
            support:[duration.label]
          })
          addFact({
            subject:place,
            subjectId:pid,
            relation:'duration',
            value:duration.label,
            numValue:duration.days,
            unit:duration.unit,
            polarity:effectivePol,
            quantifier:'all',
            origin:'told',
            confidence:'strong',
            source:'session.duration'
          })
          if(effectivePol==='pos'){
            const actor=subjLabel||speakerLabel
            if(actor===speakerLabel){hasSpeakerFact=true;ensureEntity(speakerId,speakerLabel,'person','speaker')}
            addEdge(actor,place,'stayed '+duration.label,'told','session.duration')
            durations.push({subject:place,days:duration.days,label:duration.label,unit:duration.unit,polarity:'pos',source:'session.duration'})
          }
          lastPlace=place
          if(!mentionedPlaces.includes(place))mentionedPlaces.push(place)
        }
      }
    }

    // Resolve explicit "they/them/their" and "it" in any sentence.
    for(const c of chunks){
      if(c.kind!=='nominal')continue
      const ws=chunkWords(c,fullOrder)
      const k=normKey(ws.join(' '))
      if(PLURAL_PRONOUNS.has(k)||OBJ_PRONOUNS.has(k)){
        const pron=resolvePronoun(k)
        if(pron){
          addRef({
            spanLabel:ws.join(' '),
            normSpan:k,
            entityId:pron.id,
            kind:pron.kind,
            label:pron.label,
            recordType:'coref',
            confidence:pron.confidence,
            source:'session.coref',
            support:[pron.plural?'plural':'singular',pron.label]
          })
        }
      }
    }

    // Track plural/singular entity introductions for subsequent pronoun resolution.
    for(const c of chunks){
      if(c.kind!=='nominal')continue
      const ws=chunkWords(c,fullOrder)
      const low=ws.map(normKey)
      if(low.length===0)continue
      if(low.length===1&&(PLURAL_PRONOUNS.has(low[0])||OBJ_PRONOUNS.has(low[0])||FIRST_PERSON.has(low[0])||SECOND_PERSON.has(low[0])||FEMALE_PRONOUNS.has(low[0])||MALE_PRONOUNS.has(low[0])))continue
      const clean=stripLeading(ws.join(' '))
      const ck=normKey(clean)
      if(!ck||SKIP_GENERIC.has(ck))continue
      if(c.meta?.number==='plural'||isPluralWord(low.at(-1),kb)||(low.includes('and')&&ws.length>=3)){
        lastPlural=clean
      }else if(!isCapitalized(ws[0])&&!sentIsQuestion){
        lastObject=clean
      }
    }
  }

  // Only include the speaker entity when there is at least one fact/edge about the speaker (Opus §4.4).
  if(!hasSpeakerFact)entities.delete(speakerId)

  return {
    referents,
    facts,
    doubts,
    graph:{entities:[...entities.values()],edges},
    boardNodes,
    boardEdges:sceneObjs.filter(o=>o?.kind==='edge'),
    durations,
    quantities,
    renames,
    deletions,
    mentionedPlaces,
    mentionedPeople,
    lastPerson,
    lastFemale,
    lastMale,
    lastPlural,
    lastPlace,
    lastObject
  }
}

export const extractLocalContext=retrieveFromSession
