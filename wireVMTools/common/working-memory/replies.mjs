// Shared workingMemory reply/lookup helpers (cognitive architecture §4).
// Moved out of wireVMTools/diagram/grounded-step2.mjs so wireVMTools/common/dialog.mjs
// has ZERO imports from wireVMTools/diagram/.
// Browser-bundleable: zero node: imports, zero regex literals.
import {normKey,GRAPHIC_RELATIONS,humanizeRelation} from './schema.mjs'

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

export function formatFactSentence(subject,relation,values){
  const vals=values.filter(Boolean)
  if(!vals.length)return ''
  const s=capFirst(subject)
  const rel=normKey(relation).replaceAll(' ','_')
  if(rel==='birthplace'||rel==='born_in')return s+' was born in '+vals.join(', ')+'.'
  if(rel==='birth_year')return s+' was born in '+vals.join(', ')+'.'
  if(rel==='capital')return 'The capital of '+s+' is '+vals.join(', ')+'.'
  if(rel==='country')return s+' is in '+vals.join(', ')+'.'
  if(rel==='continent')return s+' is in '+vals.join(', ')+'.'
  if(rel==='population')return 'The population of '+s+' is '+vals.join(', ')+'.'
  if(rel==='area')return 'The area of '+s+' is '+vals.join(', ')+'.'
  if(rel==='occupation')return s+' works as '+vals.join(', ')+'.'
  if(rel==='works_in'||rel==='workplace_loc')return s+' works in '+vals.join(', ')+'.'
  if(rel==='lives_in'||rel==='residence')return s+' lives in '+vals.join(', ')+'.'
  if(rel==='grew_up_in')return s+' grew up in '+vals.join(', ')+'.'
  if(rel==='habitat')return s+' lives in '+vals.join(', ')+'.'
  if(rel==='eats')return s+' eats '+vals.join(', ')+'.'
  if(rel==='is_a'||rel==='role')return s+' is '+vals.join(', ')+'.'
  return s+' ('+humanizeRelation(rel)+'): '+vals.join(', ')+'.'
}

export function groundedReply(wm){
  if(!wm)return null
  const conclusions=Array.isArray(wm.conclusions)?wm.conclusions:[]
  const decided=conclusions.find(c=>c&&c.verdict!=='unknown'&&(c.explanation||c.answer))??
    conclusions.find(c=>c&&(c.explanation||c.answer))
  if(decided){
    const body=String(decided.explanation||decided.answer).trim()
    if(body)return {kind:'conclusion',reply:body,item:decided}
  }
  const nothings=Array.isArray(wm.nothings)?wm.nothings:[]
  const miss=nothings.find(n=>n&&typeof n.detail==='string'&&n.detail.trim())
  if(miss)return {kind:'nothing',reply:miss.detail.trim(),item:miss}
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

// Astra Review #8: filter graphic board properties out of kb.other and group values by relation.
// Opus Review #8 §4.3: answer ONLY the queried relation in full sentence form.
export function lookupInferredKnowledge(wm,term,fieldName){
  if(!wm||typeof term!=='string'||!term.trim())return null
  const key=fold(term)
  const relKey=stripNs(fieldName).replaceAll(' ','_')
  const isBroad=!relKey||relKey==='other'
  if(isBroad){
    const conc=(Array.isArray(wm.conclusions)?wm.conclusions:[]).find(c=>
      c&&c.verdict!=='unknown'&&fold(c?.subject)===key&&(c.explanation||c.answer))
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
    const subjMatch=fold(f?.subject)===key||fold(f?.subjectId)===key
    if(!subjMatch)return false
    const rel=stripNs(f?.relation).replaceAll(' ','_')
    // Never leak graphic board properties (shape, colour, background, size, style) into kb.other.
    if(GRAPHIC_RELATIONS.has(rel))return false
    if(isBroad)return f?.origin!=='board'
    return rel===relKey
  })
  if(facts.length){
    const citations=[...new Set(facts.map(f=>String(f.source??f.origin??'').trim()).filter(Boolean))]
    if(!isBroad){
      const values=[...new Set(facts.map(f=>String(f.value??'').trim()).filter(Boolean))]
      if(values.length){
        const sentence=formatFactSentence(facts[0].subject||term,relKey,values)
          ||(stripTrailingDots(capFirst(values.join(', ')))+'.')
        return {
          kind:'facts',
          matched:facts[0].subject||term,
          values,
          citations,
          body:sentence,
          facts
        }
      }
    }else{
      const byRel=new Map()
      for(const f of facts){
        const rel=stripNs(f?.relation).replaceAll(' ','_')
        const val=String(f?.value??'').trim()
        if(!rel||!val)continue
        if(!byRel.has(rel))byRel.set(rel,[])
        const list=byRel.get(rel)
        if(!list.includes(val))list.push(val)
      }
      if(byRel.size){
        const allValues=[...new Set([...byRel.values()].flat())]
        const parts=[...byRel.entries()].map(([rel,vals])=>humanizeRelation(rel)+': '+vals.join(', '))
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
  const relKey=stripNs(fieldName).replaceAll(' ','_')
  const facts=(Array.isArray(wm.facts)?wm.facts:[]).filter(f=>{
    const sMatch=!key||fold(f?.subject)===key||fold(f?.subjectId)===key
    const fRel=stripNs(f?.relation).replaceAll(' ','_')
    const rMatch=!relKey||fRel===relKey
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
