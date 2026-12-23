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
  assert(campaign!=='opuspairs96','The dry allocation contains a held family. Only the released roster can be sent.')
  assert(campaign!=='opuscontrast74','Dispatch closed after reserved packets. Unsent items require a disjoint reassignment ledger.')
  assert(!/(?:mix(?:ed|dev|fill|catch)72|60)$/.test(campaign),'Archived shared assignments are read only')
  const batchesBySuffix={contrast86:'connections86',rename86:'renames86',twins88:'twins88',interleave88:'interleave88',contrasts96:'contrasts96',clauses99:'clauses99',paths100:'paths100',count104:'count104',rectangle108:'rectangle108',sketch127:'sketch127'}
  const suffix=Object.keys(batchesBySuffix).find(key=>campaign.endsWith(key))
  if(suffix){
    const root='../'+batchesBySuffix[suffix]+'/'
    const index=load(root+'assignments.jsonl'),order=load(root+'order.jsonl')
    const [summary]=load(root+'allocation.json')
    const batches={}
    for(const c of new Set(index.map(row=>row.campaign))){
      assert(['sonnet','haiku','opus'].some(v=>c===v+suffix))
      const base='subscription/'+c+'/'
      const [entry]=load(base+'allocation.json')
      const items=load(base+'inputs.jsonl')
      assert.equal(entry.plans,summary.sha256)
      assert.equal(entry.inputs,digest(items))
      assert.equal(entry.order,digest(order))
      assert.equal(entry.index,digest(index))
      batches[c]=items
    }
    assert.equal(validateAssignments(batches,index),summary.count)
    assert.deepEqual(batches[campaign][packet.i],packet)
    const group=order.findIndex(t=>t.campaign===campaign&&t.part===packet.i)
    assert(group>=0&&order[group].request===digest(packet))
    reserve(file('subscription/'+campaign+'/sent-'+packet.i+'.json'),
      {campaign,group,i:packet.i,packet:digest(packet),index:digest(index)})
    return
  }
  if(campaign.endsWith('contrast77')){
    const top='../contrasts74/revision77/'
    const [proof]=load(top+'allocation.json')
    const assignments=load(top+'assignments.jsonl')
    const order=load(top+'order.jsonl')
    const batches={}
    for(const c of new Set(assignments.map(r=>r.campaign))){
      const dir='subscription/'+c+'/'
      const requests=load(dir+'inputs.jsonl')
      if(c==='opuscontrast74'){
        assert.equal(digest(requests),proof.inputs)
        batches[c]=requests.slice(0,proof.fixed)
      }else{
        assert(['sonnetcontrast77','haikucontrast77','opuscontrast77'].includes(c))
        const [meta]=load(dir+'allocation.json')
        assert.equal(meta.index,digest(assignments))
        assert.equal(meta.inputs,digest(requests))
        assert.equal(meta.order,digest(order))
        assert.equal(meta.plans,proof.sha256)
        batches[c]=requests
      }
    }
    assert.equal(validateAssignments(batches,assignments),proof.count)
    assert.deepEqual(batches[campaign][packet.i],packet)
    const group=order.findIndex(k=>k.campaign===campaign&&k.part===packet.i)
    assert(group>=proof.fixed&&order[group].request===digest(packet))
    assert(!existsSync(file('subscription/opuscontrast74/sent-'+group+'.json')))
    reserve(file('subscription/'+campaign+'/sent-'+packet.i+'.json'),
      {campaign,group,i:packet.i,packet:digest(packet),index:digest(assignments)})
    return
  }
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
