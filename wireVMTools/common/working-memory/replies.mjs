// Shared workingMemory reply/lookup helpers (cognitive architecture §4).
// Moved out of wireVMTools/diagram/grounded-step2.mjs so wireVMTools/common/dialog.mjs
// has ZERO imports from wireVMTools/diagram/.
// Browser-bundleable: zero node: imports, zero regex literals.
import {normKey,stripSubjectKey,GRAPHIC_RELATIONS,humanizeRelation} from './schema.mjs'

const fold=v=>String(v??'').trim().toLowerCase()
const capFirst=v=>{const t=String(v??'').trim();return t?t[0].toUpperCase()+t.slice(1):''}
const stripPrefix=(v,p)=>v.startsWith(p)?v.slice(p.length):v
const stripTrailingDots=v=>{let i=v.length;while(i>0&&v[i-1]==='.')i--;return v.slice(0,i)}
const stripNs=v=>stripPrefix(stripPrefix(String(v??'').trim().toLowerCase(),'kb.'),'field.')

export function sourcePhrase(src){
  if(src==='public')return 'from my records'
  if(src==='board')return 'from the drawing'
  if(src==='told')return 'from what you told me'
  if(src==='profile')return 'from your profile'
  if(src==='commonsense')return 'from commonsense'
  return src?'from '+src:''
}

function spanHit(wm,spanLabel){
  if(!wm||typeof wm.forSpan!=='function')return null
  if(typeof spanLabel!=='string'||!spanLabel.trim())return null
  return wm.forSpan(spanLabel)??null
}

function withIndefArticle(val,art){
  const v=String(val??'').trim()
  if(!v)return ''
  if(art==='a'||art==='an')return art+' '+v
  return v
}

export function formatFactSentence(subject,relation,values,{polarity='pos',quantifier='all',prep=''}={}){
  const vals=values.filter(Boolean)
  if(!vals.length)return ''
  const s=capFirst(subject)
  const rel=normKey(relation).replaceAll(' ','_')
  const isNeg=polarity==='neg'
  const qPrefix=quantifier&&quantifier!=='all'&&quantifier!=='no'?capFirst(quantifier)+' ':''
  if(rel==='previous_label')return '“'+subject+'” was called “'+vals[0]+'” before.'
  if(rel==='deleted')return 'You deleted '+vals.map(v=>'“'+v+'”').join(', ')+'.'
  if(rel==='event_time'){
    const p=prep?prep+' ':''
    return s+(isNeg?' is not ':' is ')+p+vals.join(', ')+'.'
  }
  if(rel==='event_place'){
    const p=prep?prep+' ':'in '
    return s+(isNeg?' is not ':' is ')+p+vals.join(', ')+'.'
  }
  if(rel==='has_part'||rel==='has'){
    const formattedVals=vals.map((v,idx)=>idx===0?withIndefArticle(v,prep):v)
    return s+(isNeg?' does not have ':' has ')+formattedVals.join(', ')+'.'
  }
  if(rel==='can'||rel==='capable_of'){
    const verb=isNeg?'cannot':'can'
    return qPrefix+(qPrefix?fold(subject):s)+' '+verb+' '+vals.join(', ')+'.'
  }
  if(rel==='birthplace'||rel==='born_in')return s+(isNeg?' was not born in ':' was born in ')+vals.join(', ')+'.'
  if(rel==='birth_year')return s+(isNeg?' was not born in ':' was born in ')+vals.join(', ')+'.'
  if(rel==='capital')return 'The capital of '+s+' is '+(isNeg?'not ':'')+vals.join(', ')+'.'
  if(rel==='country')return s+(isNeg?' is not in ':' is in ')+vals.join(', ')+'.'
  if(rel==='continent')return s+(isNeg?' is not in ':' is in ')+vals.join(', ')+'.'
  if(rel==='population')return 'The population of '+s+' is '+vals.join(', ')+'.'
  if(rel==='area')return 'The area of '+s+' is '+vals.join(', ')+'.'
  if(rel==='occupation')return s+(isNeg?' does not work as ':' works as ')+vals.map((v,idx)=>idx===0?withIndefArticle(v,prep):v).join(', ')+'.'
  if(rel==='works_in'||rel==='workplace_loc')return s+(isNeg?' does not work in ':' works in ')+vals.join(', ')+'.'
  if(rel==='lives_in'||rel==='residence')return s+(isNeg?' does not live in ':' lives in ')+vals.join(', ')+'.'
  if(rel==='grew_up_in')return s+(isNeg?' did not grow up in ':' grew up in ')+vals.join(', ')+'.'
  if(rel==='habitat')return qPrefix+(qPrefix?fold(subject):s)+(isNeg?' does not live in ':' lives in ')+vals.join(', ')+'.'
  if(rel==='eats')return qPrefix+(qPrefix?fold(subject):s)+(isNeg?' does not eat ':' eats ')+vals.join(', ')+'.'
  if(rel==='is_a'||rel==='role'){
    const formattedVals=vals.map((v,idx)=>idx===0&&!qPrefix?withIndefArticle(v,prep):v)
    return qPrefix+(qPrefix?fold(subject):s)+(isNeg?' is not ':' is ')+formattedVals.join(', ')+'.'
  }
  const label=isNeg?'not '+humanizeRelation(rel):humanizeRelation(rel)
  return s+' ('+label+'): '+vals.join(', ')+'.'
}

