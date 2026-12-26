// Same tied role maps as the training path. Gather only from the last completed
// pass and start every pass from the unmodified, currently visible prefix.
// late: the place of the first wire that sends nothing back. An archive with marks on keys gives the place where
// the calls and results of the request begin: the wires before it then never change when a call is added.
export function messages(input,rolesByCode,weights,passes,late=Infinity){
  if(passes!==1&&passes!==2)throw Error('Expected one or two graph passes')
  let prev
  for(let pass=0;pass<passes;pass++){
    const delta=new Map()
    function send(i,j,k){
      const src=input[j]?.x
      if(!src)throw Error('Reference outside visible prefix')
      if(!delta.has(i))delta.set(i,new Float32Array(src.length))
      const dst=delta.get(i),m=weights(k),prior=prev?.get(j)
      if(prior){
        for(let l=0;l<dst.length;l++)dst[l]+=Math.fround(src[l]+prior[l])*m[l]
      }else{
        for(let l=0;l<dst.length;l++)dst[l]+=src[l]*m[l]
      }
    }
    for(const [i,v] of input.entries()){
      for(const [j,role] of v.edges){
        const k=2*(rolesByCode.get(role)??0)
        send(i,j,k)
        if(i<late)send(j,i,k+1)
      }
    }
    prev=delta
  }
  return prev
}
// The mark of a wire, for an archive with marks on keys: every call or result that points at it, as that wire stands
// after the passes, through the inverse map of the role. It is added to the key of the wire, never to the sequence.
export function marks(input,rolesByCode,weights,delta,late){
  const out=new Map()
  for(let i=late;i<input.length;i++){
    const v=input[i]
    if(!v?.edges?.length)continue
    const d=delta?.get(i),x=v.x
    for(const [j,role] of v.edges){
      const m=weights(2*(rolesByCode.get(role)??0)+1)
      let dst=out.get(j)
      if(!dst)out.set(j,dst=new Float32Array(x.length))
      if(d)for(let l=0;l<dst.length;l++)dst[l]+=Math.fround(x[l]+d[l])*m[l]
      else for(let l=0;l<dst.length;l++)dst[l]+=x[l]*m[l]
    }
  }
  return out
}
// The wires one, two and three links away, for the archives that say `links: "apart"`: each distance with weights of its own, divided by the root of
// the number of links, and nothing goes back to the wire it came from. algebra.py, walks, does the same for a fit.
export function apart(input,rolesByCode,weights){
  const to=[],from=[],kind=[]
  for(const [i,v] of input.entries())for(const [j,role] of v.edges){
    if(!input[j]?.x)throw Error('Reference outside visible prefix')
    const k=2*(rolesByCode.get(role)??0)
    to.push(i,j);from.push(j,i);kind.push(k,k+1)
  }
  const out=new Map()
  if(!to.length)return out
  const width=input[0].x.length,many=new Float32Array(input.length)
  for(const i of to)many[i]++
  for(let i=0;i<many.length;i++)if(many[i])many[i]=1/Math.sqrt(many[i])
  let said=new Float32Array(to.length*width),before,heard
  for(const [level,weight] of weights.entries()){
    if(level){before=said;said=new Float32Array(to.length*width)}
    const now=new Float32Array(input.length*width)
    for(let e=0;e<to.length;e++){
      const m=weight(kind[e]),at=e*width,here=to[e]*width
      if(level){
        // The other direction of the same link, e^1, is what this wire told that one.
        const there=from[e]*width,back=(e^1)*width,share=many[from[e]]
        for(let l=0;l<width;l++)now[here+l]+=said[at+l]=Math.fround(Math.fround(heard[there+l]-before[back+l])*share)*m[l]
      }else{
        const x=input[from[e]].x
        for(let l=0;l<width;l++)now[here+l]+=said[at+l]=x[l]*m[l]
      }
    }
    heard=now
    for(const i of new Set(to)){
      let sum=out.get(i)
      if(!sum)out.set(i,sum=new Float32Array(width))
      for(let l=0;l<width;l++)sum[l]+=now[i*width+l]*many[i]
    }
  }
  return out
}
// The order of reading of an archive that says `order: "links"`: the places of the wires of a request, a wire after every wire it names and otherwise
// as they were written. A result names only what stood before it, so the order of what was read does not change when a call is added.
export function byDependency(input,base){
  const n=input.length-base,need=new Array(n).fill(0),used=Array.from({length:n},()=>[])
  for(let i=0;i<n;i++){
    const names=new Set()
    for(const [j,role] of input[base+i].edges)if(role<2**32&&j>=base&&j-base!==i)names.add(j-base)
    for(const j of names){need[i]++;used[j].push(i)}
  }
  const order=[],done=new Array(n).fill(false)
  let first=0
  // The least of those that are ready. Most wires stand after what they name, so the search is short.
  const ready=new Set()
  for(let i=0;i<n;i++)if(!need[i])ready.add(i)
  while(ready.size){
    while(first<n&&done[first])first++
    let i=first
    while(!ready.has(i))i++
    ready.delete(i);done[i]=true;order.push(i)
    for(const k of used[i])if(!--need[k])ready.add(k)
  }
  return order.length===n?order:Array.from({length:n},(_,i)=>i)
}
