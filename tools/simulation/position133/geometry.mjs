// One portable representation for the training cache and for each live
// decoder prefix. A span is an attribute of an existing input address.
// No operation, candidate or occurrence is removed or selected here.
export const width=64, contexts=8, bins=8192
export const version='sop-address-context.v1'
const log=x=>Math.sign(x)*Math.log1p(Math.abs(x))
const hit=(a,b,c,d)=>a<d&&c<b
const check=x=>{if(!x)throw Error('Inconsistent source coordinates')}
const bits=(x,n)=>Array.from({length:n},(_,i)=>x>>i&1)
const distinct=x=>[...new Set(x)].sort((a,b)=>a-b)
const gap=(a,b)=>b===undefined?0:log(a-b)

// Earlier links include only already published, typed call arguments. Board
// matches are literal equality with an actual entity, including older names
// in the immutable input. A historical mention is never a hidden label.
export function geometry(order,board=[]){
  const {length,tokens,flags,spans}=order
  check(Number.isInteger(length)&&length>=0&&tokens.length===length&&flags.length===length)
  const rows=[],byId=new Map(),known=new Set(board),coverage=new Map()
  const count=(a,k)=>a.get(k)??0
  const starts=new Map(),ends=new Map()
  let maxLength=0
  for(const [id,observations] of spans){
    if(!observations.length)continue
    check(Number.isInteger(id)&&id>=0&&!byId.has(id))
    const [lo,hi]=observations[0],[tail,end]=observations.at(-1)
    let previous=-1
    for(const [a,b] of observations){
      check(Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&a>previous&&a<b&&b<=length)
      previous=a
    }
    const record={id,lo,hi,tail,end,observations}
    byId.set(id,record)
    rows.push(record)
    maxLength=Math.max(maxLength,hi-lo)
    starts.set(lo,count(starts,lo)+1)
    ends.set(hi,count(ends,hi)+1)
    for(let j=lo;j<hi;j++)coverage.set(j,count(coverage,j)+1)
  }
  const ranks=distinct(starts.keys()),rank=new Map(ranks.map((k,i)=>[k,i]))
  const prior=[],links=[],published=new Set()
  for(const item of rows){
    const {id,lo,hi,tail,end,observations}=item
    const n=observations.length,d=hi-lo,r=rank.get(lo)
    const neighbors=[lo-2,lo-1,lo,hi-1,hi,hi+1,n>1?tail-1:-1,n>1?end:-1]
    item.tokens=neighbors.map(i=>i<0||i>=length?0:1+tokens[i]%bins)
    const x=[
      lo/length,hi/length,tail/length,end/length,d/length,log(length),log(d),d/maxLength,
      log(lo),log(length-hi),log(tail),log(length-end),log(n),log(tail-lo),Number(n>1),Number(d>1),
      log(starts.size),log(rows.length),r/starts.size,log(r),log(starts.size-r-1),
      log(starts.get(lo)),log(ends.get(hi)),log(coverage.get(lo)),log(coverage.get(hi-1)),
      Number(known.has(id)),Number(lo===0),Number(hi===length),
      ...bits(flags[lo],5),...bits(flags[hi-1],5),...bits(flags[lo-1],5),...bits(flags[hi],5)]
    check(x.length===48)
    item.static=x
  }
  function record({refs,labels}){
    for(const id of refs){
      const ref=byId.get(id)
      if(ref)links.push(ref)
    }
    for(const id of labels){
      const ref=byId.get(id)
      if(ref&&!published.has(id)){
        published.add(id)
        prior.push(ref)
      }
    }
  }
  function snapshot(){
    const last=links.at(-1),title=prior.at(-1)
    const furthest=prior.length?Math.max(...prior.map(p=>p.hi)):undefined
    const addressed=new Set(links.map(p=>p.id))
    return rows.map(({id,lo,hi,observations,tokens,static:base})=>{
      const nearby=links.filter(t=>hit(lo,hi,t.lo,t.hi))
      const seen=prior.filter(t=>hit(lo,hi,t.lo,t.hi))
      const x=[...base,
        Number(addressed.has(id)),Number(published.has(id)),log(links.length),log(prior.length),
        log(nearby.length),log(seen.length),Number(last?.id===id),Number(title?.id===id),
        gap(lo,last?.hi),gap(lo,title?.hi),gap(lo,furthest),gap(hi,title?.hi),
        log(prior.filter(t=>t.lo<lo).length),log(prior.filter(t=>t.hi>hi).length),
        Number(observations.some(([a,b])=>prior.some(t=>t.observations.some(([c,d])=>hit(a,b,c,d))))),
        Number(!!title)]
      check(x.length===width)
      return {id,tokens,x}
    })
  }
  return {snapshot,record}
}
