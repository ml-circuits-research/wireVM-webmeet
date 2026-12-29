// Entry point for workingMemory (cognitive architecture §1–§4):
//   Reading -> Retrieval <-> Deduction (fixed-point loop up to MAX_ROUNDS) -> frozen workingMemory.
// Uses lazy per-domain loading in openKnowledgeBase so cold start loads only needed domains.
// Strictly gated on runtime?.host?.groundedContext === true.
// Cached per (reading, state) via WeakMap so every tool in the same part sees one frozen result.
import {retrieveFromSession} from './session-retrieval.mjs'
import {openKnowledgeBase} from '../knowledge-base/index.mjs'
import {retrieveFacts} from './fact-retrieval.mjs'
import {deriveConclusions} from './deduction.mjs'
import {freezeWorkingMemory} from './schema.mjs'

export {summarizeWorkingMemory,summaryWires,freezeWorkingMemory,freezeInferred} from './schema.mjs'
export {retrieveFromSession,extractLocalContext} from './session-retrieval.mjs'
export {retrieveFacts} from './fact-retrieval.mjs'
export {deriveConclusions} from './deduction.mjs'
export {groundedReply,lookupInferredKnowledge,lookupInferredFrame,matchWorkingMemoryAnswer,surfaceWorkingMemoryCover,formatSetSentence,formatFactSentence,sourcePhrase} from './replies.mjs'

const MAX_ROUNDS=3
const CACHE=new WeakMap() // WeakMap<reading, WeakMap<state, workingMemory>>

function getEntry(reading,state){
  if(!reading||typeof reading!=='object'||!state||typeof state!=='object')return undefined
  return CACHE.get(reading)?.get(state)
}

function setEntry(reading,state,value){
  if(!reading||typeof reading!=='object'||!state||typeof state!=='object')return
  let byState=CACHE.get(reading)
  if(!byState){byState=new WeakMap();CACHE.set(reading,byState)}
  byState.set(state,value)
}

function collectReadingTokens(state,reading){
  const terms=[]
  const addFrom=rd=>{
    for(const rows of (Array.isArray(rd)?rd:[])){
      for(const p of (rows?.sourceOrder??[])){
        if(p?.value)terms.push(String(p.value))
      }
    }
  }
  if(Array.isArray(state?.history)){
    for(const ex of state.history){
      if(ex?.reading)addFrom(ex.reading)
    }
  }
  for(const prior of (Array.isArray(state?.talk?.historyReadings)?state.talk.historyReadings:[]))addFrom(prior)
  addFrom(reading)
  if(Array.isArray(reading?.completeReading))addFrom(reading.completeReading)
  for(const ent of (Array.isArray(state?.world?.entities)?state.world.entities:[])){
    if(Array.isArray(ent)&&ent[2])terms.push(String(ent[2]))
  }
  for(const n of (Array.isArray(state?.scene?.objects)?state.scene.objects:[])){
    if(n?.kind==='node'&&n.label)terms.push(String(n.label))
  }
  return terms
}

function footprint(wm){
  const refs=(wm.referents??[]).map(r=>`${r.normSpan}|${r.label}|${r.entityId}|${r.kind}`).sort()
  const facts=(wm.facts??[]).map(f=>`${f.subject}|${f.relation}|${f.value}|${f.polarity}|${f.quantifier}|${f.origin}`).sort()
  const sets=(wm.sets??[]).map(s=>`${s.normSpan}|${s.op}|${s.kind}|${(s.items??[]).join(',')}|${(s.boardIds??[]).join(',')}|${s.polarity??''}`).sort()
  const concs=(wm.conclusions??[]).map(c=>`${c.verdict}|${c.subject}|${c.rel}|${c.object}|${c.answer}|${c.explanation}`).sort()
  const nothings=(wm.nothings??[]).map(n=>`${n.normSpan}|${n.reason}|${n.knownKind}|${n.detail}`).sort()
  const doubts=(wm.doubts??[]).map(d=>`${d.spanLabel}|${d.kind}|${(d.candidates??[]).join(',')}`).sort()
  const ents=(wm.graph?.entities??[]).map(e=>`${e.id}|${e.label}|${e.role}`).sort()
  const edges=(wm.graph?.edges??[]).map(e=>`${e.from}|${e.label}|${e.to}|${e.origin}`).sort()
  return JSON.stringify([refs,facts,sets,concs,nothings,doubts,ents,edges])
}

export function getCachedWorkingMemory(state,reading){
  return getEntry(reading,state)??null
}

export const getCachedGroundedContext=getCachedWorkingMemory

// Alternate Retrieval <-> Deduction until fixed point or MAX_ROUNDS.
// Record unresolved question before freezing when the round limit interrupts convergence.
export async function buildWorkingMemory(runtime,state,reading){
  if(runtime?.host?.groundedContext!==true)return null
  const hit=getEntry(reading,state)
  if(hit)return hit

  const tokens=collectReadingTokens(state,reading)
  const kb=await openKnowledgeBase(runtime,{tokens,lazy:true})
  if(typeof kb.prefetchTerms==='function'&&tokens.length){
    await kb.prefetchTerms(tokens)
  }

  let sessionCtx=retrieveFromSession(state,reading,kb)
  let wm=null
  let prevPrint=''
  let round=0
  const unresolved=[]

  while(round<MAX_ROUNDS){
    round++
    const retrieved=retrieveFacts(sessionCtx,kb,reading)
    wm=deriveConclusions(sessionCtx,retrieved,kb,reading,{round,unresolved})
    const curPrint=footprint(wm)
    if(curPrint===prevPrint)break
    prevPrint=curPrint
    // Feed newly discovered entities/facts into next round only if another pass is allowed.
    if(round<MAX_ROUNDS){
      sessionCtx={
        ...sessionCtx,
        referents:wm.referents,
        facts:wm.facts,
        doubts:wm.doubts,
        graph:{entities:[...wm.graph.entities],edges:[...wm.graph.edges]}
      }
    }else{
      const nextUnresolved=[...unresolved,{reason:'round-limit',limit:MAX_ROUNDS}]
      unresolved.push({reason:'round-limit',limit:MAX_ROUNDS})
      wm=freezeWorkingMemory({
        referents:wm.referents,
        facts:wm.facts,
        sets:wm.sets,
        conclusions:wm.conclusions,
        nothings:wm.nothings,
        doubts:wm.doubts,
        graph:wm.graph,
        rounds:round,
        unresolved:nextUnresolved
      })
    }
  }

  setEntry(reading,state,wm)
  return wm
}

export const prepareGroundedContext=buildWorkingMemory
