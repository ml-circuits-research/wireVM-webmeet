// Inspect both live registries before joining any training or benchmark records.
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import demo from '../../../../nlu-demo/docs/build/manifest.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'
const root=new URL('../../../tests/lineage/simulation/',import.meta.url)
const read=async path=>JSON.parse(await readFile(new URL(path,root)))
const vocabulary=await read('coverage/classes.json')
const {menu}=await read('order32/scene/input1.json')
let result
const contracts=[]
for(const mode of ['toolVSS','wireVSS']){
  for(const input of ['public','input1','input4']){
    const {runtime}=await openModel(mode,{weights:false,observer:'typed'})
    try{
      if(input!=='public')runtime.inputCondition=input
      const selected=await policy(runtime,'frozen')
      const cfg=selected.lib.config
      if(input==='public')assert.equal(cfg.dataset,demo.active[mode].dataset)
      if(input==='input4')assert.equal(cfg.dataset,vocabulary.dataset)
      if(input==='input1')assert.equal(cfg.dataset,menu.dataset)
      for(const key of ['ops','slots','domain'])assert.deepEqual(cfg[key],menu[key])
      assert.deepEqual(cfg.classes,vocabulary.classes)
      assert.deepEqual(cfg.public.map(({type,id})=>({id,type})),vocabulary.catalog)
      const operations=cfg.ops.map((op,i)=>{
        const slots=cfg.slots[i].map((key,j)=>({key,types:cfg.classes.filter((t,k)=>cfg.domain[i][j][k])}))
        let owner='control',error
        if(op){
          owner=selected.tools.owner(op)??null
          try{selected.tools.check(op)}catch(e){error=e.message}
        }
        return {index:i,op:op??'STOP',owner,slots,...(error?{error}:{})}
      })
      contracts.push({mode,input,dataset:cfg.dataset})
      if(result)assert.deepEqual(result,operations)
      result=operations
    }finally{await runtime.lib.close()}
  }
}
await closeReader()
const data={release:demo.release,contracts,operations:result,constants:vocabulary.catalog}
if(process.argv.includes('--check'))assert.deepEqual(await read('product38/menu.json'),data)
else await writeFile(new URL('product38/menu.json',root),JSON.stringify(data,null,2)+'\n',{flag:'wx'})
console.log(result.length,contracts.length,result.filter(t=>t.error))
