// Reconstruct a shuffled anonymous reading order from the archived writer logs.
// Use a per-visitor permutation and interleave visitors before grouping for SOL.
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {digest} from '../../interview/sol.mjs'
import {roster,base,prompt,validate} from './write.mjs'
import {rate} from './rate.mjs'
import {decode} from '../writer-json.mjs'

// Keep original failures intact. The second extraction accepts missing
// author hints while retaining every byte of the actual visitor response.
function recover(raw,v){
  const {answers}=decode(raw)
  const missing=[]
  for(const row of answers){
    if(!Object.hasOwn(row,'extra')){
      missing.push(row.id)
      row.extra=[]
    }
  }
  const restored=validate(JSON.stringify({answers}),v)
  return {restored,missing}
}
const hash=obj=>digest(JSON.stringify(obj))
const json=async path=>JSON.parse(await readFile(path))
const lines=async path=>(await readFile(path,'utf8')).trim().split('\n').filter(Boolean).map(JSON.parse)
export async function order(folder){
  const req=await json(join(folder,'prompts.json'))
  const api=await json(join(folder,'writer.json'))
  const raw=await lines(join(folder,api.id+'.author.jsonl'))
  assert.equal(raw.length,req.ids.length)
  assert.equal(api.total,req.ids.length)
  const stacks=[],failed=[],recovered=[]
  for(const [i,id] of req.ids.entries()){
    const v=roster.find(r=>r.id===id)
    assert.deepEqual(req.prompts[i],prompt(v))
    const item=await json(join(folder,id+'.json'))
    const r=raw.find(r=>r.visitor===id)
    assert(r&&item.i===i&&item.id===id)
    const {system,text}=req.prompts[i]
    assert.equal(r.request,hash({model:api.model,system,messages:[{role:'user',content:text}],max_tokens:req.maxTokens,stream:false}))
    if(r.error){assert(item.error);failed.push(id);continue}
    assert.equal(api.model,r.model)
    assert.equal(r.stop,'end_turn')
    assert.equal(digest(r.raw),item.hash)
    let answers=item.answers
    if(item.error){
      assert.throws(()=>validate(r.raw,v))
      try{
        const {restored,missing}=recover(r.raw,v)
        assert(missing.length)
        recovered.push({visitor:id,missingHints:missing})
        answers=restored
      }catch{failed.push(id);continue}
    }else assert.deepEqual(validate(r.raw,v),answers)
    stacks.push(answers.map(a=>({...a,visitor:id})).sort((a,b)=>hash([731,id,a.id]).localeCompare(hash([731,id,b.id]))))
  }
  stacks.sort((a,b)=>hash([731,a[0].visitor]).localeCompare(hash([731,b[0].visitor])))
  const rows=Array.from({length:54},(_,i)=>stacks.map(s=>s[i])).flat()
  const seen=new Set(rows.map(r=>r.visitor+'/'+r.id))
  assert.equal(seen.size,rows.length)
  return {rows,failed,recovered}
}
export function lengthSummary(rows){
  const totals={}
  for(const row of rows){
    const v=roster.find(v=>v.id===row.visitor)
    const key={1:'low',2:'low',4:'high',5:'high'}[v.reference[row.id]]??'unspecified'
    const cell=totals[key]??={total:0,words:0,short:0,medium:0,long:0,matched:0}
    cell.total++
    cell.words+=row.words
    cell[row.length]++
    if(row.length===row.target)cell.matched++
  }
  return totals
}
if(import.meta.main){
  const [batch,mode]=process.argv.slice(2)
  assert(/^[a-z0-9-]+$/.test(batch)&&['audit','rate'].includes(mode))
  const folder=join(base,batch)
  const {rows,failed,recovered}=await order(folder)
  const summary={failed,recovered,answers:rows.length,totals:lengthSummary(rows)}
  console.log(summary)
  if(mode==='rate'){
    assert(rows.length)
    const inputs=rows.map(({question,reply,id})=>({question,reply,id}))
    await writeFile(join(folder,'anonymous-order.json'),JSON.stringify({...summary,
      keys:rows.map(({visitor,id})=>[visitor,id]),input:hash(inputs)})+'\n',{flag:'wx'})
    const r=await rate(join(folder,'blind'),inputs)
    console.log(r.id,'successful',r.done,'failed',r.failed)
  }
}
