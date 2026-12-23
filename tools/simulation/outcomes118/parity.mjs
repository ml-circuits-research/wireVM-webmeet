// In-memory structural fixtures from a registered training batch.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {indexFeatures,occurrences,outcomeKeys} from './runtime.mjs'

const {roles,description,constants,width,arity,batch}=JSON.parse(readFileSync(0,'utf8'))
const table=new Map(roles.map((code,i)=>[code,i+1]))
const index=indexFeatures(description,table.size)
const rows=description.features.length+arity-1
const row=(_,i)=>Float32Array.from({length:width},(_,j)=>(((i*width+j)%17)-8)/32)
const keys=outcomeKeys(description,table,constants,arity,{shape:[rows,width]},{width,row})
const order=(a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]
const result=[]
for(const [b,step] of batch.entries()){
  const input=Array.from({length:constants},()=>({edges:[]}))
  input.push(...step.edges.map(edges=>({edges})))
  const features=step.sizes.map(length=>({length}))
  const current=occurrences(input,features,constants,table,index)
  assert.deepEqual(current.sort(order),step.expected.sort(order))
  const evaluate=keys(input,{features})
  result.push(Array.from({length:arity},(_,i)=>{
    const q=Float32Array.from({length:width},(_,j)=>((((b*arity+i)*width+j)%11)-5)/16)
    const earlier=step.arguments.slice(0,i)
    while(earlier.at(-1)===-1)earlier.pop()
    assert(earlier.every(p=>p>=0))
    return Array.from(evaluate(q,earlier),v=>v/Math.sqrt(width))
  }))
}
console.log(JSON.stringify(result))
