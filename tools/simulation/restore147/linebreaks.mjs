// The older generator stored SOP wire declarations on a single line.
// Format only complete wire boundaries and verify the entire token stream
// (including the order of interleaved attributes) before validating again.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {parse} from '../../../wireVMTools/common/parser.mjs'
import {recover} from './recover.mjs'

function declarations(sop){
  return parse(sop,{ordered:true}).map(w=>[w.id,w.type,w.slots??[]])
}

export function lines(sop){
  const old=declarations(sop)
  const converted=old.map(([id,type,slots])=>
    ['@'+id,type,...slots.map(([key,v])=>key+'='+v)].join(' ')).join('\n')
  assert.deepEqual(declarations(converted),old)
  return converted
}

export function replay(bins,item){
  let sop
  try{sop=lines(item.sop)}
  catch(e){
    if(e.constructor.name==='SopError')return {result:'invalidWire'}
    throw e
  }
  return recover(bins,{...item,sop})
}

if(import.meta.main){
  for await(const line of createInterface({input:process.stdin})){
    const {bins,rows}=JSON.parse(line)
    process.stdout.write(JSON.stringify(rows.map(row=>replay(bins,row)))+'\n')
  }
}
