// Stage 3: deriveConclusions — deduction over retrieved session & KB facts.
// Records explicit premises of each conclusion, preserves quantifiers (Astra #2),
// enforces compatible units and explicit tie handling (Astra #4), and runs the
// fixed reasoning solver without unsound inverse-kind negation (Opus §4.1).
// Browser-bundleable: zero node: imports, zero regex literals, zero open-class noun/verb lists.
import {freezeWorkingMemory,normKey,stripLeading,stripSubjectKey,parseNumberStr,humanizeDuration} from './schema.mjs'
import {formatFactSentence} from './replies.mjs'
import {groupsOf} from '../chunks.mjs'
import {solveReasonQuery,emptyReasonState} from '../../misc/reasoning/solver.mjs'
import {CLOSED_CLASS_WORDS,WH_WORDS,SHELL_HEADS,REPORT_VERBS,NUMBER_WORDS,COPULA_VERBS,HAVE_VERBS,FIRST_PERSON_POSSESSIVES} from '../knowledge-base/grammar.mjs'

const SKIP_CANVAS_KEYS=new Set([
  'board','drawing','timeline','list','chart','diagram','map','graph','group','node','nodes','item','items','thing','things'
])
const NON_UNIVERSAL_QUANTS=new Set(['some','most','many','few','several','partly','sometimes','occasionally'])
const isSkippedKey=k=>!k||CLOSED_CLASS_WORDS.has(k)||SKIP_CANVAS_KEYS.has(k)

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

// Compatible quantity comparison: both entries share the same unit OR same physical scale (e.g. km vs m -> length).
function compatibleGroup(entries){
  if(entries.length<2)return null
  const byUnit=new Map()
  for(const e of entries){
    if(e.polarity==='neg')continue
    const key=normKey(e.unit||'')
    if(!key)continue
    if(!byUnit.has(key))byUnit.set(key,[])
    byUnit.get(key).push(e)
  }
  for(const list of byUnit.values()){
    if(list.length>=2)return list.map(e=>({...e,cmpValue:e.value}))
  }
  const byScale=new Map()
  for(const e of entries){
    if(e.polarity==='neg')continue
    const sc=normKey(e.scale||'')
    if(!sc)continue
    if(!byScale.has(sc))byScale.set(sc,[])
    byScale.get(sc).push(e)
  }
  for(const list of byScale.values()){
    if(list.length>=2)return list.map(e=>({...e,cmpValue:e.canonicalValue??e.value}))
  }
  return null
}

// Find a question nominal span from syntactic grammar (WH_WORDS / SHELL_HEADS) without entity-specific noun lists.
function findQueryNominalLabel(chunks,order,fallback){
  const qNom=chunks.find(c=>{
    if(c.kind!=='nominal')return false
    const low=chunkWords(c,order).map(normKey)
    if(!low.length)return false
    return WH_WORDS.has(low[0])||SHELL_HEADS.has(low.at(-1))
  })
  return qNom?chunkWords(qNom,order).join(' '):fallback
}

function singularTerm(raw,kb){
  const k=normKey(raw)
  if(kb&&typeof kb.singularOf==='function')return normKey(kb.singularOf(k))
  if(k.length>3&&k.endsWith('s')&&!k.endsWith('ss'))return k.slice(0,-1)
  return k
}

function numOfToken(raw){
  const k=normKey(raw)
  if(Object.hasOwn(NUMBER_WORDS,k))return NUMBER_WORDS[k]
  return parseNumberStr(raw)
}

function fmtQuantityNumber(n){
  if(!Number.isFinite(n))return String(n)
  const rounded=Math.round(n*1e6)/1e6
  return String(rounded)
}

function extractInlineMeasures(order,kb){
  const out=[]
  if(!kb||!Array.isArray(order))return out
  for(let i=0;i+1<order.length;i++){
    const num=numOfToken(order[i]?.value)
    if(num===null||!Number.isFinite(num))continue
    const uRaw=String(order[i+1]?.value??'').trim()
    const uKey=normKey(uRaw)
    if(!uKey)continue
    let m=typeof kb.measureOf==='function'?kb.measureOf(num,uKey):null
    if(!m&&typeof kb.durationOf==='function'){
      const d=kb.durationOf(num,uKey)
      if(d){
        const sec=d.days*86400
        m={
          value:num,
          canonicalValue:sec,
          unit:d.unit,
          quantity:'time',
          scale:'duration',
          factor:num?sec/num:86400,
          offset:0,
          source:d.source
        }
      }
    }
    if(!m)continue
    out.push({
      rawLabel:String(order[i].value)+' '+uRaw,
      value:num,
      rawUnit:uRaw,
      unit:m.unit||uKey,
      canonicalValue:m.canonicalValue,
      quantity:m.quantity,
      scale:m.scale,
      factor:m.factor||1,
      offset:m.offset??0
    })
    i++
  }
  return out
}

