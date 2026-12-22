// Aggregate blind labels before policy evaluation. The reader never sees policy calls.
import {assert,root,read,join,put,digest,hash} from './common.mjs'
import {batches,check,readers} from './annotate.mjs'
import {collect} from './replies.mjs'
const [split,option]=process.argv.slice(2)
const dir=root(split)
const {result}=await read(join(dir,'replies.json'))
const syntax=await read(join(dir,'syntax.json'))
assert.equal(syntax.records.length,result.length)
const train=split==='development'?new Set((await read(join(root('train'),'replies.json'))).result.map(r=>r.hash)):new Set()
const {attempts,cost,records}=await collect(split,'blind')
const observed={}
for(const reader of readers(split)){
  const requests=batches(result,reader)
  for(const item of requests){
    const row=records.get(reader+'/'+item.key)
    assert(row,'Missing blind read '+item.key)
    const {answer,input,system,id}=row
    assert.equal(system,item.system)
    assert.deepEqual(input,item.input)
    check(answer,input.length)
    for(const [index,vote] of answer.votes.entries()){
      const key=item.keys[index]
      const v=vote==='?'?0:vote==='A'?item.signs[index]:-item.signs[index]
      ;(observed[key]??=[]).push({reader,id,batch:item.key,index,vote:v})
    }
  }
}
const counts={}
const labels=result.map((r,i)=>{
  const t=syntax.records[i]
  assert(t.key===r.key&&t.input===r.hash&&r.hash===digest(r.say))
  const out={key:r.key}
  if(r.axis){
    out.intended=({high:1,low:-1,unknown:0})[r.branch]
    out.readings=observed[r.key]
    assert.equal(out.readings.length,readers(split).length)
    out.supported=out.readings.every(x=>x.vote===out.intended)
    if(!out.supported)out.reason='blind-disagreement'
  }
  if(train.has(r.hash))out.reason='duplicate-new-training'
  if(t.error)out.readerError=t.error
  const k=r.writer+'/'+(r.branch??r.category)
  const c=counts[k]??={total:0,read:0,eligible:0}
  c.total++
  if(!out.readerError)c.read++
  if(!out.reason)c.eligible++
  return out
})
const value={split,attempts,cost,counts,labels}
const path=join(dir,'labels.json')
if(option==='--check')assert.deepEqual(await read(path),JSON.parse(JSON.stringify(value)))
else await put(path,value)
console.log(hash(labels),counts,cost)
