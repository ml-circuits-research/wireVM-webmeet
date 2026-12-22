// Standalone diagnostic only. Numeric encoder features, supplied addresses and a supervised slot.
import {seed,atomBytes} from '../../../../models/common/encoder.mjs'

const valueTag=seed('rvalue')
function literals(features){
  const pairs=[]
  for(let i=4;i<features.length;i+=2){
    if(features[i][0]===valueTag)pairs.push([features[i-1][0],features[i-1][1]])
  }
  return pairs
}

function count(x){
  x=x-((x>>>1)&0x55555555)
  x=(x&0x33333333)+((x>>>2)&0x33333333)
  return (((x+(x>>>4))&0x0f0f0f0f)*0x01010101)>>>24
}

export function probes(dim,pooled,roles){
  const cache=new Map()
  function vector(id){
    if(!cache.has(id))cache.set(id,new Uint32Array(atomBytes(id,dim).buffer))
    return cache.get(id)
  }
  function similarity(a,b){
    let distance=0
    for(let k=0;k<a.length;k++)distance+=count(a[k]^b[k])
    return 1-2*distance/dim
  }
  function matrix({rows}){
    const bySlot=new Map()
    for(const [action,argument,src,dst,w] of rows){
      const key=action+':'+argument
      if(!bySlot.has(key))bySlot.set(key,new Map())
      const block=bySlot.get(key)
      if(!block.has(src))block.set(src,new Map())
      block.get(src).set(dst,w)
    }
    return (op,slot)=>{
      const common=bySlot.get('-1:-1')
      const local=bySlot.get(op+':'+slot)
      return (r,s)=>(common?.get(r)?.get(s)??0)+(local?.get(r)?.get(s)??0)
    }
  }
  const base=matrix(pooled),projected=matrix(roles)
  return function predict(inputs,options,op,slot){
    const query=inputs.flatMap(literals).map(([r,v])=>[r,vector(v)])
    const weight=projected(op,slot),shared=base(op,slot)(0,0)
    const a=[],b=[]
    for(const candidate of options){
      let total=0,bound=0
      for(const [s,v] of literals(candidate)){
        const key=vector(v)
        for(const [r,u] of query){
          const z=similarity(u,key)
          total+=z
          bound+=weight(r,s)*z
        }
      }
      a.push(shared*total)
      b.push(bound)
    }
    return {pooled:a,roles:b}
  }
}
