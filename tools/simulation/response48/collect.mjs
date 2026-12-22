// Keep every receipt. Only a complete Opus message with the assigned key can
// be used to replay its training plan. No label is derived from the text.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {load,digest} from '../backward31/core.mjs'
import {answer} from '../author38/result.mjs'

const out=process.argv[2]
const entry=process.argv[3]==='entry'
const campaign=entry?'entryauthor49':'responseauthor48',folder='subscription/'+campaign+'/'
const packets=load(folder+'inputs.jsonl')
const plans=load(folder+'plans.jsonl')
const [pin]=load(folder+'allocation.json')
assert.equal(digest(plans),pin.plans)
assert.equal(digest(packets),pin.inputs)
const index=new Map(plans.map(p=>[p.id,p]))
const groups=entry?{entry:[]}:{infer:[],neutral:[],refusal:[]}
const seen=new Set(),failures=[]
for(const packet of packets){
  const [record]=load(folder+'part-'+packet.i+'.jsonl')
  assert.deepEqual(record.ids,packet.ids)
  assert.equal(record.request,digest(packet.body))
  const {items}=answer(record,packet.ids)
  for(const [key,id] of packet.ids.entries()){
    const p=index.get(id)
    assert(p.split==='train'&&!seen.has(id))
    seen.add(id)
    const item=items[key]
    if(!item?.say?.trim()||item.key!==key){failures.push(id);continue}
    assert(record.model.includes('opus'))
    const {axis,question,score,kind}=p
    groups[entry?'entry':kind].push({id,axis,question,score,...(entry?{parent:p.parent}:{}),say:item.say.trim(),origin:{campaign,index:packet.i,key}})
  }
}
assert.equal(seen.size,plans.length)
mkdirSync(out,{recursive:true})
for(const [kind,rows] of Object.entries(groups)){
  writeFileSync(join(out,kind+'.jsonl'),rows.map(x=>JSON.stringify(x)+'\n').join(''),{flag:'wx'})
  console.log(kind,rows.length)
}
writeFileSync(join(out,'missing.json'),JSON.stringify(failures,null,2)+'\n',{flag:'wx'})
console.log('missing',failures.length)
