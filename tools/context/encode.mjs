// Replay only training labels through the editor. The Python packer consumes the
// same operation, argument addresses, graph and STOP positions as the JS policy.
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {space} from '../../models/common/space.mjs'
import {constantFeatures,atomBytes} from '../../models/common/encoder.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../wireVMTools/common/policy-contract.mjs'
import {restore,dump} from '../../wireVMTools/common/state.mjs'
import {sentences} from '../../models/common/training/translate.mjs'

export function encoder(runtime){
  const config=runtime.lib.config
  const transform=space(config)
  const {positions,dataset,classes,bins,dim,ops,slots,domain}=config
  function symbol(kind,f){
    const {linked,edges}=transform(f)
    return JSON.stringify([kind,linked,edges])
  }
  const constants=constantFeatures(config).map((f,i)=>symbol(Math.max(0,classes.indexOf(config.public[i].type)),f))
  const header={constants,config:{positions,dataset,bins,dim,ops,slots,domain,constants:constants.length}}
  if(config.currentSlots)header.config.currentSlots=config.currentSlots
  function encode(rows){
    const symbols=new Map(),ids=[],gold=[],lens=[]
    for(const {enc,targets} of rows){
      assert(enc.features.length<=config.positions)
      for(const t of targets)gold.push([lens.length,...t])
      for(const [i,f] of enc.features.entries()){
        const key=symbol(enc.types[constants.length+i],f)
        if(!symbols.has(key))symbols.set(key,symbols.size)
        ids.push(symbols.get(key))
      }
      lens.push(enc.features.length)
    }
    return {symbols:[...symbols.keys()],ids,gold,lens}
  }
  return {encode,header,atoms:seeds=>Buffer.concat(seeds.map(n=>atomBytes(n,dim))).toString('base64')}
}
if(import.meta.main){
  const {runtime}=await openModel('wireVSS',{weights:false})
  const {host,lib}=runtime
  host.workingWires=lib.config.workingWires=8192
  host.positions=lib.config.positions=4096
  const codec=encoder(runtime)
  console.log(JSON.stringify(codec.header))
  try{
    for await(const line of createInterface({input:process.stdin})){
      const row=JSON.parse(line)
      if(row.seeds){console.log(JSON.stringify(codec.atoms(row.seeds)));continue}
      const session=restore(host,row.before)
      const tx=request(runtime,session,sentences(row.syntax))
      const targets=[]
      for(const item of row.calls){
        targets.push(wireTarget(lib.config,tx.enc,item))
        await tx.step(item)
      }
      targets.push(wireTarget(lib.config,tx.enc,null))
      assert.equal(tx.enc.features.length,row.positions)
      assert.equal(dump(host,tx.finish().session),row.after)
      console.log(JSON.stringify(codec.encode([{enc:tx.enc,targets}])))
    }
  }finally{await lib.close()}
}