function joinNatural(items){
  const list=items.filter(Boolean)
  if(list.length<=1)return list[0]??''
  if(list.length===2)return list[0]+' and '+list[1]
  return list.slice(0,-1).join(', ')+' and '+list.at(-1)
}

export function formatSetSentence(s){
  if(!s||!Array.isArray(s.items)||!s.items.length)return ''
  const items=s.items.filter(Boolean)
  if(!items.length)return ''
  if(s.kind==='board.node'){
    const quoted=items.map(x=>'“'+x+'”')
    const joined=joinNatural(quoted)
    const plural=items.length>1
    const isNeg=s.polarity==='neg'
    const val=String(s.value??'').trim()
    if(s.op==='rank'){
      return (s.summary?stripTrailingDots(s.summary):joined)+'.'
    }
    if(s.relation==='is_a'&&val){
      const valPlural=plural&&!val.endsWith('s')?val+'s':val
      const cop=plural?(isNeg?' are not ':' are '):(isNeg?' is not a ':' is a ')
      return joined+cop+(plural?valPlural:val)+' on the drawing.'
    }
    if(s.relation==='habitat'&&val){
      const verb=plural?(isNeg?' do not live in ':' live in '):(isNeg?' does not live in ':' lives in ')
      return joined+verb+val+'.'
    }
    if(s.relation==='can'&&val){
      return joined+(isNeg?' cannot ':' can ')+val+'.'
    }
    if(s.relation==='eats'&&val){
      const verb=plural?(isNeg?' do not eat ':' eat '):(isNeg?' does not eat ':' eats ')
      return joined+verb+val+'.'
    }
    return 'Matching on the drawing: '+joined+'.'
  }
  if(s.op==='count'){
    return 'There are '+items.length+' '+s.kind+(items.length===1?'':'s')+'.'
  }
  return joinNatural(items)+'.'
}

export function surfaceWorkingMemoryCover(wm){
  if(!wm)return null
  const conclusions=Array.isArray(wm.conclusions)?wm.conclusions:[]
  const decided=conclusions.find(c=>c&&c.verdict!=='unknown'&&(c.explanation||c.answer))
  if(decided){
    const body=String(decided.explanation||decided.answer).trim()
    if(body){
      return {
        kind:'conclusion',
        body,
        citations:[...new Set((decided.sources??[]).filter(Boolean))],
        item:decided
      }
    }
  }
  const nothings=Array.isArray(wm.nothings)?wm.nothings:[]
  const miss=nothings.find(n=>n&&typeof n.detail==='string'&&n.detail.trim())
  if(miss){
    return {
      kind:'nothing',
      body:miss.detail.trim(),
      citations:miss.source?[miss.source]:[],
      item:miss
    }
  }
  const sets=Array.isArray(wm.sets)?wm.sets:[]
  const matchedSet=sets.find(s=>s&&Array.isArray(s.items)&&s.items.length>0&&(s.kind==='board.node'||s.origin==='public'))
  if(matchedSet){
    const body=formatSetSentence(matchedSet)
    if(body){
      return {
        kind:'set',
        body,
        citations:matchedSet.source?[matchedSet.source]:[],
        item:matchedSet
      }
    }
  }
  return null
}

