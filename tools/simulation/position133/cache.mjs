// Deterministic addresses only. One record per prefix, in physical order.
// Kept independent of operation classes, labels and even the argmax.
import {createInterface} from 'node:readline'
import {once} from 'node:events'
import {geometry,width,contexts} from './geometry.mjs'

async function emit(order,board,blocks){
  const state=geometry(order,board)
  const rows=state.snapshot().length
  const size=4+rows*(4+2*contexts+4*width)
  const out=Buffer.allocUnsafe(size*(1+blocks.length))
  let offset=0
  for(let j=0;j<=blocks.length;j++){
    if(j)state.record(blocks[j-1])
    offset=out.writeUInt32LE(rows,offset)
    for(const {id,tokens,x} of state.snapshot()){
      offset=out.writeUInt32LE(id,offset)
      for(const code of tokens)offset=out.writeUInt16LE(code,offset)
      for(const v of x)offset=out.writeFloatLE(v,offset)
    }
  }
  if(offset!==out.length)throw Error('Corrupt pointer feature stream')
  if(!process.stdout.write(out))await once(process.stdout,'drain')
}

for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
  const {order,board,blocks}=JSON.parse(line)
  await emit(order,board,blocks)
}
