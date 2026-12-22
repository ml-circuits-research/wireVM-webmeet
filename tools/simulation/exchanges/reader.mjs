// Only re-read the assistant's committed English response. Never parse a tool label as a request.
import {readFile} from 'node:fs/promises'
import {digest} from '../../interview/sol.mjs'
import assert from 'node:assert/strict'
const docs=new URL('../../../../nlu-demo/docs/',import.meta.url)
export const readerHash='23342f01014c631b3e9fc6275711ea44344f70e47f6b5e6bf7aa76facdc66f1c'
let engine
async function create(){
  const bytes=await readFile(new URL('build/nlu/rvss.zip',docs))
  assert.equal(digest(bytes),readerHash)
  const fetch=globalThis.fetch
  globalThis.fetch=async loc=>{
    const u=new URL(loc)
    if(u.href.startsWith(docs.href))return new Response(await readFile(u))
    return fetch(loc)
  }
  try{
    const nlu=await import(new URL('build/nlu/soplang-nlu.mjs',docs))
    return await nlu.createReader({strategy:nlu.rvss,readings:1,modelUrl:Uint8Array.from(bytes).buffer})
  }finally{globalThis.fetch=fetch}
}
const cache=new Map()
export async function readReply(text){
  if(!cache.has(text)){
    engine??=await create()
    const result=await engine.propose(text)
    const sop=result.candidates[0]?.sop
    if(!sop)throw Error('Cannot read committed reply '+JSON.stringify(text)+' '+result.error)
    cache.set(text,sop)
  }
  return cache.get(text)
}
export async function closeReader(){await engine?.close()}