export function groundedReply(wm){
  if(!wm)return null
  const cover=surfaceWorkingMemoryCover(wm)
  if(cover){
    return {kind:cover.kind,reply:cover.body,item:cover.item}
  }
  const conclusions=Array.isArray(wm.conclusions)?wm.conclusions:[]
  const fallbackConc=conclusions.find(c=>c&&(c.explanation||c.answer))
  if(fallbackConc){
    const body=String(fallbackConc.explanation||fallbackConc.answer).trim()
    if(body)return {kind:'conclusion',reply:body,item:fallbackConc}
  }
  const doubts=Array.isArray(wm.doubts)?wm.doubts:[]
  const doubt=doubts.find(d=>d&&Array.isArray(d.candidates)&&d.candidates.length>1)
  if(doubt){
    const label=doubt.spanLabel?'“'+doubt.spanLabel+'”':'that'
    const tail=doubt.reason?' ('+doubt.reason+')':''
    return {
      kind:'doubt',
      reply:'I’m not sure about '+label+' — did you mean '+doubt.candidates.join(' or ')+'?'+tail,
      item:doubt
    }
  }
  return null
}

function extractNumbers(raw){
  const s=String(raw??'').replaceAll(',','')
  const out=[]
  let cur=''
  for(let i=0;i<s.length;i++){
    const ch=s[i]
    const isDigit=ch>='0'&&ch<='9'
    if(isDigit||(ch==='.'&&cur.length&&!cur.includes('.')))cur+=ch
    else if(cur){const n=Number(cur);if(Number.isFinite(n))out.push(n);cur=''}
  }
  if(cur){const n=Number(cur);if(Number.isFinite(n))out.push(n)}
  return out
}

