// The way out of textVSA (owner, 27 December 2026, 13:07): one vector for the call, the vector of its own wire, written at once and cleaned by likeness:
// the tool among all tools, then each key of its schema among the wires that the schema allows.
//   @t2 tool.draw-set target=$obj3 property=$p.shape value=$literal.star
//     TYPE*tool.draw-set + TARGET*code of $obj3 + PROPERTY*code of $p.shape + VALUE*code of $literal.star
// The codes of TYPE, of the tools and of the keys are fixed. The code of a wire is made by the policy from what it read there.
// tools/simulation/starts162/textvsa.py fits the same.
import {atomBytes,seed} from '../common/encoder.mjs'
import {allowedPointer} from '../../wireVMTools/common/policy-contract.mjs'
import {dot,vector} from '../common/tensors.mjs'

const peak=x=>{let j=0;for(let i=1;i<x.length;i++)if(x[i]>x[j])j=i;return j}
const bind=(a,b)=>a.map((x,i)=>x*b[i])
const unit=x=>{const size=Math.sqrt(dot(x,x))||1e-12;return x.map(v=>v/size)}

export function calls({config,math}){
  const {mat,ff}=math,dim=config.dim
  const atom=text=>{const bytes=atomBytes(seed(text),dim),code=vector(dim);for(let j=0;j<dim;j++)code[j]=((bytes[j>>3]>>>(j&7))&1)*2-1;return code}
  const kind=atom('rtype'),tools=config.ops.map(o=>bind(kind,atom('v'+(o||'STOP'))))
  const slots=config.slots.map((keys,o)=>keys.map(key=>atom('r'+JSON.stringify([config.ops[o],key,'ref',0]))))
  // A wire keeps its key, and so its code, while nothing new is linked with it.
  const codes=new WeakMap(),codeOf=key=>{let code=codes.get(key);if(!code)codes.set(key,code=unit(mat('point',key)));return code}
  return (state,keys,rep)=>{
    const call=unit(ff('write',state)),logits=Float32Array.from(tools,(tool,o)=>rep.disabledOps?.has(config.ops[o])?-Infinity:dot(call,tool)/Math.sqrt(dim)),op=peak(logits),chosen=[],scores=[]
    for(const [i,slot] of slots[op].entries()){
      const asked=bind(call,slot),near={};let best=-1,most=-Infinity
      for(let j=0;j<keys.length-1;j++)if(keys[j]&&allowedPointer(config,op,i,rep.types,j)){
        const like=near[rep.handles[j]]=dot(asked,codeOf(keys[j]))
        if(like>most){most=like;best=j}
      }
      scores.push(near)
      if(best<0){
        if(config.optional?.[config.ops[op]]?.includes(config.slots[op][i])){chosen.push(-1);continue}
        return {op,logits,chosen,scores,missing:i}
      }
      chosen.push(best)
    }
    return {op,logits,chosen,scores}
  }
}
