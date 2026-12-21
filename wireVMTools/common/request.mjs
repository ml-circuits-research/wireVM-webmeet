// Same next-wire inputs and commit boundary as compare/inference, with typed extensions.
import {open,modelInputs} from '../profiling/frames.mjs'
import {wireTarget} from './policy-contract.mjs'

export function expandedRequest(runtime,state,reading,text){
  const {extensions}=runtime.tools
  for(const extension of extensions){
    if(!extension.prepare)continue
    const prepared=extension.prepare(runtime,state)
    state=prepared.state
    const aliases=prepared.aliases??[]
    if(aliases.length){
      const {host,lib}=runtime,mem=new Map(lib.mem)
      for(const row of aliases){
        if(mem.has(row.id))throw Error('Repeated temporary alias')
        mem.set(row.id,row)
      }
      runtime={...runtime,host:{...host,public:[...host.public,...aliases]},lib:{...lib,mem}}
    }
  }
  const {host,lib,parse}=runtime
  let tx=open(host,lib,parse,state,reading)
  // The fourth legacy slot stays empty. Extensions receive no user message.
  for(const {wrap} of extensions)tx=wrap(runtime,state,reading,undefined,tx)
  const markers=[...tx.markers,...tx.initial??[]]
  const {enc,board}=modelInputs(lib,state,text,{state:tx.state,inputs:tx.inputs,markers})
  const observations=[],calls=[]
  let busy=false,closed=false
  function capacity(){
    if(enc.features.length>lib.config.positions)throw Error('Position budget exceeded')
    if(enc.handles.length>host.workingWires)throw Error('Working memory exceeded')
  }
  capacity()
  return {enc,board,observations,markers,
    async step(item){
      if(closed||busy)throw Error('Inactive request')
      busy=true
      try{
        if(calls.length>=lib.config.limit)throw Error('Operation limit exceeded')
        wireTarget(lib.config,enc,item)
        const offset=tx.published.length
        await tx.step(item)
        const block=tx.published.slice(offset)
        if(block[0]?.type!==item.type||block[0].id!=='t'+(calls.length+1))throw Error('Call publication mismatch')
        enc.add(block)
        capacity()
        calls.push(item)
        observations.push(...block)
      }catch(error){closed=true;throw error}
      finally{busy=false}
    },
    finish(){
      if(closed||busy)throw Error('Inactive request')
      closed=true
      wireTarget(lib.config,enc,null)
      const result=tx.finish()
      if(result.session.index!==state.index+2)throw Error('Unexpected turn increment')
      return {...result,calls,observations}
    }}
}
