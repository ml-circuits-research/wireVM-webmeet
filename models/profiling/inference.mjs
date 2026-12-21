// Sentence meaning selects evidence. A separate network estimates relationships
// between ratings. Its output never counts as an observation.
import {dot} from '../common/tensors.mjs'
import {normalize,sentenceEncoder} from './encoder.mjs'

export function ratingNetwork(net,observed){
  const mask=net.axes.map(key=>Number(observed.has(key)))
  let x=[...net.axes.map(id=>observed.get(id)??0),...mask]
  for(const {weight,bias} of net.layers)x=weight.map((row,i)=>Math.tanh(dot(row,x)+bias[i]))
  return new Map(net.axes.map((id,i)=>[id,{estimate:x[i],departure:x[i]-net.means[i]}]))
}

export async function scoringModel({encoder,wasm,semantics,ratings,groups}){
  const embed=await sentenceEncoder(encoder,wasm)
  const axes=groups.flatMap(g=>g.axes.map(a=>({...a,group:g.id})))
  if(axes.length!==semantics.layout.length)throw Error('Incorrect axis count')
  const items=axes.map((axis,i)=>{
    if(axis.id!==semantics.layout[i])throw Error('Incompatible profile edition')
    return {axis,vectors:semantics.vectors[i].map(v=>normalize(Float32Array.from(v)))}
  })
  function classify(x){
    const scores=semantics.weights.map((w,i)=>dot(w,x)+semantics.bias[i])
    const ids=scores.map((v,i)=>i).sort((a,b)=>scores[b]-scores[a])
    return {features:Object.fromEntries(semantics.classes.map((name,i)=>[name,scores[i]/4])),act:semantics.classes[ids[0]],margin:scores[ids[0]]-scores[ids[1]]}
  }
  function match(x){
    return items.map(({axis,vectors})=>{
      const scores=vectors.map(v=>dot(v,x))
      const high=Math.max(...scores.slice(0,2),...scores.slice(9)),low=Math.max(...scores.slice(2,4))
      const context=scores.slice(5,9)
      const similarity=Math.max(high,low)
      const topic=Math.max(...context)
      return {axis,high,low,similarity,topic,topics:context,question:scores[4],
        relevance:.68*similarity+.32*topic}
    }).sort((a,b)=>b.relevance-a.relevance)
  }
  return {axes,embed,classify,match,polarity:x=>Math.tanh((dot(x,semantics.polarity.weight)+semantics.polarity.bias)/3),estimate:observed=>ratingNetwork(ratings,observed)}
}
