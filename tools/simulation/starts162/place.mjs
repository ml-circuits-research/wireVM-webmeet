export class Skip extends Error{}
export const need=(ok,why)=>{if(!ok)throw new Skip(why)}
// Character position of every token, part by part. The splitter repeats a
// shared verb at the start of a later part. Such a copy has no place of its own.
export function positions(text,parts){
  let at=0
  return parts.map(tokens=>{
    let best
    for(let copied=0;copied<Math.min(4,tokens.length);copied++){
      if(!tokens.slice(0,copied).every(t=>{const i=text.indexOf(t.value);return i>=0&&i<at}))break
      const where=[]
      let from=at,cost=0
      for(const t of tokens.slice(copied)){
        const i=text.indexOf(t.value,from)
        if(i<0){cost=Infinity;break}
        cost+=i-from;from=i+t.value.length;where.push(i)
      }
      if(cost<(best?.cost??Infinity))best={cost,where,from}
    }
    need(best,'token not aligned')
    at=best.from
    return best.where
  })
}
