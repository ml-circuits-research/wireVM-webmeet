// Entry point for the 3-stage grounded-context pipeline:
//   local-context -> kb-context -> inferred-context
// Strictly gated on runtime?.host?.groundedContext === true.
// Cached per (reading, state) via WeakMap so every tool in the same part sees one frozen result.
import {extractLocalContext} from './local.mjs'
import {openKnowledgeBase} from '../knowledge-base/index.mjs'
import {inferGroundedContext} from './infer.mjs'

const CACHE=new WeakMap() // WeakMap<reading, WeakMap<state, inferred>>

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
  for(const prior of (Array.isArray(state?.talk?.historyReadings)?state.talk.historyReadings:[]))addFrom(prior)
  addFrom(reading)
  for(const ent of (Array.isArray(state?.world?.entities)?state.world.entities:[])){
    if(Array.isArray(ent)&&ent[2])terms.push(String(ent[2]))
  }
  for(const n of (Array.isArray(state?.scene?.objects)?state.scene.objects:[])){
    if(n?.kind==='node'&&n.label)terms.push(String(n.label))
  }
  return terms
}

export function getCachedGroundedContext(state,reading){
  return getEntry(reading,state)??null
}

export async function prepareGroundedContext(runtime,state,reading){
  if(runtime?.host?.groundedContext!==true)return null
  const hit=getEntry(reading,state)
  if(hit)return hit
  const kb=await openKnowledgeBase(runtime)
  if(typeof kb.prefetchTerms==='function'){
    await kb.prefetchTerms(collectReadingTokens(state,reading))
  }
  const local=extractLocalContext(state,reading,kb)
  const inferred=inferGroundedContext(local,kb,reading,runtime)
  setEntry(reading,state,inferred)
  return inferred
}
