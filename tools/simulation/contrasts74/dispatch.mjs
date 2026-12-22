// A training plan has one owner. A reservation is durable even if a writer times out.
// Never hand an incomplete job to a second writer on a replay.
import assert from 'node:assert/strict'
import {existsSync,writeFileSync} from 'node:fs'
import {file,load,digest} from '../backward31/core.mjs'

export function validateAssignments(batches,registry){
  const plans=new Set(),claims=new Set(),assigned=new Map()
  for(const item of registry){
    assert(item.key&&item.id&&item.campaign)
    assert(!plans.has(item.key),'Duplicate world and action plan')
    assert(!assigned.has(item.id),'Duplicate plan id')
    plans.add(item.key)
    assigned.set(item.id,item.campaign)
  }
  for(const [campaign,packets] of Object.entries(batches)){
    for(const [i,packet] of packets.entries()){
      assert.equal(i,packet.i)
      assert(packet.ids.length>0&&packet.ids.length<=100,'Batch size outside 1 to 100')
      if(i+1<packets.length)assert.equal(packet.ids.length,100,'Only the last batch may be smaller')
      for(const id of packet.ids){
        assert.equal(assigned.get(id),campaign,'Plan belongs to a different writer')
        assert(!claims.has(id),'Plan already assigned')
        claims.add(id)
      }
    }
  }
  assert.equal(claims.size,plans.size,'Unassigned plans')
  return claims.size
}
export function reserve(path,record){
  assert(!existsSync(path),'Already dispatched. No automatic retry.')
  writeFileSync(path,JSON.stringify(record)+'\n',{flag:'wx'})
}
export function beforeWriting(campaign,packet){
  assert(!/(?:mix(?:ed|dev|fill|catch)72|60)$/.test(campaign),'Archived shared assignments are read only')
  if(!campaign.endsWith('74'))return
  const dir='subscription/'+campaign+'/'
  const proof=load(dir+'allocation.json')[0]
  const index=load('../contrasts74/assignments.jsonl')
  assert.equal(digest(index),proof.index)
  assert.equal(proof.campaign,campaign)
  const entries=Object.fromEntries([...new Set(index.map(row=>row.campaign))].map(c=>{
    assert(/^[a-z]+74$/.test(c))
    const p=load('subscription/'+c+'/inputs.jsonl')
    const alloc=load('subscription/'+c+'/allocation.json')[0]
    assert.equal(alloc.index,proof.index)
    assert.equal(digest(p),alloc.inputs)
    return [c,p]
  }))
  validateAssignments(entries,index)
  assert.deepEqual(entries[campaign][packet.i],packet)
  const lock=dir+'sent-'+packet.i+'.json'
  reserve(file(lock),{campaign,i:packet.i,packet:digest(packet),index:proof.index})
}
