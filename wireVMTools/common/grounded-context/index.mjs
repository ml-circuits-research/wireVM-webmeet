// Entry point for the 3-stage grounded-context pipeline:
//   local-context -> kb-context -> inferred-context
// Strictly gated on runtime?.host?.groundedContext === true.
// Cached per (reading, state) via WeakMap so every tool in the same part sees one frozen result.
import {extractLocalContext} from './local.mjs'
import {loadKbContext} from './kb.mjs'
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

export function getCachedGroundedContext(state,reading){
  return getEntry(reading,state)??null
}

export async function prepareGroundedContext(runtime,state,reading){
  if(runtime?.host?.groundedContext!==true)return null
  const hit=getEntry(reading,state)
  if(hit)return hit
  const local=extractLocalContext(state,reading)
  const kb=await loadKbContext(runtime,local,reading)
  const inferred=inferGroundedContext(local,kb,reading,runtime)
  setEntry(reading,state,inferred)
  return inferred
}
