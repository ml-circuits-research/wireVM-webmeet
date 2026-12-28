// chunker-translate.mjs: passes syntacticChunker readings straight through to model.run (and converts pre-built
// messages.mjs rows by looking up their raw text via compare3/texts.mjs and running syntacticChunker, never reading
// their saved syntax or sourceOrder).
export * from '../../../models/common/training/translate.mjs?original'
import {sentences as original} from '../../../models/common/training/translate.mjs?original'
import {textOf} from './texts.mjs'
import {readChunked} from './chunker-reader.mjs'

export const sentences=(sop,order)=>{
  if(order?.fromChunker)return order
  const text=Array.isArray(order)?textOf(order):undefined
  if(text!==undefined)return readChunked(text)
  return original(sop,order)
}
