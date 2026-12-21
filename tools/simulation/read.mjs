// Read author submissions exactly once. Only the visitor utterance reaches rVSS.
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import manifest from '../../../nlu-demo/docs/build/manifest.mjs'
import {dataset} from '../../models/common/release.mjs'
import {digest} from '../interview/sol.mjs'
const dir=join(dataset,'datasets/common/simulation/authors')
const rows=async name=>(await readFile(join(dir,name+'.jsonl'),'utf8')).trim().split('\n').map(JSON.parse)
const docs=new URL('../../../nlu-demo/docs/',import.meta.url)
globalThis.fetch=async url=>{
  assert(new URL(url).href.startsWith(docs.href))
  return new Response(await readFile(new URL(url)))
}
const {createReader,rvss}=await import('../../../nlu-demo/docs/build/nlu/soplang-nlu.mjs')
const bytes=await readFile(new URL('build/nlu/rvss.zip',docs))
const reader=digest(bytes)
assert.equal(reader,manifest.files['nlu/rvss.zip'].sha256)
const items=[...(await rows('pilot-a')).flatMap(s=>s.turns),...await rows('knowledge-pilot')]
const engine=await createReader({strategy:rvss,readings:1,modelUrl:Uint8Array.from(bytes).buffer})
const circuits=[]
try{
  for(const {say} of items){
    const result=await engine.propose(say)
    circuits.push({input:digest(say),reader,syntax:result.candidates[0]?.sop??null,error:result.error})
  }
}finally{await engine.close()}
await writeFile(join(dir,'readings.jsonl'),circuits.map(x=>JSON.stringify(x)+'\n').join(''),{flag:'wx'})
console.log(circuits.length,'unread',circuits.filter(x=>!x.syntax).length)
