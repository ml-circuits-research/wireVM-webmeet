import {createWriteStream,mkdirSync,readFileSync} from 'node:fs'
import {createGzip,gunzipSync} from 'node:zlib'
import {pipeline} from 'node:stream/promises'
import {once} from 'node:events'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
import {openModel,dataset} from '../../../models/common/release.mjs'
import {digest} from '../backward31/core.mjs'
import {lineage} from '../drawPlans38/menu.mjs'
import {attempt} from './pair.mjs'
const [lane,width]=process.argv.slice(2).map(Number)
assert(lane>=0&&lane<width)
const source=join(dataset,'datasets/common/simulation/batches/pairs39')
const out=process.argv[4]?resolve(process.argv[4]):source
mkdirSync(out,{recursive:true})
const design=JSON.parse(readFileSync(new URL('pairs39/design.json',lineage),'utf8'))
const raw=gunzipSync(readFileSync(join(source,'design.jsonl.gz'))).toString()
assert.equal(digest(raw),design.inventory)
const tasks=raw.trimEnd().split('\n').map(JSON.parse)
function sink(name){
  const stream=createGzip({level:5})
  const done=pipeline(stream,createWriteStream(join(out,name+'-'+lane+'.jsonl.gz'),{flags:'wx'}))
  return {
    async push(row){if(!stream.write(JSON.stringify(row)+'\n'))await once(stream,'drain')},
    async close(){stream.end();await done}
  }
}
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const accepted=sink('typed'),attempts=sink('attempts')
const count={}
let made=0,n=0,tries=0
try{
  for(const [index,p] of tasks.entries()){
    if(p.status||index%width!==lane)continue
    n++
    for(let v=0;v<design.width;v++){
      for(let trial=0;trial<4;trial++){
        const log={index,parent:p.id,v,trial,stage:'generate'}
        let row
        try{
          row=attempt(runtime,p,index,v,trial,log)
        }catch(e){
          log.reason=e.message
          const err=log.stage+': '+e.message
          count[err]=(count[err]??0)+1
          if((e instanceof TypeError||e.name==='AssertionError')&&count[err]===1)console.log(e.stack)
        }
        tries++
        if(row){
          made++
          await accepted.push(row)
          await attempts.push({...log,stage:'ok',witness:digest(row)})
          break
        }
        await attempts.push(log)
      }
    }
    if(n%40===0)console.log({n,made,tries})
  }
  console.log({n,made,tries,errors:Object.entries(count).sort((a,b)=>b[1]-a[1]).slice(0,25)})
}finally{
  await Promise.all([attempts.close(),accepted.close(),runtime.lib.close()])
}
