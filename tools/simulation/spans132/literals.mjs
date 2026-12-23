// Numeric coordinates for exact SOP spellings. The caller supplies current
// sourceOrder arrays, just as it does for wireVMTools/common/source-order.mjs.
// An address may have multiple intervals. No occurrence is preferred.
import {handle} from '../../../wireVMTools/common/wires.mjs'
import {seed} from '../../../models/common/encoder.mjs'

// The first/last bits apply to each supplied SOP sentence, independent of the
// boundary and literal markers inside it. No punctuation is inferred.
export function tokenCoordinates(sentences){
  const tokens=[],flags=[]
  const unavailable=()=>({length:0,tokens:[],flags:[]})
  if(!Array.isArray(sentences)||!sentences.length)return unavailable()
  for(const sentence of sentences){
    const parts=sentence?.sourceOrder
    if(!Array.isArray(parts)||!parts.length)return unavailable()
    for(let i=0;i<parts.length;i++){
      const p=parts[i]
      if(!p||typeof p.value!=='string'||!p.value)return unavailable()
      tokens.push(seed('v'+p.value))
      flags.push((p.symbol?1:0)|(p.boundary?2:0)|(p.literal?4:0)|
        (i===0?8:0)|(i===parts.length-1?16:0))
    }
  }
  return {length:tokens.length,tokens,flags}
}

/**
 * Half-open indices into concatenated sourceOrder entries. A quoted name
 * provided as one entry occupies one position. Never span sentence breaks.
 * The optional set restricts work to addresses already offered by the VM.
 */
export function literalSpans(sentences,wanted=null){
  const spans=new Map()
  const unavailable=()=>({length:0,spans:new Map()})
  if(!Array.isArray(sentences)||!sentences.length)return unavailable()
  let limit=Infinity
  if(wanted!=null){
    limit=0
    for(const id of wanted)limit=Math.max(limit,id.length)
  }
  let length=0
  const join=handle(' ')
  for(const sentence of sentences){
    const parts=sentence?.sourceOrder
    if(!Array.isArray(parts)||!parts.length)return unavailable()
    const encoded=[]
    for(const p of parts){
      if(!p||typeof p.value!=='string'||!p.value)return unavailable()
      encoded.push(handle(p.value))
    }
    for(let start=0;start<parts.length;start++){
      let id='literal.'
      for(let end=start;end<parts.length;end++){
        const part=parts[end]
        if(end>start&&(part.boundary||part.symbol))break
        id+=(end===start?'':join)+encoded[end]
        if(id.length>limit)break
        if(!wanted||wanted.has(id)){
          if(!spans.has(id))spans.set(id,[])
          spans.get(id).push([length+start,length+end+1])
        }
        if(part.symbol)break
      }
    }
    length+=parts.length
  }
  return {length,spans}
}
