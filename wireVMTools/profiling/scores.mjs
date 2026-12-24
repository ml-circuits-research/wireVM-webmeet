// More dimensions for an answer of the interview. The policy scores the dimension of the question; the tool then
// adds the dimensions that the words of the answer support. This is the owner's decision of 24 December for the
// demo: the profile tool chooses scores itself, and the page shows the profile as minimally trained, not validated.
// vocab is given by the release: for a stem of a word, the dimensions it speaks for with a weight and a side
// (terms), and short phrases that speak for a dimension (cues). No word is written here.

// The stems of the words of the syntax wires, cut the way the terms were cut when they were counted.
function stems(wires){
  const result=[]
  for(const {slots} of wires)for(const [,kind,value] of slots){
    if(kind!=='str')continue
    for(let w of String(value).toLowerCase().match(/[a-z]+/g)??[]){
      if(w.length<3)continue
      if(w.length>4)w=w.replace(/ies$/,'y').replace(/(?:ing|ed|s)$/,'').replace(/([bdgmnprt])\1$/,'$1')
      if(w.length>=5)w=w.replace(/e$/,'')
      if(w.length>=3)result.push(w)
    }
  }
  return result
}

// Returns the supported dimensions, the strongest first, each with a score from 1 to 5: the side comes from the
// cue or the terms, and a denial in every clause turns it.
export function answerScores(wires,vocab,bank){
  const known=new Set(bank.map(a=>a.id)),words=stems(wires)
  const sum=new Map(),side=new Map(),cue=new Map()
  for(const w of new Set(words))for(const [id,weight,sign] of Object.hasOwn(vocab.terms,w)?vocab.terms[w]:[]){
    sum.set(id,(sum.get(id)??0)+weight)
    side.set(id,(side.get(id)??0)+weight*sign)
  }
  for(const [i,w] of words.entries())for(const [id,direction,rest] of Object.hasOwn(vocab.cues??{},w)?vocab.cues[w]:[]){
    const near=words.slice(Math.max(0,i-3),i+7)
    if(!rest.every(term=>near.includes(term)))continue
    const score=rest.length?1.55+.14*rest.length:1.15
    if(!cue.has(id)||cue.get(id).score<score)cue.set(id,{direction,score})
  }
  const clauses=wires.filter(w=>w.type==='syntax.clause')
  const denied=clauses.length>0&&clauses.every(w=>w.slots.some(([k,t,v])=>k==='negation'&&t==='str'&&v))
  const found=[]
  for(const id of new Set([...sum.keys(),...cue.keys()])){
    if(!known.has(id))continue
    const strength=.35*Math.min(2.8,sum.get(id)??0)+.46*(cue.get(id)?.score??0)
    if(strength<.55)continue
    const toward=(cue.get(id)?.direction??(Math.abs(side.get(id)??0)>.45?Math.sign(side.get(id)):1))*(denied?-1:1)
    found.push({axis:id,strength,score:toward>0?(strength>=1?5:4):(strength>=1?1:2)})
  }
  return found.sort((a,b)=>b.strength-a.strength)
}
