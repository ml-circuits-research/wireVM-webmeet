// Label-blind extraction from the recorded B run. No assignment or score
// enters this file. Keep the exact partitions, choices and linked receipts.
import assert from 'node:assert/strict'
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {parse} from '../../../wireVMTools/common/parser.mjs'
import {reading} from '../../../wireVMTools/common/wires.mjs'
import {trace,board} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/first145/trace.mjs'
import {analyzePart} from './roles.mjs'

export function recover(whole,regions){
  // Same deserialization as models/common/training/translate.mjs. The SOP
  // string and all wire coordinates already exist in the archived input.
  const original=[reading(s=>parse(s,{ordered:true}),whole.syntax,whole.sourceOrder)]
  assert(regions.length)
  if(regions.length===1){
    assert.deepEqual(regions[0],[whole.sourceOrder])
    return {original,parts:[original]}
  }
  // boundary92 grouped contiguous structural units. Recover the groups
  // directly from the archived region lengths, without running a scorer.
  const [sentence]=syntaxCircuits(original).original
  const units=sentence.units
  let at=0
  const parts=regions.map(orders=>{
    assert(orders.length>0)
    const group=units.slice(at,at+orders.length)
    at+=orders.length
    assert.deepEqual(group.map(w=>w.sourceOrder),orders)
    return group
  })
  assert.equal(at,units.length)
  return {original,parts}
}

function symmetric(classify,ends){
  const result=classify(ends)
  const opposite=classify([...ends].reverse())
  for(const k of ['local','whole','reason','inclusive','explicit'])assert.deepEqual(result[k],opposite[k],k)
  for(const ids of [result.explicit,result.inclusive]){
    if(ids)assert.deepEqual([...ids].sort(),[...result.ids].sort())
  }
  return result
}

const strip=e=>e?{id:e.id,label:e.label,origin:e.origin}:null
const names=refs=>refs.map(strip)

function found(event){
  return event.lookup&&event.status==='found'&&event.lookup.matches?.length===1?
    event.lookup.matches[0]:null
}

export function observations(input,run){
  if(!run.invoked||!run.scene||run.failure)return {observed:false,events:[]}
  const {parts,original}=recover(input.whole,run.regions)
  assert.equal(parts.length,run.steps.length)
  const initial=board(input.scene)
  const classify=parts.map(sentences=>analyzePart(sentences,original))
  const {events,uncertain,incomplete}=trace(input,{nodes:[],arrows:[]},run)
  const arrows=[]
  for(const [i,event] of events.entries()){
    if(!event.arrow)continue
    const {part,position,arrow,effect,retry,status,issue,rolledBack,overrode}=event
    const inspect=classify[part]
    const command=names(arrow.ends)
    const proposed=symmetric(inspect,command)
    let lookup,source='noAdjacentPair'
    if(event.preceding){
      const prior=events.slice(i-2,i)
      assert(prior.every(e=>e.part===part&&e.lookup))
      const ids=prior.map(found)
      if(ids.includes(null))source='unsuccessful'
      else{
        source=ids[0]===ids[1]?'repeatedEnd':ids.every(id=>initial.has(id))?'afterTwo':'newEnd'
        const ends=names(prior.map(e=>e.lookup.confirmed))
        const linked=prior.every(e=>e.lookup.linked)&&ends.every(Boolean)
        if(linked)assert.deepEqual(ends.map(e=>e.id),ids)
        lookup={ids,linked,ends,queries:prior.map(e=>e.lookup.key),scope:symmetric(inspect,ends)}
      }
    }
    // Capture the actual resolution only after scoring both unordered pairs.
    const rc=run.steps[part].receipts?.find(t=>t.position===position)
    const r=rc?.resolution
    let resolution
    if(r){
      const {rule,decision,confidence,reason,guessed,consumed,segment,resolved}=r
      assert.equal(rule,'arrow')
      resolution={decision,confidence,reason,guessed,consumed,segment,
        ids:resolved?.from&&resolved?.to?[resolved.from,resolved.to]:null}
    }
    const accepted=effect?{id:effect.id,ids:effect.ids,ends:names(effect.ends)}:null
    const previousFailure=event.prior.failure
    arrows.push({part,position,source,lookup,proposed,command,retry,status,issue,rolledBack,previousFailure,
      overrode,resolution,accepted})
  }
  return {observed:true,parts:parts.map(x=>x.map(w=>w.sourceOrder.length)),uncertain,incomplete,events:arrows}
}
