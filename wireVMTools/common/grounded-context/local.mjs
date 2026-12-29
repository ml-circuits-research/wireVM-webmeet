// Stage 1: local-context extraction from world.journal (with corrections), world.reason.premises,
// multi-sentence/multi-turn reading clauses (third-party entities, pronoun coref, durations),
// and live scene.objects. Browser-bundleable: zero node: imports, zero regex literals.
import {normKey,stripLeading,parseNumberStr,isCapitalized} from './schema.mjs'
import {groupsOf} from '../chunks.mjs'

const NUMBER_WORDS=Object.freeze({
  a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
  eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,
  thirty:30,forty:40,fifty:50,sixty:60,hundred:100
})
const DURATION_DAYS=Object.freeze({
  second:1/86400,seconds:1/86400,
  minute:1/1440,minutes:1/1440,
  hour:1/24,hours:1/24,
  day:1,days:1,
  week:7,weeks:7,
  fortnight:14,fortnights:14,
  month:30,months:30,
  year:365,years:365
})
const LEADING_ART=new Set(['the','a','an','only','just','all'])
function stripLeadingText(raw){
  const parts=String(raw??'').trim().split(' ').filter(Boolean)
  let i=0
  while(i<parts.length-1&&LEADING_ART.has(parts[i].toLowerCase()))i++
  return parts.slice(i).join(' ')
}
const POSSESSIVES=new Set(['my','our'])
const FIRST_PERSON=new Set(['i','me','myself','we','us'])
const SECOND_PERSON=new Set(['you','your','yours','yourself'])
const FEMALE_PRONOUNS=new Set(['she','her','hers'])
const MALE_PRONOUNS=new Set(['he','him','his'])
const PLURAL_PRONOUNS=new Set(['they','them','their'])
const LOC_PRONOUNS=new Set(['there'])
const OBJ_PRONOUNS=new Set(['it','this','that'])
const QUANT_VERBS=new Set(['ran','run','runs','walked','walk','walks','cycled','cycle','drove','drive','swam','swim','jumped','jump','has','have','had','contains','contain','weighs','weigh','costs','cost','measures','measure','earned','earn','scored','score','took','take','read','reads'])
const PLURAL_STOP=new Set(['this','is','was','as','his','its','us','yes','gas','bus','plus','thus','less','more','news','lens','class','glass','grass','moss','loss','cross','pass','mass','dress','press','across','chess','stress','focus','status','campus','radius','virus','atlas','alias','basis','axis','crisis','analysis','thesis'])
function looksPluralWord(raw){
  const w=normKey(raw)
  if(!w||w.length<=3||w.includes(' '))return false
  if(PLURAL_STOP.has(w))return false
  if(w.endsWith('ss')||w.endsWith('us')||w.endsWith('is')||w.endsWith('os')&&w.length<=4)return false
  return w.endsWith('s')
}
function parseNumberUnit(tokens){
  if(!tokens?.length)return null
  for(let i=0;i<tokens.length;i++){
    const q=numOfWord(tokens[i])
    if(q===null||!Number.isFinite(q))continue
    const unit=i+1<tokens.length?normKey(tokens[i+1]):''
    if(unit&&Object.hasOwn(DURATION_DAYS,unit))return null // durations handled separately
    return {value:q,unit:unit||'',label:q+(unit?' '+unit:'')}
  }
  return null
}
const ROLE_WORDS=new Set([
  'sister','brother','mother','mom','mum','father','dad','wife','husband','partner',
  'friend','colleague','boss','manager','teacher','doctor','daughter','son','aunt',
  'uncle','cousin','neighbour','neighbor','grandmother','grandfather','roommate','cat','dog','pet'
])
const FEMALE_ROLES=new Set(['sister','mother','mom','mum','wife','daughter','aunt','grandmother'])
const MALE_ROLES=new Set(['brother','father','dad','husband','son','uncle','grandfather'])
const COPULA_VERBS=new Set(['is','am','are','was','were'])
const STAY_VERBS=new Set(['spent','spend','stayed','stay','visited','visit','lived','live','remained','remain'])
const WORK_VERBS=new Set(['works','work','worked','working'])
const LIVE_VERBS=new Set(['lives','live','lived','living'])
const BORN_VERBS=new Set(['born'])
const SINGLE_VALUED_RELS=new Set(['city','works_in','lives_in','at_loc','name','age','duration','occupation'])
const CORRECTION_CUES=new Set(['actually','instead','correction','sorry','no'])
const SKIP_GENERIC=new Set(['city','place','country','town','person','thing','node','nodes','one','ones','anything','everything','something','nothing','board','drawing'])
const PLACE_NOUNS=new Set(['city','town','place','country','village','island','capital'])
const JOURNAL_REL_MAP=Object.freeze({
  city:'at_loc',
  work:'occupation',
  hobby:'capable_of',
  likes:'likes',
  feeling:'feeling',
  goal:'goal',
  age:'age',
  name:'name'
})

