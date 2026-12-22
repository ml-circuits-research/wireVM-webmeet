// Numeric features of a candidate's incoming and outgoing graph. No text, handles or menu names.
export const width=96
export function sourceFeatures(types,edges,start,end,kind){
  const incoming=new Map(),frequency=new Map(),addresses=[]
  const index=new Map()
  for(let j=start;j<end;j++){
    for(const [k,r] of edges[j]){
      if(k<start||k>=end)continue
      if(!incoming.has(k))incoming.set(k,[])
      incoming.get(k).push([j,r])
    }
    if(types[j]===kind){
      addresses.push(j)
      for(const [k] of edges[j])frequency.set(k,(frequency.get(k)??0)+1)
    }
  }
  const unique=Array.from(frequency.keys()).sort((a,b)=>a-b)
  const norm=(x,n)=>n>1?x/(n-1):0
  const scale=n=>Math.log1p(Math.abs(n))*Math.sign(n)
  const roles=(x,offset,d)=>{
    for(const [,role] of d){
      const code=(role^(role>>>16))>>>0
      x[offset+(code%24)]+=1
    }
  }
  for(const [j,id] of addresses.entries()){
    const k=edges[id][0]?.[0]??-1
    const linked=edges[k]??[]
    const destinations=incoming.get(k)??[]
    const positions=linked.map(t=>t[0]).filter(t=>t>=start&&t<end)
    const loc=unique.indexOf(k)
    const prior=unique[loc-1],next=unique[loc+1]
    const d=addresses.filter(a=>edges[a][0]?.[0]===k)
    const x=new Float32Array(width)
    x.set([1,norm(j,addresses.length),norm(k-start,end-start),norm(loc,unique.length),
      scale(j),scale(addresses.length-1-j),scale(loc),scale(unique.length-1-loc),
      scale(frequency.get(k)??0),norm(d.indexOf(id),d.length),scale(linked.length),scale(destinations.length),
      scale(positions.filter(p=>p<k).length),scale(positions.filter(p=>p>k).length),
      scale(positions.filter(p=>frequency.has(p)).length),scale((incoming.get(id)??[]).length),
      scale(k-(prior??start)),scale((next??end)-k),
      norm((positions.length?Math.min(...positions):k)-start,end-start),
      norm((positions.length?Math.max(...positions):k)-start,end-start),
      scale(unique.length),scale(addresses.length),scale(end-start),scale(types[k]??0)])
    roles(x,48,linked)
    roles(x,72,destinations)
    index.set(id,{x,k,loc})
  }
  return (id,used,role)=>{
    const row=index.get(id)
    const x=row?row.x.slice():new Float32Array(width)
    const old=used.map(j=>index.get(j)).filter(Boolean)
    const last=old.at(-1)
    const seen=old.map(t=>t.loc)
    const where=row?.loc??0
    const gap=where-(last?.loc??0)
    x.set([Number(!row),scale(used.length),scale(old.length),Number(used.includes(id)),
      Number(old.some(t=>t.k===row?.k)),Number(!!last),scale(gap),Number(gap===1),
      scale(where-old.length),norm(old.length,unique.length),scale((row?.k??0)-(last?.k??0)),
      scale(where-(seen.length?Math.max(...seen):0)),scale(seen.filter(p=>p<where).length),
      scale(seen.filter(p=>p>where).length),scale(seen.filter(p=>p===where).length),1],24)
    x[40+role]=1
    return x
  }
}
export function sourceLayer(files,config){
  const options=files.get('manifest.json').sourceProjection
  const tensor=files.get('manifest.json').tensors['source.weight']
  if(!!options!==!!tensor)throw Error('Missing source tensor')
  if(!options)return
  const {roles,kind,dimensions,offset}=options
  if(!Array.isArray(roles)||roles.length>8||roles.length<1||dimensions!==width||
     !Number.isInteger(kind)||!Number.isInteger(offset))throw Error('Invalid source parameters')
  const numbers=new Float32Array(files.get('weights'),offset)
  if(tensor.offset!==offset||tensor.shape.join(',')!==String(numbers.length)||!roles.every(r=>
    Number.isInteger(r)&&config.domain[Math.floor(r/16)]?.[r%16]?.[kind]))throw Error('Invalid source role')
  if(numbers.length!==64*(width+1)+32*65+33||!numbers.every(Number.isFinite))throw Error('Invalid source tensor')
  return (types,input,start,end)=>{
    const features=sourceFeatures(types,input.map(v=>v.edges),start,end,kind)
    const prior=[]
    return {record(indices){prior.push(...indices)},score(op,slot,j,base){
      const r=roles.indexOf(op*16+slot)
      if(r===-1)return 0
      let x=features(j,prior,r)
      x[39]=base
      return forwardSource(numbers,x)
    }}
  }
}
export function forwardSource(numbers,x){
  let index=0
  for(const n of [64,32,1]){
    const y=new Float32Array(n)
    for(let k=0;k<n;k++){
      let v=0
      for(let i=0;i<x.length;i++)v+=x[i]*numbers[index++]
      y[k]=v
    }
    for(let k=0;k<n;k++){
      y[k]+=numbers[index++]
      if(n>1)y[k]=Math.max(0,y[k])
    }
    x=y
  }
  return x[0]
}
