// The released chat may hand several separately ordered sentences to one
// part. Accept one source order per sentence. Everything else is unchanged.
export * from '../../../models/common/training/translate.mjs?original'
import {sentences as original,decode} from '../../../models/common/training/translate.mjs?original'
import {reading} from '../../../wireVMTools/common/wires.mjs'
export const sentences=(sop,order)=>Array.isArray(order?.[0])
  ?sop.split(' || ').map((s,i)=>reading(decode,s,order[i])):original(sop,order)
