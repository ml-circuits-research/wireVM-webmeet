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
  // Falling back to the saved reading would measure the reader under the name of syntacticChunker (28 December, 02:01).
  if(Array.isArray(order))throw Error('No text known for this reading: the rows must stand in the .jsonl file named first')
  return original(sop,order)
}
