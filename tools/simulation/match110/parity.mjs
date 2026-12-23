// Compare the portable transform with a stream from archived numeric tensors.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {agreement,attachAgreement,version} from './runtime.mjs'

let rows=0,n=0
for await(const line of createInterface({input:process.stdin})){
  const {f,w,e,c,k,roles}=JSON.parse(line)
  const actual=agreement(f,w,i=>e[i],c)
  assert.deepEqual(actual,k)
  const inputs=Array.from({length:c},()=>({edges:[]})).concat(e.map(a=>({edges:a.slice()})))
  const expected=e.map(a=>a.slice())
  for(const [i,j,r] of k)expected[i].push([j+c,r])
  attachAgreement({version,roles},new Map(roles.map((x,i)=>[x,i+1])),inputs,
    {features:f,worldCount:w},c)
  assert.deepEqual(inputs.slice(c).map(q=>q.edges),expected)
  n+=actual.length
  rows++
}
console.log(JSON.stringify({rows,links:n}))
