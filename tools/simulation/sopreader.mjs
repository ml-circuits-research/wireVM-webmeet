// Current soplang-nlu portable reader with the original rVSS weights, for data preparation only.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const web=new URL('../../../nlu-demo/docs/build/nlu/',import.meta.url)
const bundle=new URL('../../../soplang-nlu/portableLib/dist/soplang-nlu.mjs',import.meta.url)
const sha=b=>createHash('sha256').update(b).digest('hex')
const fixture=name=>JSON.parse(readFileSync(new URL('../../../soplang-nlu/tests/fixtures/webmeet/'+name+'.json',import.meta.url)))
const original=fixture('after')
const readerInfo=sha(readFileSync(bundle))===original.bundle?original:fixture('source-order')
assert.equal(readerInfo.model,original.model)
const model=readFileSync(new URL('rvss.zip',web))
assert.equal(sha(model),readerInfo.model)
assert.equal(sha(readFileSync(bundle)),readerInfo.bundle)
const old=globalThis.fetch
globalThis.fetch=async loc=>{
  const u=new URL(loc)
  assert.equal(u.protocol,'file:')
  return new Response(readFileSync(new URL(u.pathname.split('/').at(-1),web)))
}
const lib=await import(bundle)
const reader=await lib.createReader({strategy:lib.rvss,readings:1,modelUrl:Uint8Array.from(model).buffer})
globalThis.fetch=old
const cache=new Map()
async function read(text){
  if(!cache.has(text)){
    const r=await reader.propose(text)
    if(!r.candidates.length)throw Error('Rejected reading')
    cache.set(text,r.candidates[0].sop)
  }
  return cache.get(text)
}
export {read,reader,readerInfo}
