// Convert one causal occurrence table to a compact binary training record.
import {createInterface} from 'node:readline'
import {once} from 'node:events'
import {mentions,context,sizes} from './features.mjs'

const zero=Buffer.alloc(0)
function emit({order,initial,blocks}){
  const {rows,labels}=mentions(order)
  const board=context(labels,initial)
  const states=[board.snapshot()]
  for(const block of blocks){
    board.advance(block)
    states.push(board.snapshot())
  }
  const count=states.reduce((n,{aliases,links})=>n+aliases.length+links.length,0)
  const size=12+labels.size*4+rows.length*(12+sizes.neighbors*2+sizes.geometry*4)+
    states.length*(8+labels.size*2*sizes.history)+8*count
  const buffer=Buffer.allocUnsafe(size)
  let p=0
  const uint=n=>{p=buffer.writeUInt32LE(n,p)}
  uint(labels.size);uint(rows.length);uint(states.length)
  for(const id of labels.keys())uint(id)
  for(const {index,a,b,words,x} of rows){
    uint(index);uint(a);uint(b)
    for(const w of words)p=buffer.writeUInt16LE(w,p)
    for(const f of x)p=buffer.writeFloatLE(f,p)
  }
  for(const {aliases,links,history} of states){
    uint(aliases.length);uint(links.length)
    for(const [id,u] of aliases){uint(id);uint(u)}
    for(const [u,v] of links){uint(u);uint(v)}
    for(const h of history)for(const x of h)p=buffer.writeUInt16LE(x,p)
  }
  if(p!==size)throw Error('Misaligned occurrence row')
  return buffer
}
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
  if(!process.stdout.write(line?emit(JSON.parse(line)):zero))await once(process.stdout,'drain')
}