function numOfWord(raw){
  const k=normKey(raw)
  if(Object.hasOwn(NUMBER_WORDS,k))return NUMBER_WORDS[k]
  return parseNumberStr(k)
}

function parseDurationFromTokens(tokens){
  if(!tokens.length)return null
  for(let i=0;i<tokens.length;i++){
    const u=normKey(tokens[i])
    if(!Object.hasOwn(DURATION_DAYS,u))continue
    if(u==='fortnight'||u==='fortnights'){
      const q=i>0?numOfWord(tokens[i-1]):1
      const count=q!==null&&q>0?q:1
      return {count,unit:'day',days:count*14,label:(count*14)+' days'}
    }
    const q=i>0?numOfWord(tokens[i-1]):null
    if(q===null||q<=0)continue
    const factor=DURATION_DAYS[u]
    const days=q*factor
    const dispUnit=q===1?'day':'days'
    const label=factor>=1?(Number.isInteger(days)?days+' '+dispUnit:days.toFixed(1)+' days'):q+' '+u
    return {count:q,unit:factor>=1?'day':u,days,label}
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

export function extractLocalContext(state,reading){
  const referents=[]
  const facts=[]
  const doubts=[]
  const entities=new Map() // id -> {id,label,kind,role}
  const edges=[]
  const durations=[] // {subject,days,label,turn,source}
  const quantities=[] // {subject,verb,value,unit,label,source}
  let rSeq=0,fSeq=0,dSeq=0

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
    const isSingle=SINGLE_VALUED_RELS.has(normRel)
    if(isSingle&&item.polarity==='pos'){
      for(let i=facts.length-1;i>=0;i--){
        const prev=facts[i]
        if(prev.origin===item.origin&&normKey(prev.subject)===normSubj&&normKey(prev.relation)===normRel){
          facts.splice(i,1)
        }
      }
      for(let i=edges.length-1;i>=0;i--){
        const prev=edges[i]
        if(prev.origin===item.origin&&normKey(prev.from)===normKey(item.subject)&&normKey(prev.label)===normRel){
          edges.splice(i,1)
        }
      }
    }
    const id='lf'+(++fSeq)
    const rec={id,numValue:null,unit:'',polarity:'pos',turn:state?.index??0,origin:'told',confidence:'strong',source:'local',...item}
    facts.push(rec)
    return rec
  }

  const addEdge=(from,to,label,origin,source)=>{
    if(!from||!to||!label)return
    if(edges.some(e=>normKey(e.from)===normKey(from)&&normKey(e.to)===normKey(to)&&normKey(e.label)===normKey(label)&&e.origin===origin))return
    edges.push({from,to,label,origin,source})
  }

  // 1A. world.entities & world.journal (with corrections applied by keeping latest entry per subject+field)
  const world=state?.world
  const entRows=Array.isArray(world?.entities)?world.entities:[]
  const entMeta=new Map() // partyKey -> {parent, role, name, category}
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

  ensureEntity('party.user','user','person','speaker')
  let lastPerson=null,lastFemale=null,lastMale=null,lastPlural=null,lastPlace=null,lastObject=null

  for(const entry of latestJournal.values()){
    const subjKey=entry.subject
    const meta=entMeta.get(subjKey)
    const isUser=subjKey==='user'||subjKey==='party.user'
    const label=isUser?'user':(meta?.name||meta?.role||subjKey)
    const kind=isUser?'person':(entry.category||meta?.category||'person')
    ensureEntity(subjKey,label,kind,meta?.role||'')
    if(meta?.role&&!isUser){
      const parentLabel=meta.parent==='user'||meta.parent==='party.user'?'user':(entMeta.get(meta.parent)?.name||meta.parent)
      addEdge(parentLabel,label,meta.role,'told','world.journal')
      if(FEMALE_ROLES.has(normKey(meta.role)))lastFemale=label
      else if(MALE_ROLES.has(normKey(meta.role)))lastMale=label
      lastPerson=label
    }
    const rel=JOURNAL_REL_MAP[entry.field]??entry.field
    const val=String(entry.value??'').trim()
    if(!val)continue
    const origin=isUser?'profile':'told'
    addRef({
      spanLabel:label,
      normSpan:normKey(label),
      entityId:subjKey,
      kind:origin,
      label,
      recordType:isUser?'profile.user':'told.entity',
      confidence:'strong',
      source:'world.journal',
      support:meta?.role?[meta.role]:[]
    })
    addFact({
      subject:label,
      subjectId:subjKey,
      relation:rel,
      value:val,
      polarity:entry.positive?'pos':'neg',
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

  // 1B. world.reason.premises
  const premises=Array.isArray(world?.reason?.premises)?world.reason.premises:[]
  for(const p of premises){
    if(!p?.subject||!p?.object)continue
    const subj=String(p.rawSubject??p.subject)
    const obj=String(p.rawObject??p.object)
    const pol=p.polarity<0?'neg':'pos'
    addFact({
      subject:subj,
      subjectId:'reason:'+normKey(subj),
      relation:p.rel||'has_prop',
      value:obj,
      polarity:pol,
      turn:p.turn??0,
      origin:'told',
      confidence:'strong',
      source:'world.reason'
    })
    if(pol==='pos'){
      ensureEntity('reason:'+normKey(subj),subj,'entity','')
      ensureEntity('reason:'+normKey(obj),obj,'entity','')
      addEdge(subj,obj,p.rel||'has_prop','told','world.reason')
    }
  }

  // 1C. Live scene.objects (nodes, properties, edges)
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
        origin:'board',
        confidence:'strong',
        source:'scene.'+e.id
      })
    }
  }
  if(state?.focus&&boardById.has(state.focus))lastObject=boardById.get(state.focus).label
  else if(boardNodes.length===1)lastObject=boardNodes[0].label

  // 1D. Conversational facts & coreference from reading clauses (prior turns if present, then current reading)
  const priorReadings=Array.isArray(state?.talk?.historyReadings)?state.talk.historyReadings:[]
  const allSentGroups=[...priorReadings.flatMap(r=>splitSentences(r)),...splitSentences(reading)]
  const mentionedPlaces=[]
  const mentionedPeople=[]

  const resolvePronoun=raw=>{
    const k=normKey(raw)
    if(FIRST_PERSON.has(k)||POSSESSIVES.has(k))return {label:'user',id:'party.user',kind:'profile',confidence:'strong'}
    if(SECOND_PERSON.has(k))return null // Never conflate "you" with "I"/"user"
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
    const byId=new Map(chunks.map(c=>[c.id,c]))
    const hasCorrection=chunks.some(c=>chunkWords(c,fullOrder).some(w=>CORRECTION_CUES.has(normKey(w))))
    const sentIsQuestion=chunks.some(c=>c.kind==='verb'&&c.form==='interrogative')||fullOrder.some((p,i)=>p?.ask&&(p.sent??0)===sent.sentId)

    // Register possessive role + proper name introductions (e.g. "My sister Irina")
    for(const c of chunks){
      if(c.kind!=='nominal')continue
      const ws=chunkWords(c,fullOrder)
      const low=ws.map(normKey)
      if(low.length>=2&&POSSESSIVES.has(low[0])){
        const roleIdx=low.findIndex(w=>ROLE_WORDS.has(w))
        if(roleIdx>0){
          const role=low[roleIdx]
          const nameParts=ws.slice(roleIdx+1)
          const personLabel=nameParts.length?nameParts.join(' '):role
          const pid='told:'+normKey(personLabel)
          ensureEntity(pid,personLabel,'person',role)
          addEdge('user',personLabel,role,'told','session.clause')
          addRef({
            spanLabel:ws.join(' '),
            normSpan:normKey(ws.join(' ')),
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
              origin:'told',
              confidence:'strong',
              source:'session.clause'
            })
          }
          if(FEMALE_ROLES.has(role))lastFemale=personLabel
          else if(MALE_ROLES.has(role))lastMale=personLabel
          lastPerson=personLabel
          if(!mentionedPeople.includes(personLabel))mentionedPeople.push(personLabel)
        }
      }
      // Track definite description "the city I mentioned" / "that city"
      const normText=normKey(ws.join(' '))
      if(!sentIsQuestion&&(normText==='the city'||normText==='that city')&&lastPlace){
        addRef({
          spanLabel:ws.join(' '),
          normSpan:normText,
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

    // Also resolve explicit "the city I mentioned" even in questions/imperatives
    for(let i=0;i<chunks.length;i++){
      const c=chunks[i]
      if(c.kind!=='nominal')continue
      const ws=chunkWords(c,fullOrder)
      const low=ws.map(normKey)
      if(low.length>=2&&(low[0]==='the'||low[0]==='that')&&PLACE_NOUNS.has(low.at(-1))&&lastPlace){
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

    // Walk declarative verbs for facts & durations
    for(const v of chunks){
      if(v.kind!=='verb'||v.form==='interrogative'||v.form==='imperative')continue
      if(sentIsQuestion&&!v.form)continue
      const vLow=chunkWords(v,fullOrder).map(normKey).join(' ')
      const isNeg=Boolean(v.negated||v.meta?.negated)
      const pol=isNeg?'neg':'pos'
      const subjChunk=chunks.find(c=>c.kind==='nominal'&&c.verb===v.id&&c.role==='subject')
      const compChunks=chunks.filter(c=>c.kind==='nominal'&&c.verb===v.id&&c.role==='complement')
      const ppChunks=chunks.filter(c=>c.kind==='nominal'&&c.marker&&(c.verb===v.id||compChunks.some(cc=>cc.id===c.verb)))

      let subjLabel=null,subjId=null
      if(subjChunk){
        const sws=chunkWords(subjChunk,fullOrder)
        const sNorm=normKey(sws.join(' '))
        const pron=resolvePronoun(sNorm)
        if(pron){
          subjLabel=pron.label
          subjId=pron.id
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
          const roleIdx=sws.findIndex(w=>ROLE_WORDS.has(normKey(w)))
          subjLabel=roleIdx>=0&&sws.length>roleIdx+1?sws.slice(roleIdx+1).join(' '):sws.slice(1).join(' ')
          subjId='told:'+normKey(subjLabel)
        }else{
          subjLabel=sws.join(' ')
          subjId='told:'+sNorm
          if(isCapitalized(sws[0])&&!SKIP_GENERIC.has(sNorm)){
            ensureEntity(subjId,subjLabel,'person','')
            lastPerson=subjLabel
          }else if(!SKIP_GENERIC.has(sNorm)&&!PLURAL_PRONOUNS.has(sNorm)&&!OBJ_PRONOUNS.has(sNorm)&&!FIRST_PERSON.has(sNorm)&&!SECOND_PERSON.has(sNorm)){
            if(sws.length===1&&looksPluralWord(sws[0]))lastPlural=stripLeading(subjLabel)
            else if(sws.length>=2&&looksPluralWord(sws.at(-1))&&!sws.some(w=>normKey(w)==='and'))lastPlural=stripLeading(subjLabel)
            else if(sws.length>=3&&sws.some(w=>normKey(w)==='and'))lastPlural=stripLeading(subjLabel)
            else if(!lastObject)lastObject=stripLeading(subjLabel)
          }
        }
      }

      // Quantitative facts: "Lidia ran 5 km and Marco ran 8 km.", "The soup has 300 calories and the salad has 180."
      if(subjLabel&&QUANT_VERBS.has(vLow)&&compChunks.length){
        let lastUnit=quantities.at(-1)?.unit??''
        for(const cc of compChunks){
          const q=parseNumberUnit(chunkWords(cc,fullOrder))
          if(!q)continue
          const unit=q.unit||lastUnit
          const cleanSubj=stripLeadingText(subjLabel)
          if(SKIP_GENERIC.has(normKey(cleanSubj)))continue
          lastUnit=unit
          const label=q.value+(unit?' '+unit:'')
          quantities.push({subject:cleanSubj,verb:vLow,value:q.value,unit,label,source:'session.quantity'})
          addFact({
            subject:cleanSubj,
            subjectId:subjId,
            relation:unit||vLow,
            value:label,
            numValue:q.value,
            unit,
            polarity:pol,
            origin:'told',
            confidence:'strong',
            source:'session.quantity'
          })
        }
      }

      // Copular facts: "My sister Irina is a nurse."
      if(COPULA_VERBS.has(vLow)&&subjLabel&&compChunks.length){
        for(const cc of compChunks){
          const cws=chunkWords(cc,fullOrder)
          const rawVal=stripLeading(cws.join(' '))
          if(!rawVal||SKIP_GENERIC.has(normKey(rawVal)))continue
          ensureEntity(subjId,subjLabel,'person','')
          addFact({
            subject:subjLabel,
            subjectId:subjId,
            relation:hasCorrection?'occupation':'is_a',
            value:rawVal,
            polarity:pol,
            origin:'told',
            confidence:'strong',
            source:'session.clause'
          })
          if(pol==='pos')addEdge(subjLabel,rawVal,'is_a','told','session.clause')
        }
        continue
      }

      // Work / live / born / stay PP facts
      if(subjLabel&&(WORK_VERBS.has(vLow)||LIVE_VERBS.has(vLow)||BORN_VERBS.has(vLow))){
        const rel=WORK_VERBS.has(vLow)?'works_in':LIVE_VERBS.has(vLow)?'lives_in':'born_in'
        for(const pp of ppChunks){
          const pws=chunkWords(pp,fullOrder)
          const place=pws.join(' ').trim()
          if(!place)continue
          const pNorm=normKey(place)
          const placeRef=resolvePronoun(pNorm)
          const targetLabel=placeRef?placeRef.label:place
          const targetId=placeRef?placeRef.id:'place:'+pNorm
          ensureEntity(subjId,subjLabel,'person','')
          ensureEntity(targetId,targetLabel,'place','')
          addFact({
            subject:subjLabel,
            subjectId:subjId,
            relation:rel,
            value:targetLabel,
            polarity:pol,
            origin:'told',
            confidence:'strong',
            source:'session.clause'
          })
          if(pol==='pos')addEdge(subjLabel,targetLabel,rel,'told','session.clause')
          if(!placeRef&&isCapitalized(pws[0])){
            lastPlace=targetLabel
            if(!mentionedPlaces.includes(targetLabel))mentionedPlaces.push(targetLabel)
          }
        }
        continue
      }

      // Duration + place pairing: "I spent five days in Oslo and a week in Rome."
      if(STAY_VERBS.has(vLow)&&compChunks.length){
        const usedPPs=new Set()
        const durPairs=[]
        for(const cc of compChunks){
          const d=parseDurationFromTokens(chunkWords(cc,fullOrder))
          if(!d)continue
          const ccIdx=chunks.indexOf(cc)
          // First prefer a PP directly attached to this duration nominal, else nearest following PP chunk.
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
            polarity:'pos',
            origin:'told',
            confidence:'strong',
            source:'session.duration'
          })
          addEdge(subjLabel||'user',place,'stayed_in ('+duration.label+')','told','session.duration')
          durations.push({subject:place,days:duration.days,label:duration.label,unit:duration.unit,source:'session.duration'})
          lastPlace=place
          if(!mentionedPlaces.includes(place))mentionedPlaces.push(place)
        }
      }
    }
    // Also resolve explicit "they/them/their" and "it" in any sentence (including questions/imperatives)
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

    // Track plural/singular entity introductions for subsequent pronoun resolution (including in questions like "Do ostriches fly? Can they swim?")
    for(const c of chunks){
      if(c.kind!=='nominal')continue
      const ws=chunkWords(c,fullOrder)
      const low=ws.map(normKey)
      if(low.length===0)continue
      if(low.length===1&&(PLURAL_PRONOUNS.has(low[0])||OBJ_PRONOUNS.has(low[0])||FIRST_PERSON.has(low[0])||SECOND_PERSON.has(low[0])||FEMALE_PRONOUNS.has(low[0])||MALE_PRONOUNS.has(low[0])))continue
      const clean=stripLeading(ws.join(' '))
      const ck=normKey(clean)
      if(!ck||SKIP_GENERIC.has(ck))continue
      if(c.meta?.number==='plural'||looksPluralWord(low.at(-1))||(low.includes('and')&&ws.length>=3)){
        lastPlural=clean
      }else if(!isCapitalized(ws[0])&&!sentIsQuestion){
        lastObject=clean
      }
    }
  }

  return {
    referents,
    facts,
    doubts,
    graph:{entities:[...entities.values()],edges},
    boardNodes,
    boardEdges:sceneObjs.filter(o=>o?.kind==='edge'),
    durations,
    quantities,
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
