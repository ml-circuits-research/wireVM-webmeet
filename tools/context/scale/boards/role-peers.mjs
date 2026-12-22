// Numerical thought experiment only. Both slots are predicted independently.
import {seed} from '../../../../models/common/encoder.mjs'
import {space} from '../../../../models/common/space.mjs'
import {probes} from './role-probe.mjs'

const valueTag=seed('rvalue')
export function peers(config,first,second){
  const transform=space(config)
  const blank={rows:[]}
  const direct=probes(config.dim,blank,first)
  const graph=probes(config.dim,blank,second)
  return function setup(enc){
    const inputs=enc.features.slice(enc.worldCount,-1)
    const start=config.public.length+enc.worldCount
    const terms=inputs.flatMap(f=>transform(f).edges.flatMap(([address,role])=>{
      const src=inputs[address-start]
      if(!src)return []
      const copy=src.slice(0,3)
      for(let i=4;i<src.length;i+=2){
        if(src[i][0]===valueTag)copy.push([-role,src[i-1][1]],src[i])
      }
      return copy.length===3?[]:[copy]
    }))
    const augmented=inputs.concat(terms)
    return (options,action,slot)=>({
      peers:direct(inputs,options,action,slot).roles,
      linked:graph(augmented,options,action,slot).roles
    })
  }
}
