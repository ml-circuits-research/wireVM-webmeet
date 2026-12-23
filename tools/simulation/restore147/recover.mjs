// Replay only the public SOP validation and source-order functions on the
// original training reading. No generated parse and no reconstructed name.
import {createInterface} from 'node:readline'
import {validateSyntax} from '../../../../soplang-nlu/lib/syntax.mjs'
import {sourceOrder} from '../../../../soplang-nlu/lib/source-order.mjs'
import {preserveLiterals} from '../../../../soplang-nlu/lib/literal-spans.mjs'
import {align} from '../spans132/align.mjs'

export function recover(bins,{text,sop,keys}){
  if(!text||!sop)return {result:'missing'}
  const check=validateSyntax(text,sop)
  if(!check.valid)return {result:'invalid',findings:check.findings.map(x=>x.code)}
  const candidate=preserveLiterals(text,{check,sop})
  if(candidate.sop!==sop)return {result:'changedLiteral'}
  const order=sourceOrder(text,candidate)
  if(!order.length)return {result:'empty'}
  const {data,counts}=align(bins,{order,keys})
  if(data.spans.length!==keys.length)return {result:'notAligned',counts}
  return {result:'complete',data}
}

if(import.meta.main){
  for await(const line of createInterface({input:process.stdin})){
    const {bins,rows}=JSON.parse(line)
    process.stdout.write(JSON.stringify(rows.map(x=>recover(bins,x)))+'\n')
  }
}
