// Compare the actual browser readers and input4 values. Never run a drawing
// policy or use the expected spelling to choose a pointer.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import release from '../../../../nlu-demo/docs/build/manifest.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {get,perception} from '../../../wireVMTools/common/wires.mjs'
import {policy} from '../arms.mjs'

const reader=process.argv[2]
assert(['rvss','brainvss'].includes(reader))
const root=new URL('../../../../nlu-demo/docs/build/',import.meta.url)
const files={}
function load(name){
  const bytes=readFileSync(new URL(name,root))
  files[name]=createHash('sha256').update(bytes).digest('hex')
  assert.equal(files[name],release.files[name].sha256)
  return bytes
}
globalThis.fetch=async path=>{
  const url=new URL(path)
  assert(url.href.startsWith(root.href))
  return new Response(load(url.href.slice(root.href.length)))
}
load('nlu/soplang-nlu.mjs')
const nlu=await import(new URL('nlu/soplang-nlu.mjs',root))
const bytes=Uint8Array.from(load('nlu/'+reader+'.zip')).buffer
const engine=await nlu.createReader({strategy:nlu[reader],readings:1,
  ...(reader==='rvss'?{modelUrl:bytes}:{modelURL:bytes})})
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const records=[]
const forms=[['second-place','second-place'],['second place','second place'],
  ['"second place"','second place'],['"second-place"','second-place'],['“second place”','second place'],
  ["'second place'",'second place'],['second‑place','second‑place'],['sexond-place','sexond-place']]
const contexts=[['ordinal','Can the ',' node from the right be blue?'],
  ['name','Make ',' blue.'],['new','Add a node named ','.'],['edge','Connect ',' to API.']]
try{
  for(const [context,left,right] of contexts)for(const [form,spelling] of forms){
    const text=left+form+right
    const row={context,form,spelling,text}
    records.push(row)
    try{
      const result=await engine.propose(text)
      row.sop=result.candidates[0]?.sop
      if(!row.sop){row.error=result.error??'No SOP reading';continue}
      const values=perception(active.lib.config,sentences(row.sop),1)
        .filter(w=>w.type==='vm.value').map(w=>get(w,'text'))
      row.values=values
      row.exact=values.includes(spelling)
      row.exactWithDelimiters=values.includes(form)
    }catch(e){row.error=e.message}
  }
}finally{await engine.close();await active.lib.close()}
const dest=new URL('../../../tests/lineage/simulation/lookup41/'+reader+'-punctuation.json',import.meta.url)
const data=JSON.stringify({release:release.release,version:release.versions[reader],files,reader,records},null,2)+'\n'
if(existsSync(dest))assert.equal(data,readFileSync(dest,'utf8'))
else writeFileSync(dest,data,{flag:'wx'})
console.log(reader,records.length,'exact inner literal',records.filter(r=>r.exact).length,'errors',records.filter(r=>r.error).length)
