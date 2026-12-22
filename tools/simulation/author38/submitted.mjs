// Resolve positions from the frozen assignment. Preserve blank and failed
// writer output as a rejection, never reissue or infer the missing text.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {file,load,digest} from '../backward31/core.mjs'
import {recoverAnswer} from './recover.mjs'

const paths=new Set(['twins88','interleave88','contrasts96'])
export function packet(source,i){
  assert(paths.has(source)&&Number.isInteger(i)&&i>=0)
  const top='../'+source+'/'
  const order=load(top+'order.jsonl')
  const assigned=load(top+'assignments.jsonl')
  const {campaign,part,request}=order[i]
  const who=['sonnet','opus','haiku'].find(v=>v+source===campaign)
  assert(who)
  const dir='subscription/'+campaign+'/'
  if(!existsSync(file(dir+'part-'+part+'.jsonl')))return null
  const [receipt]=load(dir+'part-'+part+'.jsonl')
  const [claim]=load(dir+'sent-'+part+'.json')
  const [proof]=load(dir+'allocation.json')
  const [meta]=load(top+'allocation.json')
  const requests=load(dir+'inputs.jsonl')
  const input=requests[part]
  assert.equal(proof.inputs,digest(requests))
  assert.equal(proof.order,digest(order))
  assert.equal(proof.index,digest(assigned))
  assert.equal(meta.sha256,proof.plans)
  assert.equal(claim.packet,request)
  assert.equal(claim.index,proof.index)
  assert.equal(claim.group,i)
  assert.equal(digest(input),request)
  assert.equal(receipt.request,digest(input.body))
  assert.deepEqual(receipt.ids,input.ids)
  assert.deepEqual(input.ids,assigned.filter(v=>v.campaign===campaign&&v.part===part).map(v=>v.id))
  const ok=receipt.code===0&&receipt.num_turns===1&&receipt.model?.includes(who)
  const {items,edits}=ok?recoverAnswer(receipt,input.ids):{items:[]}
  return {items,edits,sourceHash:digest(receipt),ids:input.ids,campaign,writer:receipt.model??campaign,part}
}
