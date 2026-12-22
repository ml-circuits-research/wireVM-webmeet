// Keep all original responses. Retry only assignments without a usable author text.
// Run after the original writer has stopped. Plan IDs stay in the original split.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {file,put,load,mk,digest} from '../backward31/core.mjs'
import {answer} from '../author38/result.mjs'
const [writer,split='train',batch='32']=process.argv.slice(2)
const claude=['sonnet','haiku','opus'].includes(writer)
assert(claude||['sol','luna','terra'].includes(writer))
assert(['train','writer-transfer'].includes(split))
assert(Number.isInteger(+batch)&&+batch>0)
const training=split==='train'
const root='subscription/'+writer+(training?'mixed72':'mixdev72')+'/'
const campaign=writer+(training?'mixfill72':'mixcatch72')
const [proof]=load(root+'allocation.json'),packets=load(root+'inputs.jsonl')
assert.equal(digest(packets),proof.inputs)
assert.equal(proof.split,split)
const missing=[],receipts=[]
const {system}=packets[0].body
for(const p of packets){
  assert.equal(p.body.system,system)
  const tasks=JSON.parse(p.body.messages[0].content)
  const path=root+(claude?'part':writer)+'-'+p.i+'.jsonl'
  let items=[]
  if(existsSync(file(path))){
    const [record]=load(path)
    assert.deepEqual(p.ids,record.ids)
    assert.equal(record.request,digest(p.body))
    receipts.push([p.i,digest(record)])
    if(!claude||record.code===0&&record.num_turns===1&&record.model?.includes(writer))
      items=answer(record,p.ids).items
  }
  for(const [index,id] of p.ids.entries()){
    assert.equal(tasks[index].key,index)
    if(!items[index]?.say?.trim())missing.push({id,task:tasks[index]})
  }
}
if(!missing.length){console.log(campaign,'complete');process.exit(0)}
const parts=[]
for(let i=0;i<missing.length;i+=+batch){
  const block=missing.slice(i,i+ +batch)
  const content=JSON.stringify(block.map(({task},key)=>({...task,key})))
  parts.push({i:parts.length,ids:block.map(x=>x.id),body:{system,messages:[{role:'user',content}]}})
}
const dest='subscription/'+campaign+'/'
const stamp={campaign,writer,split,n:missing.length,plans:proof.plans,inputs:digest(parts),
  original:proof.inputs,receipts,packetSize:+batch}
mk(dest)
if(!existsSync(file(dest+'inputs.jsonl')))put(dest+'inputs.jsonl',parts)
if(!existsSync(file(dest+'allocation.json')))put(dest+'allocation.json',[stamp])
assert.equal(digest(load(dest+'inputs.jsonl')),stamp.inputs)
assert.deepEqual(load(dest+'allocation.json')[0],stamp)
console.log(campaign,stamp.n,parts.length)
