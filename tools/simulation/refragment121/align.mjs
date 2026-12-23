// Offline only. Map source coordinates after the actual boundary projection.
// Nothing in this file is available to a user-facing model or tool.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'

export function align(whole,pieces,parts){
  assert(parts.length>1&&pieces.length>1)
  const expected=pieces.flatMap(p=>p.sourceOrder.map(t=>t.value))
  const source=whole.sourceOrder
  if(!same(expected,source.map(t=>t.value)))return {reason:'differentCoordinates'}
  const owner=pieces.flatMap((p,i)=>p.sourceOrder.map(()=>i))
  const keys=parts.map(g=>new Set(g.flatMap(rows=>rows.map(w=>w.id))))
  const spans=parts.map(()=>new Set()),seen=pieces.map(()=>new Set())
  let skipped=0,prior=-1
  for(const [i,token] of source.entries()){
    const locations=keys.flatMap((ids,j)=>token.wires.some(id=>ids.has(id))?[j]:[])
    if(locations.length>1)return {reason:'ambiguousCoordinate'}
    if(!locations.length){skipped++;continue}
    const [j]=locations
    if(j<prior)return {reason:'nonMonotone'}
    spans[j].add(owner[i])
    seen[owner[i]].add(j)
    prior=j
  }
  if([...spans,...seen].some(ids=>!ids.size))return {reason:'emptyRange'}
  if(seen.some(ids=>ids.size!==1))return {reason:'goalDivided'}
  const groups=spans.map(ids=>[...ids])
  assert.deepEqual(groups.flat(),pieces.map((_,i)=>i))
  return {groups,skipped}
}

// Original verified outcomes bind lookup calls to real node IDs. A lookup
// can be omitted only when its object was introduced by an earlier member
// of this same live transaction and is used in a subsequent typed arrow.
export function compile(indices,source,reference){
  const start=source[indices[0]]
  const original=new Set(start.scene.objects.filter(o=>o.kind==='node').map(o=>o.id))
  const born=new Set()
  const calls=[],expected=[],omitted=[]
  const requireLookup=(row,at)=>{
    const next=row.calls.slice(at+1).find(c=>c.type!=='tool.draw-find')
    assert.equal(next.type,'tool.draw-arrow')
    return Object.values(next.args)
  }
  for(const index of indices){
    const row=source[index],lookup=reference[index].lookups
    let used=0
    for(const [at,call] of row.calls.entries()){
      if(call.type==='tool.draw-find'){
        const [id,...rest]=lookup[used++]
        assert(id&&!rest.length&&requireLookup(row,at).includes(id))
        if(!original.has(id)){
          assert(born.has(id),'An omitted lookup must use a previously introduced object')
          omitted.push({index,at,id})
          continue
        }
        expected.push([id])
      }else{
        assert(['tool.draw-node','tool.draw-arrow','tool.draw-set'].includes(call.type))
      }
      calls.push(structuredClone(call))
    }
    assert.equal(used,lookup.length)
    for(const id of reference[index].created){
      assert(!original.has(id)&&!born.has(id))
      born.add(id)
    }
  }
  const last=indices.at(-1)
  return {indices,calls,lookups:expected,omitted,end:source[last].afterDigest,focus:reference[last].focus,
    before:start.scene,beforeFocus:start.focus,created:[...born]}
}
