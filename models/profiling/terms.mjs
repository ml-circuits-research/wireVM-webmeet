// The same literal representation is used to fit and query the sparse part of the policy.
export function stems(wires){
  const result=new Set()
  for(const {slots} of wires)for(const [,kind,word] of slots){
    if(kind!=='str')continue
    for(let w of word.toLowerCase().match(/[a-z]+/g)??[]){
      if(w.length<3)continue
      if(w.length>4)w=w.replace(/ies$/,'y').replace(/(?:ing|ed|s)$/,'').replace(/([bdgmnprt])\1$/,'$1')
      if(w.length>=5)w=w.replace(/e$/,'')
      if(w.length>=3)result.add(w)
    }
  }
  return [...result]
}

function termOf(vocab,w){
  if(Object.hasOwn(vocab,w))return w
  if(w.length<7)return
  // Only repair a double transposition if there is a unique dictionary match.
  const candidates=new Set()
  for(let i=1;i<w.length;i++){
    const swap=w.slice(0,i-1)+w[i]+w[i-1]+w.slice(i+1)
    if(Object.hasOwn(vocab,swap))return swap
    for(let j=i+1;j<w.length;j++){
      const again=swap.slice(0,j-1)+swap[j]+swap[j-1]+swap.slice(j+1)
      if(Object.hasOwn(vocab,again))candidates.add(again)
    }
  }
  if(candidates.size===1)return candidates.values().next().value
}

export function lexicalScores(wires,vocab){
  const result=new Map()
  for(const token of stems(wires)){
    const term=termOf(vocab,token)
    if(!term)continue
    for(const [key,weight,sign] of vocab[term]){
      const x=result.get(key)??{sum:0,direction:0}
      x.sum+=weight
      x.direction+=weight*sign
      result.set(key,x)
    }
  }
  return result
}

// Match a phrase in a short span of syntax literals. Shared nouns are weaker
// evidence than a distinctive multi-word expression. Keep polarity local.
export function cueScores(wires,dict){
  const tokens=wires.flatMap(w=>stems([w]))
  const result=new Map()
  for(const [i,t] of tokens.entries()){
    if(!Object.hasOwn(dict,t))continue
    const other=tokens.slice(Math.max(0,i-3),i+7)
    for(const [id,direction,rest] of dict[t]){
      if(!rest.every(term=>other.includes(term)))continue
      const score=rest.length?1.55+.14*rest.length:1.15
      const found=result.get(id)
      if(!found||found.score<score)result.set(id,{direction,score})
    }
  }
  return result
}
