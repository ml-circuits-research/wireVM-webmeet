// Only repair unambiguous, long words near a term in the active world.
// Evidence is always quoted from the original clause.
const words=s=>s.toLowerCase().match(/[a-z]+/g)??[]
function distance(a,b){
  let first,prev=Array.from({length:b.length+1},(_,i)=>i)
  for(let i=1;i<=a.length;i++){
    const row=[i]
    for(let j=1;j<=b.length;j++){
      row[j]=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+Number(a[i-1]!==b[j-1]))
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])row[j]=Math.min(row[j],first[j-2]+1)
    }
    first=prev
    prev=row
  }
  return prev[b.length]
}
export function language(axes,{vocabulary,voices},recognized){
  const known=new Set(words(JSON.stringify([axes,voices])))
  const candidates=[...known].filter(w=>w.length>4)
  function repair(raw){
    const token=raw.toLowerCase()
    if(Object.hasOwn(vocabulary,token))return vocabulary[token]
    if(token.length<6||token.length>17||known.has(token)||recognized?.(token)||raw!==token)return raw
    let limit=token.length>=7?2:1,match
    for(const w of candidates){
      if(w[0]!==token[0]||Math.abs(w.length-token.length)>limit)continue
      const d=distance(token,w)
      if(d>limit)continue
      match=match&&d===limit?raw:w
      limit=d
    }
    return match??raw
  }
  return text=>text.replace(/[a-z]+/gi,repair).replace(/\b([a-z]{2,})\s+\1\b/gi,'$1')
}
