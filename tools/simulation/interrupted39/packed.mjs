// Feed only complete, accepted replay outputs to the shared training tensor packer.
import {createInterface} from 'node:readline'
import {createReadStream} from 'node:fs'
import {encoder} from '../../context/encode.mjs'
import {suite} from '../conversationPlans38/run.mjs'
import {assert} from '../profile31/common.mjs'

async function* rows(paths){
  for(const path of paths){
    const source=createReadStream(path)
    for await(const line of createInterface({input:source}))yield line
  }
}

const {active,close}=await suite(),codec=encoder(active)
const symbols=rows(process.argv.slice(2))
try{
  console.log(JSON.stringify(codec.header))
  for await(const line of createInterface({input:process.stdin})){
    const q=JSON.parse(line)
    if(q.seeds)console.log(JSON.stringify(codec.atoms(q.seeds)))
    else{
      assert(q.next)
      const row=await symbols.next()
      assert(!row.done)
      console.log(row.value)
    }
  }
  assert((await symbols.next()).done)
}finally{await close()}
