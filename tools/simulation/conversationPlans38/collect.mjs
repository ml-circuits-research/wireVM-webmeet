// Author transport only. Preserve every raw attempt, including extra JSON objects and missing keys.
import {load,file} from '../backward31/core.mjs'
import {assert,hash,join,put,read,readFile,digest} from '../profile31/common.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const [campaign,output,flag]=process.argv.slice(2)
const folder='subscription/'+campaign+'/'
const plans=load(folder+'plans.jsonl'),jobs=load(folder+'inputs.jsonl')
const map=new Map(plans.map(p=>[p.id,p]))
const rows=[],parts=[]
for(const {i,body,ids} of jobs){
  const path=folder+'part-'+i+'.jsonl'
  const [receipt]=load(path)
  assert.equal(receipt.request,hash(body))
  assert.deepEqual(receipt.ids,ids)
  let replies=receipt.output??[],transport='original'
  if(receipt.error&&receipt.code===0&&receipt.model&&receipt.num_turns===1){
    const objects=[]
    for(const s of receipt.raw.split('\n')){
      try{
        const {messages}=JSON.parse(s)
        if(Array.isArray(messages)&&messages.length===ids.length&&
           ids.every((_,j)=>messages.filter(t=>t.key===j).length===1))objects.push(messages)
      }catch{}
    }
    if(objects.length===1){
      transport='one complete JSON line with all assigned keys'
      replies=ids.map((_,j)=>objects[0].find(t=>t.key===j))
    }else transport='invalid transport'
  }
  const missing=[]
  for(const [key,id] of ids.entries()){
    const {input,...spec}=map.get(id)
    const candidate=replies[key]
    const fields=campaign==='returnbalanced38'?['say','withdraw','label','draw','resume']:['say']
    const authored=Object.fromEntries(fields.map(k=>[k,typeof candidate?.[k]==='string'?candidate[k]:null]))
    if(!Object.values(authored).every(Boolean))missing.push(id)
    rows.push({...spec,origin:{campaign,part:i,key,transport},...authored})
  }
  parts.push({part:i,sha256:digest(await readFile(file(path))),transport,missing,error:receipt.error})
}
assert.equal(rows.length,plans.length)
const report={campaign,plans:hash(plans),jobs:hash(jobs),parts,total:rows.length,unavailable:parts.flatMap(p=>p.missing).length}
const dir=join(file('../conversationPlans38'),output)
await mkdir(dir,{recursive:true})
const data=rows.map(t=>JSON.stringify(t)).join('\n')+'\n'
const manifest=join(dir,'transport.json'),contents=join(dir,'source.jsonl')
if(flag==='--check'){
  assert.deepEqual(await read(manifest),JSON.parse(JSON.stringify(report)))
  assert.equal((await readFile(contents,'utf8')),data)
}else{
  await put(manifest,report)
  await writeFile(contents,data,{flag:'wx'})
}
console.log(campaign,rows.length,'missing records',report.unavailable,'inputs',digest(data))
