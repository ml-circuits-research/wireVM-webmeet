import {localStrategy} from '../common/network.mjs'
import {add,join,vector} from '../common/tensors.mjs'
import {sequence as attention} from '../wireVSS/inference.mjs'

// The small fast policy, whatever its reading: a transformer of few layers when the archive holds them, and otherwise a running sum of
// projected wires, combined with the current decision marker.
export const sequence=(math,options)=>{
  const {width,layers,norm,ff}=math
  if(layers>=5)throw Error('toolVSS reads with fewer layers than wireVSS')
  if(layers)return attention(math,options)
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
