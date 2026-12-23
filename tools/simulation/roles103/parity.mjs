// Exercise the existing browser graph gather using exact synthetic dyadic
// values. No archive weights, model inference, or prompt text are involved.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {messages} from '../../../models/common/propagation.mjs'

const sha=body=>createHash('sha256').update(body).digest('hex')
const check=x=>sha(JSON.stringify(x))
const ids=roles=>new Map(roles.map((k,i)=>[k,i+1]))
const lookup=(table,code)=>table.get(code)??0
const shared=direction=>Float32Array.from([1,-2,3,-4],v=>v*(direction?1:-1)/8)
function synthetic(before,after,edges,n){
  const input=Array.from({length:n},(_,i)=>({edges:[],
    x:Float32Array.from([1,2,-1,3],v=>v*((i%7)-3)/16)}))
  const old=ids(before),now=ids(after)
  const width=2*(before.length+1)
  const inherited=Array.from({length:width},(_,index)=>index<2?shared(index):
    Float32Array.from([1,2,3,4],v=>v*((index%9)-4)/32))
  const enlarged=[...inherited,...Array.from({length:2*(after.length-before.length)},(_,i)=>
    inherited[i%2].slice())]
  const mapping=[]
  for(const [src,dst,code] of edges){
    assert(Number.isSafeInteger(src)&&Number.isSafeInteger(dst)&&src>=0&&dst>=0&&src<n&&dst<n)
    const a=lookup(old,code),b=lookup(now,code)
    if(a)assert.equal(a,b)
    assert.deepEqual(inherited[2*a],enlarged[2*b])
    assert.deepEqual(inherited[2*a+1],enlarged[2*b+1])
    input[src].edges.push([dst,code])
    mapping.push([src,dst,a,b])
  }
  const a=messages(input,old,k=>inherited[k],2)
  const b=messages(input,now,k=>enlarged[k],2)
  assert.deepEqual(a,b)
  return {mapping:check(mapping),links:edges.length,addresses:a.size}
}

export function parity(doc,prefix){
  assert.equal(doc.version,'roles103.train-visible.v1')
  const {roles,before,added}=doc
  assert.deepEqual(roles,[...before,...added])
  assert.equal(new Set(roles).size,roles.length)
  assert.deepEqual([...added].sort((a,b)=>a-b),added)
  const active=doc.coverage.filter(r=>r.links).map(r=>r.code)
  const unseen=active.filter(code=>!before.includes(code))
  assert.deepEqual(added,unseen)
  let unknown=1
  while(roles.includes(unknown))unknown++
  const keys=[...roles,unknown]
  const result={roles:check(roles),unknown,
    all:synthetic(before,roles,keys.map((code,i)=>[2*i,2*i+1,code]),2*keys.length)}
  if(prefix)result.prefix=synthetic(before,roles,prefix.edges,prefix.size)
  return result
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const doc=JSON.parse(readFileSync(process.argv[2],'utf8'))
  const prefix=process.argv.includes('--prefix')?JSON.parse(readFileSync(0,'utf8')):undefined
  console.log(JSON.stringify(parity(doc,prefix)))
}
