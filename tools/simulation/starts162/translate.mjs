// The released chat may hand several separately ordered sentences to one
// part. Accept one source order per sentence, and optional syntacticChunker chunks. Everything else is unchanged.
export * from '../../../models/common/training/translate.mjs?original'
import {sentences as original,decode} from '../../../models/common/training/translate.mjs?original'
import {reading} from '../../../wireVMTools/common/wires.mjs'
export const sentences=(sop,order,chunks)=>{
  if(order?.fromChunker)return order
  const list=Array.isArray(order?.[0])
    ?sop.split(' || ').map((s,i)=>reading(decode,s,order[i])):original(sop,order)
  if(chunks){
    const groups=Array.isArray(chunks[0])?chunks:[chunks]
    for(let i=0;i<list.length;i++){
      list[i].chunks=groups[i]
      list[i].fromChunker=true
    }
    list.fromChunker=true
  }
  return list
}
