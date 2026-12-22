// Target only original training combinations for which no current utterance passed the SOP reader.
import {createReadStream} from 'node:fs'
import {createGunzip} from 'node:zlib'
import {createInterface} from 'node:readline'
import {dispatch} from './author.mjs'
import {load,rng,shuffled,file} from '../backward31/core.mjs'
import {assert} from '../profile31/common.mjs'
const plans=load('subscription/multiaxis38/plans.jsonl')
const unresolved=new Set(plans.map(p=>p.id))
const lastFailure=new Map()
for(const name of ['multi','multiFill']){
  const prefix='../conversationPlans38/'+name+'/'
  const input=new Map(load(prefix+'source.jsonl').map(q=>[q.id,q]))
  const stream=createReadStream(file(prefix+'records.jsonl.gz')).pipe(createGunzip())
  let count=0
  for await(const line of createInterface({input:stream})){
    const doc=JSON.parse(line)
    const original=input.get(doc.id)
    const id=original.retries??doc.id
    if(doc.accepted)assert(unresolved.delete(id))
    else lastFailure.set(id,{id:doc.id,stage:doc.failure?.stage})
    count++
  }
  assert.equal(count,input.size)
}
const items=plans.filter(p=>unresolved.has(p.id)).map(p=>({
  ...p,id:'short.'+p.id,retries:p.id,rejected:lastFailure.get(p.id)
}))
assert(items.length===unresolved.size&&items.every(p=>p.rejected.stage==='soplang-nlu'||p.rejected.stage==='source'))
const system='Write one new original English visitor answer per given key. Answer the real interview question. Use two or three short simple sentences, under thirty words in total. In the same concrete situation include evidence for every contrast: lean 1 strongly a, 2 mildly a, 3 concrete mixed evidence for both sides, 4 mildly b, 5 strongly b. No digits, rating terms or abstract definitions. Optional setting. Include the visitor words only. Return one JSON object with a messages array, one item per assigned key. Each item must have integer key and string say.'
if(items.length)dispatch('multishort38',shuffled(items,rng('multishort38')),system,10)
else console.log('Every plan already has an admitted reply')
