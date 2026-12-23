// Compare the actual portable encoder and matrix kernel against CPU batches.
// Rows are already truncated at the current decision marker.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matrices} from '../../../models/common/tensors.mjs'
import {observed,keyProjection} from './runtime.mjs'

const {description,constants,tensors,weights,width,query,prefixes}=JSON.parse(readFileSync(0,'utf8'))
const wasm=readFileSync(new URL('../../../models/common/assets/kernels.wasm',import.meta.url))
const bytes=Uint8Array.from(Buffer.from(weights,'base64'))
const math=await matrices(wasm,tensors,bytes.buffer)
const project=keyProjection(description,tensors,constants,{...math,width})
const results=[]
for(const {features,edges,order133,expected} of prefixes){
  const input=Array.from({length:constants},()=>({edges:[]}))
  input.push(...edges.map(e=>({edges:e})))
  const rep={features,order133}
  const visible=observed(input,rep,constants)
  const rounded=visible.map(({id,tokens,x})=>[id,Array.from(tokens),Array.from(x,Math.fround)])
  assert.deepEqual(rounded,expected)
  const values=project(input,rep)(Float32Array.from(query))
  assert.equal(values.length,constants+features.length)
  results.push(Array.from(values,x=>x/Math.sqrt(width)))
}
console.log(JSON.stringify(results))
