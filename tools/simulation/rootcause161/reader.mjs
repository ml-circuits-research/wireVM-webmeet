// Read visitor and committed assistant messages with the exact portable asset.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const web=new URL('../../../../nlu-demo/docs/build/nlu/',import.meta.url)
const bundle=new URL('../../../../soplang-nlu/portableLib/dist/soplang-nlu.mjs',import.meta.url)
const sha=b=>createHash('sha256').update(b).digest('hex')
const {model,bundle:training}=JSON.parse(readFileSync(new URL('../../../../soplang-nlu/tests/fixtures/webmeet/source-order.json',import.meta.url)))
const bytes=readFileSync(new URL('rvss.zip',web))
assert.equal(sha(bytes),model)
// The released site reads with a newer bundle than the one used in training.
export const actualBundle=sha(readFileSync(bundle))
// b1cd04e9…, 26 December 2026: the package 99f42993… of the page made faster; 16,553 readings are the same byte for byte.
assert.equal(actualBundle,'b1cd04e93766975b3919e48678306a3d1b1b66708472ab5cccab9456ba14c8e4')
const old=globalThis.fetch
globalThis.fetch=async loc=>{
  const u=new URL(loc)
  assert.equal(u.protocol,'file:')
  return new Response(readFileSync(new URL(u.pathname.split('/').at(-1),web)))
}
let reader
try{
  const lib=await import(bundle)
  reader=await lib.createReader({strategy:lib.rvss,readings:1,includeSourceOrder:true,modelUrl:Uint8Array.from(bytes).buffer})
}finally{globalThis.fetch=old}
const cache=new Map()
export const readerId={model,bundle:training}
export async function aligned(text){
  if(!cache.has(text)){
    const [item]=(await reader.propose(text)).candidates
    if(!item)throw Error('Rejected reading')
    assert(item.sourceOrder?.length)
    cache.set(text,{syntax:item.sop,sourceOrder:item.sourceOrder})
  }
  return cache.get(text)
}
export async function readReply(text){return (await aligned(text)).syntax}
export async function close(){await reader.close()}
