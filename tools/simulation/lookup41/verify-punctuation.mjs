// Replay the archived 32 inputs per reader on a fresh portable build.
// Use the same weights and first reading. The reader supplies every spelling.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {get,perception} from '../../../wireVMTools/common/wires.mjs'
import {policy} from '../arms.mjs'

const dir=new URL('../../../tests/lineage/simulation/lookup41/',import.meta.url)
const root=new URL('../../../../soplang-nlu/portableLib/dist/',import.meta.url)
const hash=b=>createHash('sha256').update(b).digest('hex')
const files={}
function load(k){
  const b=readFileSync(new URL(k,root))
  files[k]=hash(b)
  return b
}
globalThis.fetch=async path=>{
  const url=new URL(path)
  assert(url.href.startsWith(root.href))
  return new Response(load(url.href.slice(root.href.length)))
}
load('soplang-nlu.mjs')
const nlu=await import(new URL('soplang-nlu.mjs',root))
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
try {
  for(const reader of ['rvss','brainvss']){
    const input=readFileSync(new URL(reader+'-punctuation.json',dir))
    const before=JSON.parse(input),records=[]
    const bytes=Uint8Array.from(load(reader+'.zip')).buffer
    assert.equal(files[reader+'.zip'],before.files['nlu/'+reader+'.zip'])
    assert.equal(files['soplang-nlu-assets.zip'],before.files['nlu/soplang-nlu-assets.zip'])
    const engine=await nlu.createReader({strategy:nlu[reader],readings:1,
      ...(reader==='rvss'?{modelUrl:bytes}:{modelURL:bytes})})
    try{
      for(const {context,form,spelling,text} of before.records){
        const [row]=(await engine.propose(text)).candidates
        assert(row?.check.valid,text)
        const values=perception(active.lib.config,sentences(row.sop),1)
            .filter(w=>w.type==='vm.value').map(w=>get(w,'text'))
        records.push({context,form,spelling,text,sop:row.sop,literals:row.literals??[],values,
                      exact:values.includes(spelling),exactWithDelimiters:values.includes(form)})
      }
    }finally{await engine.close()}
    assert.equal(records.length,before.records.length)
    const name=reader+'-preserved-'+files['soplang-nlu.mjs'].slice(0,12)+'.json'
    const path=new URL(name,dir)
    const data=JSON.stringify({reader,version:before.version,source:hash(input),files,records},null,2)+'\n'
    if(existsSync(path))assert.equal(readFileSync(path,'utf8'),data)
    else writeFileSync(path,data,{flag:'wx'})
    console.log(name)
    for(const context of new Set(records.map(r=>r.context))){
      const count=rows=>rows.filter(r=>r.context===context&&r.exact).length
      console.log(context,count(before.records),count(records))
    }
  }
}finally{await active.lib.close()}
