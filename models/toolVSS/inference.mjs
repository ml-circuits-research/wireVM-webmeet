import {localStrategy} from '../common/network.mjs'
import {add,join,vector} from '../common/tensors.mjs'

// A running sum of projected wires, combined with the current decision marker.
export const sequence=({width,layers,norm,ff})=>{
  if(layers)throw Error('Unexpected attention weights for toolVSS')
  return function begin(){
    const sum=vector(width)
    return (x,step)=>{
      add(sum,ff('project',x))
      const z=join(sum.map(a=>a/Math.sqrt(step+1)),x)
      return norm('read.4',ff('read',norm('read.0',z),1))
    }
  }
}

export const createStrategy=localStrategy('toolVSS',sequence)
