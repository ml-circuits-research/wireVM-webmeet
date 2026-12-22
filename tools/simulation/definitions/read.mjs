// Offline experimental world data only. Use every example of both poles.
// Submit to pworker. No classification, matching or edits to the readings.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {dataset} from '../../../models/common/release.mjs'
import {definitions,digest} from '../../interview/sol.mjs'
import release from '../../../../nlu-demo/docs/build/manifest.mjs'
const docs=new URL('../../../../nlu-demo/docs/',import.meta.url)
const path=join(dataset,'worlds/profiling/editor/interview/definitions-rvss.json')
globalThis.fetch=async url=>{
  assert(new URL(url).href.startsWith(docs.href))
  return new Response(await readFile(new URL(url)))
}
const {createReader,rvss}=await import('../../../../nlu-demo/docs/build/nlu/soplang-nlu.mjs')
const bytes=await readFile(new URL('build/nlu/rvss.zip',docs))
const reader=digest(bytes)
assert.equal(reader,release.files['nlu/rvss.zip'].sha256)
const engine=await createReader({strategy:rvss,readings:1,modelUrl:Uint8Array.from(bytes).buffer})
const readings=[]
try{
  for(const d of definitions)for(const side of ['low','high']){
    for(const prompt of d[side+'Examples']){
      const out=await engine.propose(prompt)
      readings.push({id:d.id,side,prompt,syntax:out.candidates[0]?.sop??null,error:out.error??null})
    }
    if(readings.length%36===0)console.log(readings.length)
  }
}finally{await engine.close()}
await writeFile(path,JSON.stringify({reader,source:digest(JSON.stringify(definitions)),readings},null,2)+'\n',{flag:'wx'})
console.log(readings.length,'source examples, unread',readings.filter(t=>!t.syntax).length)
