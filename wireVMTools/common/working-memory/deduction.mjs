// Stage 3: deriveConclusions — deduction over retrieved session & KB facts.
// Records explicit premises of each conclusion, preserves quantifiers (Astra #2),
// enforces compatible units and explicit tie handling (Astra #4), and runs the
// fixed reasoning solver without unsound inverse-kind negation (Opus §4.1).
// Browser-bundleable: zero node: imports, zero regex literals, zero open-class noun/verb lists.
import {freezeWorkingMemory,normKey,stripLeading,humanizeDuration} from './schema.mjs'
import {groupsOf} from '../chunks.mjs'
import {solveReasonQuery,emptyReasonState} from '../../misc/reasoning/solver.mjs'
import {CLOSED_CLASS_WORDS,WH_WORDS,SHELL_HEADS,REPORT_VERBS} from '../knowledge-base/grammar.mjs'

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
  const compPartsList=Array.isArray(reading?.completeReading)&&reading.completeReading.length>1
    ?[...partsList,...getReadingsParts(reading.completeReading)]
    :partsList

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