// Opus Review #9 §4a: consult verified workingMemory conclusions/sets when an answering tool runs.
// Preserves AGENTS.md integrity: the smallBrain already chose the answering tool; this resolves its
// value from prepared workingMemory with full citation/provenance.
export function matchWorkingMemoryAnswer(wm,{toolType='',call=null,calls=null,operandTexts=null,queryTerm='',fieldName='',verdict=null}={}){
  if(!wm)return null
  const concs=Array.isArray(wm.conclusions)?wm.conclusions:[]
  const sets=Array.isArray(wm.sets)?wm.sets:[]
  const nothings=Array.isArray(wm.nothings)?wm.nothings:[]
  const activeCalls=Array.isArray(calls)?calls:(call?[call]:[])
  const hasTool=t=>toolType===t||activeCalls.some(c=>c?.type===t)
  const relKey=stripNs(fieldName).replaceAll(' ','_')

  // 1. tool.reason-calc: prefer verified unit-aware/duration comparison conclusions matching operands.
  if(hasTool('tool.reason-calc')){
    const calcConc=concs.find(c=>
      c&&(c.verdict==='value'||c.verdict==='tie'||c.verdict==='yes'||c.verdict==='no'||c.verdict==='incompatible')&&
      (c.sources??[]).some(s=>s==='session.quantity'||s==='session.duration'||s==='basics-0')
    )
    if(calcConc){
      const body=String(calcConc.explanation||calcConc.answer||'').trim()
      if(body){
        const opNums=(operandTexts??[]).flatMap(extractNumbers)
        const premText=[...(calcConc.premises??calcConc.steps??[]),body].join(' ')
        const premNums=extractNumbers(premText)
        const matchOk=!opNums.length||opNums.some(n=>premNums.includes(n))
        if(matchOk){
          return {
            kind:'conclusion',
            body,
            citations:[...new Set((calcConc.sources??[]).filter(Boolean))],
            item:calcConc
          }
        }
      }
    }
  }

  // 2. Unmatched/inapplicable scope place in workingMemory (e.g. "seas of Switzerland") -> never ignore!
  if(hasTool('tool.knowledge-find')||hasTool('tool.knowledge-get')||hasTool('tool.reason-query')||hasTool('tool.reason-render')||hasTool('tool.frame-lookup')){
    const qLow=fold(queryTerm)
    const scopedMiss=nothings.find(n=>
      n&&(n.reason==='no-records'||n.reason==='scope-not-applicable')&&n.detail&&
      (!qLow||fold(n.spanLabel).includes(qLow)||fold(n.detail).includes(qLow))
    )
    if(scopedMiss&&(hasTool('tool.knowledge-find')||hasTool('tool.knowledge-get'))){
      return {
        kind:'nothing',
        body:scopedMiss.detail.trim(),
        citations:scopedMiss.source?[scopedMiss.source]:[],
        item:scopedMiss
      }
    }

    // 3. History conclusions (previous_label / deleted) always answer rename/deletion questions.
    const histConc=concs.find(c=>
      c&&c.verdict!=='unknown'&&(c.rel==='previous_label'||c.rel==='deleted')&&
      (c.explanation||c.answer)
    )
    if(histConc){
      return {
        kind:'conclusion',
        body:String(histConc.explanation||histConc.answer).trim(),
        citations:[...new Set((histConc.sources??[]).filter(Boolean))],
        item:histConc
      }
    }

    // 4. Ranked/counted/found public sets (e.g. "two biggest islands of Greece", "three longest rivers in Africa").
    const rankedSet=sets.find(s=>s&&(s.op==='rank'||s.op==='count'||s.op==='find')&&s.origin==='public'&&Array.isArray(s.items)&&s.items.length>0)
    if(rankedSet){
      const names=rankedSet.items
      const matchScope=!qLow||fold(rankedSet.spanLabel).includes(qLow)||fold(rankedSet.kind)===qLow||names.some(n=>fold(n)===qLow)
      if(matchScope){
        const body=formatSetSentence(rankedSet)
        return {
          kind:'set',
          body,
          citations:rankedSet.source?[rankedSet.source]:[],
          item:rankedSet
        }
      }
    }

    // 5. Verified board keep/question conclusions or sets (e.g. "Which of these are birds?", "Group the birds.", "Which one is not a musical instrument?").
    const boardConc=concs.find(c=>
      c&&c.verdict!=='unknown'&&(c.explanation||c.answer)&&
      ((c.steps??[]).length>0&&sets.some(s=>s.kind==='board.node'))
    )
    if(boardConc&&(verdict?.verdict==='unknown'||!relKey||relKey==='other'||relKey===stripNs(boardConc.rel))){
      return {
        kind:'conclusion',
        body:String(boardConc.explanation||boardConc.answer).trim(),
        citations:[...new Set((boardConc.sources??[]).filter(Boolean))],
        item:boardConc
      }
    }
    const boardSet=sets.find(s=>s&&s.kind==='board.node'&&Array.isArray(s.items)&&s.items.length>0)
    if(boardSet&&(verdict?.verdict==='unknown'||!relKey||relKey==='other'||relKey===stripNs(boardSet.relation))){
      const body=formatSetSentence(boardSet)
      if(body){
        return {
          kind:'set',
          body,
          citations:boardSet.source?[boardSet.source]:[],
          item:boardSet,
          boardSet:true
        }
      }
    }

    // 6. Verified session (told/profile) or birthplace / birth_year / country / biography / duration / quantity conclusions
    // Session conclusions about named visitor people, things, or events always answer questions about that subject.
    const isSessionSource=s=>s==='session.clause'||s==='world.journal'||s==='world.reason'||s==='told'||s==='profile'
    const verifiedConc=concs.find(c=>c&&c.verdict!=='unknown'&&(c.explanation||c.answer))
    const isSessionConc=Boolean(verifiedConc&&(verifiedConc.sources??[]).some(isSessionSource)&&
      (!qLow||stripSubjectKey(verifiedConc.subject)===stripSubjectKey(qLow)||fold(verifiedConc.subject)===qLow))
    if(verifiedConc&&(isSessionConc||verdict?.verdict==='unknown'||relKey==='other'||(relKey&&stripNs(verifiedConc.rel)===relKey))){
      const rawExpl=String(verifiedConc.explanation??'').trim()
      const fullSent=(!rawExpl||rawExpl.toLowerCase()===String(verifiedConc.answer??'').trim().toLowerCase()||rawExpl.toLowerCase()===String(verifiedConc.answer??'').trim().toLowerCase()+'.')&&verifiedConc.subject&&verifiedConc.rel&&verifiedConc.answer
        ?formatFactSentence(verifiedConc.subject,verifiedConc.rel,[String(verifiedConc.answer)])
        :''
      return {
        kind:'conclusion',
        body:fullSent||String(verifiedConc.explanation||verifiedConc.answer).trim(),
        citations:[...new Set((verifiedConc.sources??[]).filter(Boolean))],
        item:verifiedConc
      }
    }
  }
  return null
}

