// Optional learned channels of the VSS argument inner product. Only numeric
// features from the ordinary SOP encoder enter this projection.
import {atomBytes,seed} from './encoder.mjs'

const valueCode=seed('rvalue')
const bits=Uint8Array.from({length:256},(_,i)=>{
  let n=0
  for(;i;i>>>=1)n+=i&1
  return n
})

export function valueRoles(f){
  const values=[]
  for(let j=4;j<f.length;j+=2){
    if(f[j][0]===valueCode)values.push([f[j-1][0],f[j-1][1]])
  }
  return values
}

export function inputRoles(values,input,start,end){
  const query=[]
  for(let i=start;i<end;i++)query.push(...values[i])
  for(let i=start;i<end;i++){
    for(const [target,role] of input[i].edges){
      if(target>=start&&target<end){
        for(const [,id] of values[target])query.push([-role,id])
      }
    }
  }
  return query
}

// Optional order channels for the learned pointer. These use the same
// numeric SOP atom IDs, graph references and causal addresses as the policy.
const channel=2**34
export function orderedPositions(values,input,world,start,end){
  const roles=new Map()
  for(let i=world;i<start;i++){
    for(const [s,u] of values[i]){
      if(!roles.has(u))roles.set(u,new Set())
      roles.get(u).add(s)
    }
  }
  const positions=[],spans=new Map()
  for(let i=start;i<end;i++){
    for(const [,u] of values[i]){
      positions.push([i-start,0])
      for(const s of roles.get(u)??[]){
        if(!spans.has(s))spans.set(s,[i-start,i-start])
        spans.get(s)[1]=i-start
      }
    }
  }
  for(let i=start;i<end;i++){
    for(const [target] of input[i].edges){
      if(target>=start&&target<end){
        for(const _ of values[target])positions.push([target-start,Math.sign(target-i)])
      }
    }
  }
  return {positions,length:end-start,spans:[...spans]}
}

export function argumentProjection(files,config){
  const {tensors,binding,argumentOrder}=files.get('manifest.json')
  const counted=argumentOrder==='counted'
  const linked=counted||argumentOrder==='linked'
  if(argumentOrder!==undefined&&(!binding||(!linked&&argumentOrder!=='order')))
    throw Error('Invalid argument order contract')
  const tensor=tensors['binding.weight']
  if(binding===undefined&&tensor===undefined)return
  if(!Array.isArray(binding)||!binding.length||tensor?.shape.length!==1||
     tensor.shape[0]!==binding.length)throw Error('Incorrect binding tensor dimensions')
  const weights=new Float32Array(files.get('weights'),tensor.offset,binding.length)
  const {dim,slots}=config
  const common=new Map()
  const local=slots.map(row=>row.map(()=>new Map()))
  for(const [i,key] of binding.entries()){
    if(!Array.isArray(key)||key.length!==4||!key.every(Number.isSafeInteger)||
       !Number.isFinite(weights[i]))throw Error('Invalid binding coefficient')
    const [op,slot,r,s]=key
    const channels=op===-1&&slot===-1?common:local[op]?.[slot]
    if(!channels)throw Error('Invalid binding coordinate')
    if(!channels.has(r))channels.set(r,new Map())
    if(channels.get(r).has(s))throw Error('Repeated binding coordinate')
    channels.get(r).set(s,weights[i])
  }
  const project=(query,order)=>{
    if(argumentOrder&&query.length!==order?.positions.length)throw Error('Invalid order features')
    const spans=argumentOrder&&new Map(order.spans)
    // One numeric history per request, indexed by address and earlier argument slot.
    const counts=counted?new Map():null
    const atoms=new Map()
    function atom(id){
      if(!atoms.has(id))atoms.set(id,atomBytes(id,dim))
      return atoms.get(id)
    }
    const terms=query.map(([r,id])=>[r,atom(id)])
    function extra(selected,candidate,index,current,prior){
      const weight=(r,s)=>(common.get(r)?.get(s)??0)+(selected.get(r)?.get(s)??0)
      let value=0
      if(linked){
        value+=weight(0,1)*Number(current.includes(index))
        value+=weight(0,2)*Number(prior.includes(index))
      }
      const uses=counts?.get(index)
      if(uses)for(const [i,count] of uses)value+=weight(0,3+i)*count
      for(let j=0;j<query.length;j++){
        const [r,id]=query[j]
        for(const [s,v] of candidate){
          if(id!==v)continue
          const [at,direction]=order.positions[j]
          const [lo,hi]=spans.get(s)??[at,at]
          const position=order.length>1?2*at/(order.length-1)-1:0
          const relative=hi>lo?2*(at-lo)/(hi-lo)-1:0
          const factors=[1,position,relative,direction,position*Number(prior.length>0),relative*Number(prior.length>0)]
          for(let i=0;i<factors.length;i++){
            const code=channel*(i+1)
            value+=factors[i]*(weight(code+r,s)+(r>0?weight(code,s):0))
          }
        }
      }
      return value
    }
    const score=(op,slot,candidate,index,current,prior)=>{
      const specific=local[op][slot]
      let sum=0
      for(const [r,a] of terms){
        const shared=common.get(r),selected=specific.get(r)
        if(!shared&&!selected)continue
        for(const [s,id] of candidate){
          const w=(shared?.get(s)??0)+(selected?.get(s)??0)
          if(!w)continue
          const b=atom(id)
          let distance=0
          for(let i=0;i<a.length;i++)distance+=bits[a[i]^b[i]]
          sum+=w*(1-2*distance/dim)
        }
      }
      if(argumentOrder)sum+=extra(specific,candidate,index,current,prior)
      return sum
    }
    if(counts)score.record=chosen=>{
      for(const [i,index] of chosen.entries()){
        if(!counts.has(index))counts.set(index,new Map())
        const uses=counts.get(index)
        uses.set(i,(uses.get(i)??0)+1)
      }
    }
    return score
  }
  project.ordered=argumentOrder!==undefined
  return project
}
