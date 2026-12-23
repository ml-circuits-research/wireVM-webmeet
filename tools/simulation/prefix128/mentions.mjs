// Existing recorded SOP spans only. The source strings never reach prediction here.
import {createInterface} from 'node:readline'
import {seed} from '../../../models/common/encoder.mjs'
import {handle} from '../../../wireVMTools/common/wires.mjs'
import {occurrences} from '../consistency114/alignment.mjs'

for await(const line of createInterface({input:process.stdin})){
  const {order,hashes}=JSON.parse(line)
  const wanted=new Set(hashes),result={}
  for(const [value,{body}] of occurrences(order,0)){
    const code=seed('v'+value)
    if(!wanted.has(code))continue
    if(Object.hasOwn(result,code))result[code]=null
    else result[code]={key:'literal.'+handle(value),spans:body}
  }
  console.log(JSON.stringify(result))
}
