import test from 'node:test'
import assert from 'node:assert/strict'
import {schedule,packets,kinds,other,campaigns} from './design.mjs'
import {system} from './assign.mjs'
import {registry} from './submitted.mjs'

test('every packet pairs all kinds with all companions, both mention orders',()=>{
  const coverage=new Map()
  assert.equal(packets%campaigns.length,0)
  for(let packet=0;packet<packets;packet++){
    const cells=schedule(packet)
    assert.equal(cells.length,100)
    assert.equal(new Set(cells.map(c=>[c.kind,c.companion,c.anchorFirst].join('/'))).size,2*kinds.length*other.length)
    assert.equal(cells.filter(t=>t.placementTurn===1).length,50)
    for(const c of cells){
      const key=[campaigns[packet%3],c.kind,c.companion,c.anchorFirst,c.side].join('/')
      coverage.set(key,1+(coverage.get(key)??0))
    }
  }
  assert.equal(coverage.size,campaigns.length*2*kinds.length*other.length*4)
  assert.deepEqual([...new Set(coverage.values())],[5])
})

test('writer is assigned both turns in one independent text and no target program',()=>{
  assert(system.includes('|||'))
  assert(!system.includes('tool.draw'))
  assert.equal(typeof registry,'function')
})
