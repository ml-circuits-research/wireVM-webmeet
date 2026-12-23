// Read immutable assignment evidence only. No dispatch or language model.
import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {digest,file,load} from '../backward31/core.mjs'
import {registry} from './submitted.mjs'
import {top,initial,where,campaignNames} from './unsent.mjs'

test('all original cards have one author and preserve global and local packet identity',()=>{
  const {order,entries}=registry()
  const submitted=load(initial+'opuspaths100/inputs.jsonl')
  const original=load(initial+'assignments.jsonl')
  const assignments=Object.fromEntries(campaignNames.map(k=>[k,load(where(k)+'inputs.jsonl')]))
  const all=new Set()
  assert.equal(order.length,submitted.length)
  for(const [index,job] of order.entries()){
    const request=assignments[job.campaign][job.part]
    assert.equal(digest(request),job.request)
    assert.equal(request.i,Math.floor(index/3))
    assert.deepEqual({...request,i:index},submitted[index])
    for(const [offset,id] of request.ids.entries()){
      const position=100*index+offset
      const record=entries[position]
      assert.deepEqual(record,{...original[position],part:job.part,campaign:job.campaign})
      assert(!all.has(id)&&id===record.id)
      all.add(id)
    }
  }
  assert.equal(all.size,10000)
  assert.deepEqual(Object.values(assignments).map(batch=>batch.length),[34,33,33])
})

test('each writer receives the same proportions of implicit and explicit graphs and control tasks',()=>{
  const {order,entries}=registry()
  const raw=gunzipSync(readFileSync(file(top+'plans.jsonl.gz'))).toString()
  const plans=raw.trimEnd().split('\n')
  for(const [i,job] of order.entries()){
    const roles={},layouts={}
    for(let j=i*100;j<(i+1)*100;j++){
      const record=entries[j],plan=JSON.parse(plans[j])
      assert.equal(record.campaign,job.campaign)
      assert.equal(record.id,plan.id)
      assert.equal(record.key,plan.program)
      const {kind,layout}=plan.context
      roles[kind]=(roles[kind]??0)+1
      layouts[layout]=(layouts[layout]??0)+1
    }
    assert.deepEqual(roles,{blank:10,newNetwork:10,missingStart:10,missingEnd:10,existing:40,remark:20})
    assert.deepEqual(layouts,{remark:20,existing:40,interleaved:20,grouped:20})
  }
})
