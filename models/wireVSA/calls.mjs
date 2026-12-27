// The way out of wireVSA (owner, 27 December 2026, 07:30). The policy writes the call as the vector of its own wire, and the vector is cleaned by likeness:
// the tool among all tools, then each key of its schema among the values that the schema allows.
//   @t2 tool.draw-set target=$obj3 property=$p.shape value=$literal.star      TYPE*tool.draw-set + TARGET*HOLE2 + PROPERTY*shape + VALUE*star
// What a wire puts in a pair: its text, for a wire that only carries one (vm.value; a name is P1, P2 already); a fixed code of its own, for a wire known
// to every message; for any other a hole, counted from 1 among the wires of its class in the message. For each key, attention over the allowed wires says
// which one holds the value, asked with the state, the call as far as it is cleaned, and the key; its value is unbound, cleaned, and bound to the key.
// tools/simulation/starts162/calls.py fits the same.
import {atomBytes,seed} from '../common/encoder.mjs'
import {allowedPointer} from '../../wireVMTools/common/policy-contract.mjs'
import {vector,add,join,dot} from '../common/tensors.mjs'

const peak=x=>{let j=0;for(let i=1;i<x.length;i++)if(x[i]>x[j])j=i;return j}
const bind=(a,b)=>a.map((x,i)=>x*b[i])
// To the length of a vector of plus and minus one.
const levelled=x=>{const size=Math.sqrt(dot(x,x))||1e-12,root=Math.sqrt(x.length);return x.map(v=>v/size*root)}

export function calls({config,math,names}){
  if(!names)throw Error('The calls of wireVSA need the names of the keys')
  const {mat,ff,width}=math,dim=config.dim,atoms=new Map()
  function atom(id){
    let code=atoms.get(id)
    if(!code){
      code=vector(dim)
      if(id){const bytes=atomBytes(id,dim);for(let j=0;j<dim;j++)code[j]=((bytes[j>>3]>>>(j&7))&1)*2-1}
      if(atoms.size>8192)atoms.clear()
      atoms.set(id,code)
    }
    return code
  }
  const kind=atom(seed('rtype')).slice()
  const tools=config.ops.map(o=>bind(kind,atom(seed('v'+(o||'STOP')))))
  const slots=config.slots.map((keys,o)=>keys.map(key=>atom(seed('r'+JSON.stringify([config.ops[o],key,'ref',0]))).slice()))
  const asked=slots.map(row=>row.map(code=>mat('key',code)))
  const text=new Set(names.filter(([type,key])=>type==='vm.value'&&key==='text').map(name=>seed('r'+JSON.stringify([...name,0]))))
  const carried=wire=>{let own=0;for(const [role,value] of wire)if(text.has(role))own=value;return own}
  return function begin(known){
    const constants=known.map((wire,k)=>carried(wire)||seed('vKNOWN '+k)),held=constants.slice(),count=new Map()
    return (state,keys,rep)=>{
      while(held.length<constants.length+rep.features.length){
        const at=held.length,own=carried(rep.features[at-constants.length]),type=rep.types[at]
        if(!own)count.set(type,(count.get(type)??0)+1)
        held.push(own||seed('vHOLE '+type+' '+count.get(type)))
      }
      const first=mat('write',state),logits=Float32Array.from(tools,tool=>dot(first,tool)/Math.sqrt(dim)),op=peak(logits)
      const call=tools[op].slice(),chosen=[],scores=[]
      for(const [i,slot] of slots[op].entries()){
        const question=ff('query',join(join(state,mat('before',levelled(call))),asked[op][i])),allowed=[]
        for(let j=0;j<keys.length-1;j++)if(allowedPointer(config,op,i,rep.types,j))allowed.push([j,dot(question,keys[j])/Math.sqrt(width)])
        scores.push(Object.fromEntries(allowed.map(([j,z])=>[rep.handles[j],z])))
        if(!allowed.length)return {op,logits,chosen,scores,missing:i}
        // UNBIND of the wires, each by its share of the attention, then the likeness to every allowed value.
        const top=Math.max(...allowed.map(([,z])=>z)),value=vector(dim);let sum=0
        for(const [,z] of allowed)sum+=Math.exp(z-top)
        for(const [j,z] of allowed){const share=Math.exp(z-top)/sum,code=atom(held[j]);if(share>1e-9)for(let d=0;d<dim;d++)value[d]+=share*code[d]}
        let best=0,near=-Infinity
        for(const code of new Set(allowed.map(([j])=>held[j]))){const like=dot(value,atom(code));if(like>near){near=like;best=code}}
        // Of several wires with the same value, the one that the attention looked at most.
        const [at]=allowed.filter(([j])=>held[j]===best).reduce((a,b)=>b[1]>a[1]?b:a)
        chosen.push(at);add(call,bind(slot,atom(best)))
      }
      return {op,logits,chosen,scores}
    }
  }
}
