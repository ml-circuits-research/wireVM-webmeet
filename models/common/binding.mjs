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

export function argumentProjection(files,config){
  const {tensors,binding}=files.get('manifest.json')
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
  return query=>{
    const atoms=new Map()
    function atom(id){
      if(!atoms.has(id))atoms.set(id,atomBytes(id,dim))
      return atoms.get(id)
    }
    const terms=query.map(([r,id])=>[r,atom(id)])
    return (op,slot,candidate)=>{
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
      return sum
    }
  }
}
