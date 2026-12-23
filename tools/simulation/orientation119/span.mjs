// Exact joins between the already supervised handles and existing SOP positions.
import {createInterface} from 'node:readline'
import {occurrences} from '../consistency114/alignment.mjs'
import {handle} from '../../../wireVMTools/common/wires.mjs'

function positions(order,queries){
  const result=new Map(queries.map(q=>[q,[]]))
  for(const [text,{body}] of occurrences(order,0)){
    const key='literal.'+handle(text)
    if(result.has(key))result.set(key,body)
  }
  return queries.map(q=>result.get(q))
}

const input=createInterface({input:process.stdin,crlfDelay:Infinity})
for await(const line of input){
  const rows=JSON.parse(line)
  process.stdout.write(JSON.stringify(rows.map(([order,queries])=>positions(order,queries)))+'\n')
}