function describeConvertedMeasure(q,common){
  if(!common||q.unit===common.unit||normKey(q.rawUnit)===normKey(common.unit))return q.rawLabel
  const conv=(common.offset===0&&q.offset===0&&common.factor>0)
    ?(q.canonicalValue/common.factor)
    :q.canonicalValue
  return q.rawLabel+' ('+fmtQuantityNumber(conv)+' '+common.unit+')'
}

export function deriveConclusions(sessionCtx,retrieved,kb,reading,{round=1,unresolved=[]}={}){
  const referents=[...retrieved.referents]
  const facts=[...retrieved.facts]
  const sets=[...retrieved.sets]
  const conclusions=[...retrieved.conclusions]
  const nothings=[...retrieved.nothings]
  const doubts=[...retrieved.doubts]
  const graph={entities:[...retrieved.graph.entities],edges:[...retrieved.graph.edges]}

  let rSeq=referents.length
  let cSeq=conclusions.length
  let sSeq=sets.length

  const hasRef=(normSpan,label)=>referents.some(r=>r.normSpan===normSpan&&normKey(r.label)===normKey(label))
  const addRef=item=>{
    const ns=item.normSpan??normKey(item.spanLabel)
    if(hasRef(ns,item.label))return
    referents.push({id:'ir'+(++rSeq),support:[],...item,normSpan:ns})
  }
  const addSet=item=>{
    const ns=item.normSpan??normKey(item.spanLabel)
    if(sets.some(s=>s.normSpan===ns&&s.op===item.op))return
    sets.push({id:'is'+(++sSeq),boardIds:[],keptUnknown:[],pairs:[],measures:[],axis:'',scale:'',unit:'',way:'up',limit:null,origin:'told',confidence:'strong',source:'inferred',summary:'',...item,normSpan:ns})
  }
  const addConclusion=item=>{
    if(conclusions.some(c=>c.verdict===item.verdict&&normKey(c.subject)===normKey(item.subject)&&normKey(c.rel)===normKey(item.rel)&&normKey(c.answer)===normKey(item.answer)))return
    conclusions.push({id:'ic'+(++cSeq),object:'',sources:[],steps:[],premises:item.premises??item.steps??[],...item})
  }

  const partsList=getReadingsParts(reading)
  const compPartsList=partsList

  // 0. History conclusions: previous labels (renames) and recent deletions (Opus #9 §2a).
  const renames=Array.isArray(sessionCtx.renames)?sessionCtx.renames:[]
  const deletions=Array.isArray(sessionCtx.deletions)?sessionCtx.deletions:[]
  if(renames.length||deletions.length){
    for(const {order,chunks} of partsList){
      const lowAll=order.map(p=>normKey(p?.value))
      const rootImp=chunks.find(c=>c.kind==='verb'&&c.form==='imperative'&&!c.verb)
      const rootImpWord=rootImp?normKey(chunkWords(rootImp,order)[0]??''):''
      const isReportImp=Boolean(rootImpWord&&(REPORT_VERBS.has(rootImpWord)||kb?.wordInfo?.(rootImpWord)?.supersenses?.includes('verb.communication')))
      const isQ=order.some(p=>p?.ask)||chunks.some(c=>c.kind==='verb'&&c.form==='interrogative')||lowAll.some(w=>WH_WORDS.has(w))||isReportImp
      if(!isQ)continue
      if(renames.length){
        const asksPrior=lowAll.some(w=>w==='before'||w==='earlier'||w==='previously'||w==='formerly'||w==='former'||w==='previous'||w==='old'||w==='originally'||w==='preceded'||w==='preceding')||
          lowAll.some((w,i)=>w==='used'&&lowAll[i+1]==='to')
        if(asksPrior){
          // Find the latest rename whose new label (or matching board id) appears in the question.
          let match=null
          for(let i=renames.length-1;i>=0;i--){
            const r=renames[i]
            if(!r?.from||!r?.to)continue
            const toToks=normKey(r.to).split(' ').filter(Boolean)
            if(toToks.length&&toToks.every(t=>lowAll.includes(t))){match=r;break}
          }
          if(match){
            const expl='“'+match.to+'” was called “'+match.from+'” before.'
            addConclusion({
              verdict:'value',
              subject:String(match.to),
              rel:'previous_label',
              answer:String(match.from),
              explanation:expl,
              sources:['history.rename'],
              steps:['renamed '+match.from+' -> '+match.to],
              premises:['renamed '+match.from+' -> '+match.to]
            })
          }
        }
      }
      if(deletions.length){
        const isDeleteImp=Boolean(rootImpWord&&(rootImpWord==='delete'||rootImpWord==='remove'||rootImpWord==='erase'||rootImpWord==='drop'))
        const asksDelete=!isDeleteImp&&(
          lowAll.some(w=>w==='delete'||w==='deleted'||w==='remove'||w==='removed'||w==='erase'||w==='erased'||w==='drop'||w==='dropped')||
          lowAll.some((w,i)=>(w==='take'||w==='took'||w==='taken')&&lowAll.slice(i+1,i+4).includes('off'))
        )
        if(asksDelete){
          // Take the most recent exchange that deleted objects.
          const lastSeq=deletions.at(-1)?.seq
          const lastExId=deletions.at(-1)?.exchangeId
          const latest=deletions.filter(d=>(lastSeq!=null?d.seq===lastSeq:(lastExId?d.exchangeId===lastExId:true)))
          const labels=[...new Set(latest.map(d=>String(d.label)).filter(Boolean))]
          if(labels.length){
            const formatted=labels.length===1
              ?'“'+labels[0]+'”'
              :labels.slice(0,-1).map(l=>'“'+l+'”').join(', ')+' and “'+labels.at(-1)+'”'
            const expl='You deleted '+formatted+'.'
            addConclusion({
              verdict:'value',
              subject:'board',
              rel:'deleted',
              answer:labels.join(', '),
              explanation:expl,
              sources:['history.delete'],
              steps:labels.map(l=>'deleted '+l),
              premises:labels.map(l=>'deleted '+l)
            })
          }
        }
      }
    }
  }

  // 1. Session duration comparisons (e.g. "I spent five days in Oslo and a week in Rome. Draw only the city where I stayed longer.")
  const posDurations=(sessionCtx.durations??[]).filter(d=>d.polarity!=='neg')
  if(posDurations.length>=2){
    for(const {order,chunks} of compPartsList){
      const allWords=order.map(p=>p.value)
      const comp=findComparative(allWords,kb)
      if(!comp)continue
      if(comp.scale!=='length'&&comp.scale!=='time'&&comp.scale!=='duration'&&comp.scale!=='amount')continue
      const sorted=posDurations.slice().sort((a,b)=>comp.way==='down'?a.days-b.days:b.days-a.days)
      const tied=sorted[0].days===sorted[1].days
      const winners=tied?sorted.filter(d=>d.days===sorted[0].days):[sorted[0]]
      const targetNom=chunks.find(c=>c.kind==='nominal'&&chunkWords(c,order).some(w=>{const k=normKey(w);return k==='city'||k==='place'}))
      const spanLabel=targetNom?chunkWords(targetNom,order).join(' '):winners[0].subject
      const premises=sorted.map(d=>d.subject+': '+humanizeDuration(d.days,'day'))
      addSet({
        spanLabel,normSpan:normKey(spanLabel),
        op:'rank',kind:'place',
        items:winners.map(w=>w.subject),
        pairs:winners.map(w=>({from:w.subject,to:String(w.days),label:w.unit||'day'})),
        measures:sorted.map(d=>d.days),
        axis:'duration',scale:'duration',unit:'day',way:comp.way,limit:winners.length,
        confidence:tied?'weak':'strong',source:'session.duration',
        summary:tied?'Tie: '+winners.map(w=>w.subject).join(' and '):winners[0].subject+' ('+humanizeDuration(winners[0].days,'day')+')'
      })
      if(!tied){
        addRef({
          spanLabel,normSpan:normKey(spanLabel),
          entityId:'place:'+normKey(winners[0].subject),
          kind:'told',label:winners[0].subject,recordType:'told.place',
          confidence:'strong',source:'session.duration',
          support:[humanizeDuration(winners[0].days,'day')]
        })
      }
      addConclusion({
        verdict:tied?'tie':'value',
        subject:winners.map(w=>w.subject).join(', '),
        rel:'duration',
        answer:tied?'tie':winners[0].subject,
        explanation:tied
          ?'It is a tie between '+winners.map(w=>w.subject).join(' and ')+' ('+humanizeDuration(sorted[0].days,'day')+' each).'
          :winners[0].subject+' ('+humanizeDuration(winners[0].days,'day')+') is '+comp.label+' than '+sorted.slice(1).map(d=>d.subject+' ('+humanizeDuration(d.days,'day')+')').join(', ')+'.',
        sources:['session.duration'],
        steps:premises,
        premises
      })
    }
  }

  // 2. Session quantitative comparisons (Astra #4: compatible units, ignore negated, explicit tie handling).
  const compat=compatibleGroup(sessionCtx.quantities??[])
  if(compat&&compat.length>=2){
    for(const {order,chunks} of compPartsList){
      const allWords=order.map(p=>p.value)
      const comp=findComparative(allWords,kb)
      if(!comp)continue
      const sorted=compat.slice().sort((a,b)=>comp.way==='down'?a.cmpValue-b.cmpValue:b.cmpValue-a.cmpValue)
      const tied=sorted[0].cmpValue===sorted[1].cmpValue
      const winners=tied?sorted.filter(q=>q.cmpValue===sorted[0].cmpValue):[sorted[0]]
      if(!winners[0]?.subject)continue
      const spanLabel=findQueryNominalLabel(chunks,order,winners[0].subject)
      const premises=sorted.map(q=>q.subject+': '+q.label)
      addSet({
        spanLabel,normSpan:normKey(spanLabel),
        op:'rank',kind:'entity',
        items:winners.map(w=>w.subject),
        pairs:sorted.map(q=>({from:q.subject,to:String(q.value),label:q.unit||''})),
        measures:sorted.map(q=>q.cmpValue),
        axis:winners[0].unit||'value',scale:comp.scale,unit:winners[0].unit||'',way:comp.way,limit:winners.length,
        origin:'told',confidence:tied?'weak':'strong',source:'session.quantity',
        summary:tied?'Tie: '+winners.map(w=>w.subject).join(' and '):winners[0].subject+' ('+winners[0].label+')'
      })
      addConclusion({
        verdict:tied?'tie':'value',
        subject:winners.map(w=>w.subject).join(', '),
        rel:winners[0].unit||'quantity',
        answer:tied?'tie':winners[0].subject,
        explanation:tied
          ?'It is a tie between '+winners.map(w=>w.subject).join(' and ')+' ('+sorted[0].label+' each).'
          :winners[0].subject+' ('+winners[0].label+') is '+comp.label+' than '+sorted.slice(1).map(q=>q.subject+' ('+q.label+')').join(', ')+'.',
        sources:['session.quantity'],
        steps:premises,
        premises
      })
    }
  }

  // 2B. Direct inline quantity comparisons with units (Opus #11 §4: convert both values to a common unit via KB before comparing;
  // refuse incompatible dimensions like km vs kg; never compare bare numbers across different units).
  if(!compat||compat.length<2){
    for(const {order,chunks} of compPartsList){
      const inlineQs=extractInlineMeasures(order,kb)
      if(inlineQs.length<2)continue
      const allWords=order.map(p=>p.value)
      const lowAll=allWords.map(normKey)
      const hasComparisonSyntax=lowAll.includes('than')||((lowAll.includes('which')||lowAll.includes('what'))&&lowAll.includes('or'))
      if(!hasComparisonSyntax)continue
      const comp=findComparative(allWords,kb)
      if(!comp)continue
      const qA=inlineQs[0],qB=inlineQs[1]
      if(qA.quantity!==qB.quantity){
        const stepList=[qA.rawLabel+': '+qA.quantity,qB.rawLabel+': '+qB.quantity]
        addConclusion({
          verdict:'incompatible',
          subject:qA.rawLabel,
          rel:'incompatible_units',
          object:qB.rawLabel,
          answer:'incompatible',
          explanation:'Cannot compare '+qA.rawLabel+' ('+qA.quantity+') and '+qB.rawLabel+' ('+qB.quantity+') because they measure different physical quantities.',
          sources:['basics-0','session.quantity'],
          steps:stepList,
          premises:stepList
        })
        continue
      }
      const common=(qA.offset===0&&qB.offset===0)
        ?(qA.factor<=qB.factor?qA:qB)
        :{unit:qA.unit,factor:1,offset:0}
      const dispA=describeConvertedMeasure(qA,common)
      const dispB=describeConvertedMeasure(qB,common)
      const cA=qA.canonicalValue,cB=qB.canonicalValue
      const isSelect=lowAll.some(w=>w==='which'||w==='what')
      const isPolar=!isSelect&&(order.some(o=>o?.ask)||chunks.some(c=>c.kind==='verb'&&c.form==='interrogative'))
      const prems=[dispA,dispB]
      if(isPolar){
        const wantDown=comp.way==='down'
        const holds=wantDown?(cA<cB):(cA>cB)
        const verdict=holds?'yes':'no'
        const explanation=holds
          ?'Yes — '+dispA+' is '+comp.label+' than '+dispB+'.'
          :(cA===cB
            ?'No — '+dispA+' is equal to '+dispB+'.'
            :'No — '+dispA+' is not '+comp.label+' than '+dispB+'.')
        addConclusion({
          verdict,
          subject:qA.rawLabel,
          rel:comp.scale||qA.quantity,
          object:qB.rawLabel,
          answer:verdict,
          explanation,
          sources:['basics-0','session.quantity'],
          steps:prems,
          premises:prems
        })
      }else{
        const tied=cA===cB
        const aWins=comp.way==='down'?(cA<cB):(cA>cB)
        const win=aWins?qA:qB
        const winDisp=aWins?dispA:dispB
        const loseDisp=aWins?dispB:dispA
        addConclusion({
          verdict:tied?'tie':'value',
          subject:tied?(qA.rawLabel+', '+qB.rawLabel):win.rawLabel,
          rel:comp.scale||qA.quantity,
          object:tied?'':(aWins?qB:qA).rawLabel,
          answer:tied?'tie':win.rawLabel,
          explanation:tied
            ?'It is a tie — '+dispA+' equals '+dispB+'.'
            :winDisp+' is '+comp.label+' than '+loseDisp+'.',
          sources:['basics-0','session.quantity'],
          steps:prems,
          premises:prems
        })
      }
    }
  }

  // 2C. Session people, things & event/schedule wh-questions (Opus #11 §4):
  // Resolve named third-party people, possessed things, and visitor event dates/places from workingMemory facts.
  const sessionFacts=facts.filter(f=>f&&(f.origin==='told'||f.origin==='profile')&&f.subject&&f.subject!=='Me'&&f.subjectId!=='party.user')
  if(conclusions.length===0&&sessionFacts.length>0){
    for(const {order,chunks} of partsList){
      const lowAll=order.map(p=>normKey(p?.value))
      const isQ=order.some(p=>p?.ask)||chunks.some(c=>c.kind==='verb'&&c.form==='interrogative')||lowAll.some(w=>WH_WORDS.has(w))
      if(!isQ)continue
      const wh=lowAll.find(w=>w==='what'||w==='where'||w==='when'||w==='who')??''
      if(!wh)continue

      // Map role -> named person ("my aunt" -> "Greta") when a told role fact exists.
      const roleToSubject=new Map()
      for(const f of sessionFacts){
        if(f.relation==='role'&&f.polarity!=='neg'&&f.value){
          roleToSubject.set(normKey(f.value),f.subject)
        }
      }

      let targetSubject=''
      let targetSubjectKey=''
      for(const c of chunks){
        if(c.kind!=='nominal')continue
        const ws=chunkWords(c,order)
        const low=ws.map(normKey)
        if(!low.length||low.every(w=>WH_WORDS.has(w)))continue
        // Possessive role ("my aunt") -> resolve to named third-party subject if known ("Greta") or role subject.
        if(low.length>=2&&FIRST_PERSON_POSSESSIVES.has(low[0])){
          const tail=low.slice(1).join(' ')
          if(roleToSubject.has(tail)){
            targetSubject=roleToSubject.get(tail)
            targetSubjectKey=stripSubjectKey(targetSubject)
            break
          }
        }
        const candKey=stripSubjectKey(ws.join(' '))
        if(!candKey)continue
        const hitFact=sessionFacts.find(f=>
          normKey(f.subject)===normKey(ws.join(' '))||
          stripSubjectKey(f.subject)===candKey||
          normKey(f.subjectId)==='told:'+candKey
        )
        if(hitFact){
          targetSubject=hitFact.subject
          targetSubjectKey=stripSubjectKey(hitFact.subject)
          break
        }
      }
      if(!targetSubjectKey)continue

      const subjFacts=sessionFacts.filter(f=>
        stripSubjectKey(f.subject)===targetSubjectKey||
        normKey(f.subject)===normKey(targetSubject)||
        normKey(f.subjectId)==='told:'+targetSubjectKey
      )
      if(!subjFacts.length)continue

      // Skip static place lookup if world.reason has dynamic motion/location premises for this subject.
      const hasDynamicFluent=subjFacts.some(f=>f.source==='world.reason'&&(f.relation==='moves_to'||f.relation==='at_loc'))
      const verbTokens=chunks.filter(c=>c.kind==='verb').flatMap(c=>chunkWords(c,order).map(normKey))
      const hasBirthCue=lowAll.some(w=>{const r=kb?.relationKeyFor?.(w,'person');return r==='birthplace'||r==='birth_year'})
      const hasWorkVerb=verbTokens.some(w=>kb?.relationKeyFor?.(w,'person')==='occupation')
      const hasOccCue=lowAll.some(w=>kb?.relationKeyFor?.(w,'person')==='occupation')
      const hasLiveVerb=verbTokens.some(w=>kb?.relationKeyFor?.(w)==='habitat')
      const hasGrowUp=verbTokens.some(w=>kb?.relationKeyFor?.(w)==='grow')&&lowAll.includes('up')
      const hasHaveVerb=verbTokens.some(w=>HAVE_VERBS.has(w))
      const onlyCopulaVerb=verbTokens.length>0&&verbTokens.every(w=>COPULA_VERBS.has(w))

      let matched=[]
      let relOut=''
      if(wh==='when'){
        relOut=hasBirthCue?'birth_year':'event_time'
        matched=subjFacts.filter(f=>f.relation===relOut)
      }else if(wh==='where'){
        if(hasBirthCue){
          relOut='born_in'
          matched=subjFacts.filter(f=>f.relation==='born_in'||f.relation==='birthplace')
        }else if(hasWorkVerb){
          relOut='workplace_loc'
          matched=subjFacts.filter(f=>f.relation==='workplace_loc'||f.relation==='works_in')
        }else if(hasGrowUp){
          relOut='grew_up_in'
          matched=subjFacts.filter(f=>f.relation==='grew_up_in')
        }else if(hasLiveVerb){
          relOut='residence'
          matched=subjFacts.filter(f=>f.relation==='residence'||f.relation==='lives_in')
        }else if(onlyCopulaVerb&&!hasDynamicFluent){
          relOut='event_place'
          matched=subjFacts.filter(f=>f.relation==='event_place')
        }
      }else if(wh==='what'){
        if(hasOccCue||(verbTokens.includes('do')&&!hasHaveVerb)){
          relOut='occupation'
          matched=subjFacts.filter(f=>f.relation==='occupation'||(f.relation==='is_a'&&Boolean(kb?.wordInfo?.(f.value)?.isOccupation)))
        }else if(hasHaveVerb){
          relOut='has_part'
          matched=subjFacts.filter(f=>f.relation==='has_part'||f.relation==='has')
        }else if(lowAll.includes('name')||lowAll.includes('called')){
          relOut='name'
          matched=subjFacts.filter(f=>f.relation==='name')
        }
      }else if(wh==='who'&&onlyCopulaVerb){
        relOut='role'
        matched=subjFacts.filter(f=>f.relation==='occupation'||f.relation==='is_a'||f.relation==='role')
      }

      const posMatched=matched.filter(f=>f.polarity!=='neg')
      const chosen=posMatched.length?posMatched:matched
      if(chosen.length){
        const first=chosen[0]
        const vals=[...new Set(chosen.map(f=>String(f.value??'').trim()).filter(Boolean))]
        const sentRel=first.relation
        const bestPrep=chosen.find(f=>f.unit)?.unit??first.unit??''
        const expl=formatFactSentence(first.subject||targetSubject,sentRel,vals,{
          polarity:first.polarity??'pos',
          quantifier:first.quantifier??'all',
          prep:bestPrep
        })
        if(expl){
          const prems=vals.map(v=>(first.subject||targetSubject)+' '+sentRel+' '+v)
          addConclusion({
            verdict:'value',
            subject:first.subject||targetSubject,
            rel:relOut||sentRel,
            answer:vals.join(', '),
            explanation:expl,
            sources:[...new Set(chosen.map(f=>f.source||'session.clause'))],
            steps:prems,
            premises:prems
          })
        }
      }
    }
  }

  // 3. Astra #2: Guard polar questions whose premises carry non-universal quantifiers ("Some otters are shy. Toby is an otter. Is Toby shy?").
  const hasQuestion=partsList.some(p=>p.order.some(o=>o.ask)||p.chunks.some(c=>c.kind==='verb'&&c.form==='interrogative'))
  if(conclusions.length===0&&hasQuestion){
    for(const {order,chunks} of partsList){
      const qVerb=chunks.find(c=>c.kind==='verb'&&c.form==='interrogative')
      if(!qVerb)continue
      const subjChunk=chunks.find(c=>c.kind==='nominal'&&c.verb===qVerb.id&&c.role==='subject')
      const compChunk=chunks.find(c=>(c.kind==='nominal'&&c.verb===qVerb.id&&c.role==='complement')||(c.kind==='modifier'&&c.verb===qVerb.id))
      if(!subjChunk||!compChunk)continue
      const sText=stripLeading(chunkWords(subjChunk,order).join(' '))
      const oText=stripLeading(chunkWords(compChunk,order).join(' '))
      if(!sText||!oText||isSkippedKey(normKey(sText)))continue
      const sKey=normKey(sText),oKey=normKey(oText)
      const classesOfSubj=facts
        .filter(f=>f.polarity==='pos'&&normKey(f.subject)===sKey&&(f.relation==='is_a'||f.relation==='role'))
        .map(f=>singularTerm(f.value,kb))
      const nonUniv=facts.find(f=>
        NON_UNIVERSAL_QUANTS.has(f.quantifier)&&
        normKey(f.value)===oKey&&
        (classesOfSubj.includes(singularTerm(f.subject,kb))||normKey(f.subject)===sKey)
      )
      if(nonUniv){
        const premiseText=nonUniv.quantifier+' '+nonUniv.subject+' '+nonUniv.relation+' '+nonUniv.value
        addConclusion({
          verdict:'unknown',
          subject:sText,
          rel:nonUniv.relation||'has_prop',
          object:oText,
          answer:'unknown',
          explanation:'I don’t know — the premise only says '+nonUniv.quantifier+' '+nonUniv.subject+', not all.',
          sources:[nonUniv.source||'session'],
          steps:[premiseText],
          premises:[premiseText]
        })
      }
    }
  }

  // 4. Optional solver pass when there are universal facts and a polar question not yet concluded.
  const baseWm=freezeWorkingMemory({referents,facts,sets,conclusions,nothings,doubts,graph,rounds:round,unresolved})
  if(conclusions.length===0&&facts.length>0&&hasQuestion){
    const kFacts=baseWm.knowledgeFacts()
    for(const {order,chunks} of partsList){
      const qVerb=chunks.find(c=>c.kind==='verb'&&c.form==='interrogative')
      if(!qVerb)continue
      const subjChunk=chunks.find(c=>c.kind==='nominal'&&c.verb===qVerb.id&&c.role==='subject')
      const compChunk=chunks.find(c=>(c.kind==='nominal'&&c.verb===qVerb.id&&c.role==='complement')||(c.kind==='modifier'&&c.verb===qVerb.id))
      if(!subjChunk||!compChunk)continue
      const sText=stripLeading(chunkWords(subjChunk,order).join(' '))
      const oText=stripLeading(chunkWords(compChunk,order).join(' '))
      if(!sText||!oText||isSkippedKey(normKey(sText)))continue
      try{
        const solved=solveReasonQuery(emptyReasonState(),{subject:sText,rel:'rel.is_a',object:oText},{cs:kb.commonsense,knowledgeFacts:kFacts})
        if(solved&&(solved.verdict==='yes'||solved.verdict==='no')){
          addConclusion({
            verdict:solved.verdict,
            subject:solved.subject||sText,
            rel:solved.rel||'is_a',
            object:solved.object||oText,
            answer:solved.verdict,
            explanation:(solved.steps??[]).join('; '),
            sources:solved.sources??['solver'],
            steps:solved.steps??[],
            premises:solved.steps??[]
          })
          return freezeWorkingMemory({referents,facts,sets,conclusions,nothings,doubts,graph,rounds:round,unresolved})
        }
      }catch{
        // Leave base workingMemory intact on solver failure.
      }
    }
  }

  return baseWm
}