// Astra Review #8: filter graphic board properties out of kb.other and group values by relation.
// Astra Review #9: separate negative polarity from positive facts and preserve quantifiers.
// Opus Review #8 §4.3: answer ONLY the queried relation in full sentence form.
export function lookupInferredKnowledge(wm,term,fieldName){
  if(!wm||typeof term!=='string'||!term.trim())return null
  const key=fold(term)
  const sKey=stripSubjectKey(term)
  const relKey=stripNs(fieldName).replaceAll(' ','_')
  const isBroad=!relKey||relKey==='other'
  if(isBroad){
    const conc=(Array.isArray(wm.conclusions)?wm.conclusions:[]).find(c=>
      c&&c.verdict!=='unknown'&&(fold(c?.subject)===key||(sKey&&stripSubjectKey(c?.subject)===sKey)||c.rel==='previous_label'||c.rel==='deleted')&&(c.explanation||c.answer))
    if(conc){
      const body=String(conc.explanation||conc.answer||'').trim()
      if(body){
        return {
          kind:'conclusion',
          matched:conc.subject||term,
          values:[String(conc.answer??body)],
          citations:[...new Set((conc.sources??[]).filter(Boolean))],
          body
        }
      }
    }
  }
  const facts=(Array.isArray(wm.facts)?wm.facts:[]).filter(f=>{
    const subjMatch=fold(f?.subject)===key||fold(f?.subjectId)===key||(sKey&&stripSubjectKey(f?.subject)===sKey)
    if(!subjMatch)return false
    const rel=stripNs(f?.relation).replaceAll(' ','_')
    // Never leak graphic board properties (shape, colour, background, size, style) into kb.other.
    if(GRAPHIC_RELATIONS.has(rel))return false
    if(isBroad)return f?.origin!=='board'
    if(relKey==='habitat'&&(f?.origin==='told'||f?.origin==='profile')&&(rel==='residence'||rel==='lives_in'||rel==='event_place'))return true
    return rel===relKey
  })
  if(facts.length){
    const citations=[...new Set(facts.map(f=>String(f.source??f.origin??'').trim()).filter(Boolean))]
    if(!isBroad){
      const posFacts=facts.filter(f=>f?.polarity!=='neg')
      const negFacts=facts.filter(f=>f?.polarity==='neg')
      const sentences=[]
      const allValues=[]
      if(posFacts.length){
        const vals=[...new Set(posFacts.map(f=>String(f.value??'').trim()).filter(Boolean))]
        allValues.push(...vals)
        const quant=posFacts.every(f=>f?.quantifier&&f.quantifier!=='all')?posFacts[0].quantifier:'all'
        const s=formatFactSentence(posFacts[0].subject||term,relKey,vals,{polarity:'pos',quantifier:quant})
          ||(stripTrailingDots(capFirst(vals.join(', ')))+'.')
        if(s)sentences.push(s)
      }
      if(negFacts.length){
        const vals=[...new Set(negFacts.map(f=>String(f.value??'').trim()).filter(Boolean))]
        allValues.push(...vals)
        const quant=negFacts.every(f=>f?.quantifier&&f.quantifier!=='all')?negFacts[0].quantifier:'all'
        const s=formatFactSentence(negFacts[0].subject||term,relKey,vals,{polarity:'neg',quantifier:quant})
          ||('Cannot '+vals.join(', ')+'.')
        if(s)sentences.push(s)
      }
      if(sentences.length){
        return {
          kind:'facts',
          matched:facts[0].subject||term,
          values:[...new Set(allValues)],
          citations,
          body:sentences.join(' '),
          facts
        }
      }
    }else{
      const byRelPol=new Map()
      for(const f of facts){
        const rel=stripNs(f?.relation).replaceAll(' ','_')
        const pol=f?.polarity==='neg'?'neg':'pos'
        const quant=f?.quantifier&&f.quantifier!=='all'?String(f.quantifier):'all'
        const val=String(f?.value??'').trim()
        if(!rel||!val)continue
        const gKey=rel+'|'+pol+'|'+quant
        if(!byRelPol.has(gKey))byRelPol.set(gKey,{rel,pol,quant,vals:[]})
        const list=byRelPol.get(gKey).vals
        if(!list.includes(val))list.push(val)
      }
      if(byRelPol.size){
        const allValues=[...new Set([...byRelPol.values()].flatMap(g=>g.vals))]
        const parts=[...byRelPol.values()].map(({rel,pol,quant,vals})=>{
          const qTag=quant!=='all'?' ('+quant+')':''
          if(rel==='can'||rel==='capable_of'){
            return (pol==='neg'?'cannot':'can')+': '+vals.join(', ')+qTag
          }
          const prefix=pol==='neg'?'not '+humanizeRelation(rel):humanizeRelation(rel)
          return prefix+': '+vals.join(', ')+qTag
        })
        return {
          kind:'facts',
          matched:facts[0].subject||term,
          values:allValues,
          citations,
          body:capFirst(facts[0].subject||term)+' — '+parts.join('; ')+'.',
          facts
        }
      }
    }
  }
  const conclusions=(Array.isArray(wm.conclusions)?wm.conclusions:[]).filter(c=>
    fold(c?.subject)===key&&(isBroad||stripNs(c?.rel).replaceAll(' ','_')===relKey))
  if(conclusions.length){
    const c=conclusions[0]
    const body=String(c.explanation||c.answer||'').trim()
    if(body){
      return {
        kind:'conclusion',
        matched:c.subject||term,
        values:[String(c.answer??body)],
        citations:[...new Set((c.sources??[]).filter(Boolean))],
        body
      }
    }
  }
  const hit=spanHit(wm,term)
  if(hit?.nothing){
    return {
      kind:'nothing',
      matched:'',
      values:[],
      citations:hit.nothing.source?[hit.nothing.source]:[],
      body:hit.nothing.detail||'I have nothing on record about “'+term+'”.'
    }
  }
  return null
}

