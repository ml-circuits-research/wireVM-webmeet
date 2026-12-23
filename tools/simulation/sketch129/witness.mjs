// Re-run complete accepted originals only. No decoder, reader or split
// teacher is invoked here. Every executed call is in the pinned input trace.
import assert from 'node:assert/strict'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {jsonHash} from './receipts.mjs'

export async function witness(config,tx,plan,row,labels,pairs){
  assert(row.verified.whole)
  const t=row.whole
  assert.equal(jsonHash([tx.enc.features,tx.enc.handles]),t.expectedStart)
  assert.deepEqual(tx.enc.context,t.context)
  const nodes=new Map(),proof=[]
  for(const [i,call] of t.calls.entries()){
    const enc=tx.enc
    const target=wireTarget(config,enc,call)
    assert.deepEqual(target,t.targets[i])
    const original=plan.trail[0].calls[i]
    assert.equal(call.type,original.type)
    if(call.type==='tool.draw-arrow'){
      assert.deepEqual(call.args,original.args)
      const ordered=['from','to'].map(k=>nodes.get(call.args[k]))
      const edge=pairs[proof.length]
      assert.deepEqual(ordered.map(o=>o.index),edge)
      const published=ordered.map((o,j)=>{
        const slot=config.slots[target[1]].indexOf(j?'to':'from')
        assert(slot>=0&&o.call<i&&o.address===target[slot+2])
        assert.equal(config.classes[enc.types[o.address]],'draw.node')
        return [o.call,o.address]
      })
      proof.push({call:i,published})
    }
    const offset=tx.observations.length
    await tx.step(structuredClone(call))
    const created=tx.observations.slice(offset).filter(w=>w.type==='draw.node')
    if(call.type==='tool.draw-node'){
      assert.deepEqual(call.args,original.args)
      assert.equal(created.length,1)
      const [w]=created,index=nodes.size,address=enc.handles.indexOf(w.id)
      assert(!nodes.has(w.id)&&address>=0)
      assert.equal(get(w,'label'),labels[index])
      assert.equal(target[2],row.names.items[index].address)
      nodes.set(w.id,{index,address,call:i})
    }else{
      assert(call.type==='tool.draw-arrow'||call.type==='tool.draw-set')
      assert.equal(created.length,0)
    }
  }
  assert.equal(proof.length,pairs.length)
  assert.equal(nodes.size,labels.length)
  assert.deepEqual(wireTarget(config,tx.enc,null),t.targets.at(-1))
  const result=tx.finish()
  assert(!result.error&&!result.session.pending)
  assert.equal(jsonHash(result.session.scene),plan.trail[0].effect)
  assert.equal(result.session.focus,plan.trail[0].focus)
  return proof
}
