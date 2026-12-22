// A simulation starts in the same editor state as the browser. Historical
// constructors belong only in exact replay of archived material.
import assert from 'node:assert/strict'
import {initial,nodes,start} from '../../../wireVMTools/diagram/scene.mjs'

export function trainingSession(seed,focus=''){
  if(!seed)return start(initial([]))
  const ordered=nodes(seed)
  const fresh=initial(ordered.map(o=>[o.label,o.colour]))
  if(!seed.objects.length&&!seed.bars.length&&!seed.revision&&!seed.serial&&!seed.layout){
    assert(!focus)
    return start(fresh)
  }
  const scene=structuredClone(seed)
  if(!scene.layout){
    const fixed=ordered.some((o,i)=>o.x!==fresh.objects[i].x||o.y!==fresh.objects[i].y)
    scene.layout={...fresh.layout,manual:fixed,order:ordered.map(o=>o.id)}
  }
  assert.deepEqual([...scene.layout.order].sort(),ordered.map(o=>o.id).sort())
  if(focus)assert(scene.objects.some(o=>o.id===focus))
  return {...start(scene),focus}
}

export function verifyWorld(state,tx,openingLength=0){
  assert(state.scene.layout,'A live session always carries layout')
  assert.equal(tx.stateWires.filter(w=>w.type==='draw.layout').length,1)
  assert.equal(tx.stateWires.filter(w=>w.type==='draw.view').length,state.scene.objects.length)
  assert.equal(tx.stateWires.filter(w=>w.type==='draw.focus').length,Number(!!state.focus))
  assert.equal(tx.enc.context.condition,'input4')
  if(openingLength){
    assert(!state.transcript&&state.interview)
    assert(tx.enc.context.turns.length&&tx.enc.context.turns.every(role=>role==='assistant'))
  }
  assert.equal(tx.enc.context.history,(state.transcript??[]).reduce((n,t)=>n+t.request.length+t.reply.length,openingLength))
}
