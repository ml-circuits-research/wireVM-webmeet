// Rebuild every prefix independently. The caller sees only numerical
// outputs. The input has the current observed wires, never future events.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matrices} from '../../../models/common/tensors.mjs'
import {directionHead,observed} from './runtime.mjs'
import {mentions} from './features.mjs'

const {description,constants,tensors,weights,width,actions,query,prefixes}=JSON.parse(readFileSync(0,'utf8'))
const wasm=readFileSync(new URL('../../../models/common/assets/kernels.wasm',import.meta.url))
const math=await matrices(wasm,tensors,Uint8Array.from(Buffer.from(weights,'base64')).buffer)
const project=directionHead(description,tensors,constants,actions,{...math,width})
const results=[]
for(const {features,edges,order133,first,expect} of prefixes){
  const input=Array.from({length:constants},()=>({edges:[]}))
  input.push(...edges.map(e=>({edges:e})))
  const rep={features,order133}
  const {labels}=mentions(order133)
  const snapshot=observed(input,rep,constants,labels)
  assert.deepEqual(snapshot,expect)
  const {ops,query:shift}=project(input,rep)
  const scores=query.map((q,j)=>Array.from(shift(Float32Array.from(q),j?[first]:[]),
                                           x=>x/Math.sqrt(width)))
  results.push([Array.from(ops),scores])
}
console.log(JSON.stringify(results))
