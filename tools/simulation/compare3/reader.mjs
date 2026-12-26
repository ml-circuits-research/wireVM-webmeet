// The reader of the released site, which also notes the text of what it read.
import * as reader from '../rootcause161/reader.mjs?original'
import {keep} from './texts.mjs'
export const {readerId,readReply,close,actualBundle}=reader
export async function aligned(text){
  const r=await reader.aligned(text)
  keep(r.sourceOrder,text)
  return r
}
