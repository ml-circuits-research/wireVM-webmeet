// JSON lines in, encoded live prefixes out. This adapter contains no domain logic.
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
import {openModel} from '../release.mjs'
import {constantFeatures,atomBytes} from '../encoder.mjs'
import {space} from '../space.mjs'
import {support} from '../../../wireVMTools/index.mjs'
import {parseProgram} from '../../../wireVMTools/common/vm.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {start,initial} from '../../../wireVMTools/diagram/scene.mjs'
import {restore,dump} from '../../../wireVMTools/common/state.mjs'
import {open,modelInputs} from '../../../wireVMTools/profiling/frames.mjs'
import {pair,translator,sentences,decode} from './translate.mjs'

const {runtime}=await openModel(process.argv[2],{weights:false})
const {host,lib}=runtime
const config=lib.config
const {ops,slots,classes,domain,positions,bins,dim,dataset}=config
const convert=translator(lib),links=space(config)
function symbol(type,f){
  const {linked,edges}=links(f)
  return JSON.stringify([type,linked,edges])
}
const constants=constantFeatures(config).map((f,i)=>symbol(Math.max(0,classes.indexOf(config.public[i].type)),f))
console.log(JSON.stringify({enabled:support.datasets,constants,
  config:{ops,slots,domain,positions,bins,dim,dataset,constants:constants.length}}))

async function encode(groups){
  const symbols=new Map(),ids=[],gold=[],lens=[],dev=[],domains=[]
  function record(row,enc,calls,blocks){
    if(row.example==='context')return
    const labels=calls.map((call,i)=>{
      support.check(call.type)
      const target=wireTarget(config,enc,call)
      enc.add(blocks[i])
      return target
    })
    for(const target of [...labels,wireTarget(config,enc,null)])gold.push([lens.length,...target])
    assert.ok(calls.length<=config.limit&&enc.features.length<=positions,'Sequence exceeds model limits')
    for(const [i,f] of enc.features.entries()){
      const key=symbol(enc.types[constants.length+i],f)
      if(!symbols.has(key))symbols.set(key,symbols.size)
      ids.push(symbols.get(key))
    }
    lens.push(enc.features.length)
    dev.push(row.split==='dev')
    domains.push(support.owner(calls[0].type))
  }
  function inspect({row,candidate,translated,seen,current}){
    const {enc}=modelInputs(lib,current,row.text,candidate)
    const blocks=seen.map((group,i)=>[candidate.published.find(w=>w.id==='t'+(i+1)),...group])
    record(row,enc,translated,blocks)
  }
  for(const group of groups){
    assert.ok(group.length&&group.every(r=>r.split===group[0].split&&['train','dev'].includes(r.split)))
    if(!group[0].module){
      const result=pair(host,lib,convert,group,inspect)
      if(result.failed)throw Error(JSON.stringify(result.failed))
      continue
    }
    let state=start(initial([]))
    for(const row of group){
      assert.equal(state.index,2*Number(row.turn))
      const tx=open(host,lib,decode,state,sentences(row.syntax))
      const {enc}=modelInputs(lib,state,row.text,tx)
      const calls=parseProgram(row.calls),blocks=[]
      for(const call of calls){
        const at=tx.published.length
        await tx.step(call)
        blocks.push(tx.published.slice(at))
      }
      const actual=tx.finish()
      assert.equal(actual.response,row.expected)
      state=restore(host,dump(host,actual.session))
      record(row,enc,calls,blocks)
    }
  }
  return {symbols:[...symbols.keys()],ids,gold,lens,dev,domains}
}
for await(const line of createInterface({input:process.stdin})){
  const data=JSON.parse(line)
  const reply=data.seeds?Buffer.concat(data.seeds.map(n=>atomBytes(n,dim))).toString('base64'):await encode(data)
  console.log(JSON.stringify(reply))
}
await lib.close?.()