// Astra #3: keep occupation, workplace_loc, and residence strictly distinct (never alias them together).
export function lookupInferredFrame(wm,subjectKey,fieldName){
  if(!wm)return null
  const key=fold(subjectKey)
  const sKey=stripSubjectKey(subjectKey)
  const rawRel=stripNs(fieldName).replaceAll(' ','_')
  const relKey=rawRel==='city'?'residence':rawRel==='work'?'occupation':rawRel==='hobby'?'capable_of':rawRel
  const allFacts=Array.isArray(wm.facts)?wm.facts:[]
  let roleMappedSubject=''
  if(key){
    const byIdHit=allFacts.find(f=>fold(f?.subjectId)===key&&f?.subject)
    const roleHit=allFacts.find(f=>f?.relation==='role'&&f.polarity!=='neg'&&(fold(f?.value)===key||fold(f?.subjectId)===key))
    if(byIdHit?.subject)roleMappedSubject=fold(byIdHit.subject)
    else if(roleHit?.subject)roleMappedSubject=fold(roleHit.subject)
  }
  const facts=allFacts.filter(f=>{
    const sMatch=!key||fold(f?.subject)===key||fold(f?.subjectId)===key||(sKey&&stripSubjectKey(f?.subject)===sKey)||(roleMappedSubject&&fold(f?.subject)===roleMappedSubject)
    const fRel=stripNs(f?.relation).replaceAll(' ','_')
    const rMatch=!relKey||fRel===relKey||(relKey==='occupation'&&fRel==='is_a'&&(f?.origin==='told'||f?.origin==='profile'))
    return sMatch&&rMatch
  })
  if(!facts.length)return null
  const active=facts.find(f=>f.polarity!=='neg')??facts[0]
  return {
    status:active.polarity==='neg'?'unknown':'known',
    value:String(active.value??''),
    source:active.source||active.origin||'',
    fact:active
  }
}
