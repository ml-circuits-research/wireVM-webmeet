// CPU parity using the actual portable matrix kernel and packed numeric events.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matrices} from '../../../models/common/tensors.mjs'
import {counts,progressLogits} from './runtime.mjs'

const {description,constants,tensors,weights,operations,prefixes}=JSON.parse(readFileSync(0,'utf8'))
const wasm=readFileSync(new URL('../../../models/common/assets/kernels.wasm',import.meta.url))
const bytes=Uint8Array.from(Buffer.from(weights,'base64'))
const math=await matrices(wasm,tensors,bytes.buffer)
const score=progressLogits(description,tensors,constants,operations,math)
const result=[]
for(const {features,edges,expected} of prefixes){
  const input=Array.from({length:constants},()=>({edges:[]}))
  input.push(...edges.map(e=>({edges:e})))
  assert.deepEqual(counts(input,features,constants),expected)
  result.push([...score(input,{features})])
}
console.log(JSON.stringify(result))
