// Offline assets only. The archive contains tool declarations, not weights.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {unpack} from '../../../models/common/archive.mjs'
import {relationMenu,version} from './relation.mjs'

export const root=new URL('../../../',import.meta.url)
export const data='../sop-llm-dataset/datasets/common/simulation/batches/paths100/'
export const lineage='tests/lineage/simulation/'
export const hash=b=>createHash('sha256').update(b).digest('hex')
export const digest=v=>hash(JSON.stringify(v))
export const read=p=>readFileSync(new URL(p,root))
export const json=p=>JSON.parse(read(p))

export async function assets(){
  const zip=read('models/common/assets/runtime.zip')
  assert.equal(hash(zip),json('models/common/assets/manifest.json').files['runtime.zip'])
  const snapshot=await unpack(Uint8Array.from(zip).buffer)
  const {host}=JSON.parse(new TextDecoder().decode(snapshot.get('menu')))
  const manifest=json(data+'manifest.json')
  assert.equal(hash(read(data+'manifest.json')),'1bf243c37e496de2c66fd6e0359cbaaa36bae9e026974ffda427a1add70a8a31')
  const {original,limit,positions}=manifest.summary.limits
  assert.equal(original,host.limit)
  Object.assign(host,{limit,positions,sourceOrder:true,nominalSpans:true,partialResults:true,discussionFocus:true})
  const checks={version,runtime:hash(zip),limits:manifest.summary.limits,core:hash(read('tools/simulation/relation107/relation.mjs'))}
  // This mask is for the isolated tool host only. The joint menu must be
  // compiled independently at integration time.
  const menu=relationMenu(host,digest(checks))
  return {host,menu,manifest,checks}
}
