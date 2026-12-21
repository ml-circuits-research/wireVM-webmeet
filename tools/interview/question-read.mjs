// Read the exact public questions once. Save failures without inventing a syntax.
import {config} from '../../models/profiling/interview/config.mjs'
import {dataset} from '../../models/common/release.mjs'
import manifest from '../../../nlu-demo/docs/build/manifest.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const docs=new URL('../../../nlu-demo/docs/',import.meta.url)
globalThis.fetch=async url=>{
  assert(new URL(url).href.startsWith(docs.href))
  return new Response(await readFile(new URL(url)))
}
const {createReader,rvss}=await import('../../../nlu-demo/docs/build/nlu/soplang-nlu.mjs')
const weights=await readFile(new URL('build/nlu/rvss.zip',docs))
const hash=b=>createHash('sha256').update(b).digest('hex')
assert.equal(hash(weights),manifest.files['nlu/rvss.zip'].sha256)
const engine=await createReader({strategy:rvss,readings:1,modelUrl:Uint8Array.from(weights).buffer})
const readings=[]
try{
  for(const {id,question} of config.bank){
    const r=await engine.propose(question)
    readings.push({id,prompt:question,syntax:r.candidates[0]?.sop??null,error:r.error})
  }
}finally{await engine.close()}
const data={reader:hash(weights),readings}
const out=join(dataset,'worlds/profiling/editor/interview/questions-rvss.json')
await writeFile(out,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
console.log('Questions',readings.length,'unread',readings.filter(r=>!r.syntax).map(r=>r.id))
