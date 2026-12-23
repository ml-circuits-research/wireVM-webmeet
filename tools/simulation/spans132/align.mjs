// Offline bridge from archived current SOP sourceOrder to packed numeric
// addresses. There are no board, operation, label or previous decision inputs.
import {createInterface} from 'node:readline'
import {pathToFileURL} from 'node:url'
import {hasher,seed} from '../../../models/common/encoder.mjs'
import {handle} from '../../../wireVMTools/common/wires.mjs'
import {literalSpans,tokenCoordinates} from './literals.mjs'

export function align(bins,{order,keys}){
  const sentences=[{sourceOrder:order}]
  const data={...tokenCoordinates(sentences),spans:[]}
  const counts={noCoordinate:0,ambiguous:0,bucketMismatch:0,duplicateKey:0}
  if(!data.length)return {data,counts}
  const {length,spans}=literalSpans(sentences)
  if(length!==data.length)throw Error('Mismatched SOP source length')
  const pair=hasher(bins),wanted=new Set(keys.map(k=>k[1]))
  const index=new Map(),used=new Set(),duplicate=new Set()
  for(const [id,ranges] of spans){
    const [a,b]=ranges[0]
    const value=order.slice(a,b).map(p=>p.value).join(' ')
    const name=seed('v'+value)
    if(!wanted.has(name))continue
    if('literal.'+handle(value)!==id)throw Error('Non-reproducible literal ID')
    const [,hash,bucket]=pair('value',value)
    if(!index.has(hash))index.set(hash,new Map())
    const table=index.get(hash)
    if(table.has(bucket))table.set(bucket,null)
    else table.set(bucket,ranges)
  }
  for(const [,hash,bucket] of keys){
    const key=hash+':'+bucket
    if(used.has(key))duplicate.add(key)
    used.add(key)
  }
  for(const [address,hash,bucket] of keys){
    const table=index.get(hash),ranges=table?.get(bucket)
    if(duplicate.has(hash+':'+bucket))counts.duplicateKey++
    else if(!table)counts.noCoordinate++
    else if(ranges===null)counts.ambiguous++
    else if(!ranges)counts.bucketMismatch++
    else data.spans.push([address,ranges])
  }
  return {data,counts}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for await(const line of createInterface({input:process.stdin})){
    const {bins,rows}=JSON.parse(line)
    process.stdout.write(JSON.stringify(rows.map(row=>align(bins,row)))+'\n')
  }
}
