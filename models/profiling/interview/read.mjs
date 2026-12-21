// Save the actual rVSS circuit for each visitor reply. No labels enter the reader.
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {dataset} from '../../common/release.mjs'
import manifest from '../../../../nlu-demo/docs/build/manifest.mjs'
const docs=new URL('../../../../nlu-demo/docs/',import.meta.url)
globalThis.fetch=async url=>{
  assert(new URL(url).href.startsWith(docs.href))
  return new Response(await readFile(new URL(url)))
}
const {createReader,rvss}=await import('../../../../nlu-demo/docs/build/nlu/soplang-nlu.mjs')
const model=await readFile(new URL('build/nlu/rvss.zip',docs))
const hash=b=>createHash('sha256').update(b).digest('hex')
assert.equal(hash(model),manifest.files['nlu/rvss.zip'].sha256)
const engine=await createReader({strategy:rvss,readings:1,modelUrl:Uint8Array.from(model).buffer})
const home=join(dataset,'datasets/profiling',process.argv.includes('--additional')?'interview-v4':'interview-v1')
const out=join(home,'syntax')
await mkdir(out,{recursive:true})
const done=new Set()
for(const file of await readdir(out))for(const line of (await readFile(join(out,file),'utf8')).split('\n'))if(line)done.add(JSON.parse(line).input)
try{
  for(const file of (await readdir(home)).sort())if(file.startsWith('agent-')&&file.endsWith('.jsonl')){
    for(const v of (await readFile(join(home,file),'utf8')).trim().split('\n').map(JSON.parse)){
      for(const {say} of v.turns){
        const input=hash(say)
        if(done.has(input))continue
        const result=await engine.propose(say)
        const row={input,reader:hash(model),syntax:result.candidates[0]?.sop??null,error:result.error}
        await writeFile(join(out,process.argv[2]+'.jsonl'),JSON.stringify(row)+'\n',{flag:'a'})
        done.add(input)
      }
      console.log(v.id,done.size)
    }
  }
}finally{await engine.close()}
