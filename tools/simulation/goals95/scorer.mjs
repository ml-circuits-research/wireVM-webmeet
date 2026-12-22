// Portable learned boundary gate. The only return value used by the editor
// is a list of closed SOP readings. Each list has its own independent STOP.
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {pair,bins} from './features.mjs'

export function goalGate(weights,propose=syntaxCircuits){
  const {features,embedding,layers,width}=weights
  if(weights.name!=='goals95'||weights.bins!==bins||layers.at(-1)?.w.length!==2||
    layers[0].w[0].length!==features.length+2*width)throw Error('Invalid gate contract')
  const own=Object.hasOwn
  function side(terms){
    const v=new Float64Array(width)
    let used=0
    for(const key of terms){
      if(!own(embedding,key))continue
      const values=embedding[key]
      if(values.length!==width)throw Error('Invalid gate embedding')
      for(let j=0;j<width;j++)v[j]+=values[j]
      used++
    }
    if(used)for(let j=0;j<width;j++)v[j]/=Math.sqrt(used)
    return v
  }
  function score({shape,left,right}){
    let input=[...features.map(k=>Math.log1p(shape[k]??0)),...side(left),...side(right)]
    for(const [i,{w,b}] of layers.entries()){
      input=w.map((row,k)=>{
        if(row.length!==input.length)throw Error('Wrong boundary feature size')
        let n=b[k]
        for(let j=0;j<input.length;j++)n+=input[j]*row[j]
        if(!Number.isFinite(n))throw Error('Invalid gate value')
        return i===layers.length-1?n:Math.tanh(n)
      })
    }
    return input
  }
  function project(readings){
    const proposal=propose(readings),parts=[],decisions=[]
    for(const {units,joins,origin} of proposal.original){
      if(units.length<2){parts.push([origin]);continue}
      const groups=[[units[0]]]
      for(let i=0;i<units.length-1;i++){
        const logits=score(pair(units,joins,i))
        const cut=logits[1]>logits[0]
        decisions.push({i,cut,logits})
        if(cut)groups.push([])
        groups.at(-1).push(units[i+1])
      }
      if(groups.length===1)parts.push([origin])
      else parts.push(...groups)
    }
    return {...proposal,parts,decisions}
  }
  return {score,project}
}
