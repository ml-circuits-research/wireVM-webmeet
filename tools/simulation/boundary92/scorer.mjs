// Portable inference for the separately declared boundary model. There is no
// editor menu in this module. Only typed structural coordinates are available.
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {structure} from './features.mjs'

export function boundaryModel(weights){
  const {features,layers}=weights
  if(!features?.length||!layers?.length||layers.at(-1).w.length!==2)
    throw Error('Invalid boundary model')
  function score(x){
    let vector=features.map(key=>Math.log1p(x[key]??0))
    for(const [i,layer] of layers.entries()){
      vector=layer.w.map((row,k)=>{
        if(row.length!==vector.length)throw Error('Incompatible boundary features')
        let value=layer.b[k]
        for(let j=0;j<row.length;j++)value+=vector[j]*row[j]
        return i===layers.length-1?value:Math.tanh(value)
      })
    }
    return vector
  }
  function project(inputs){
    const proposal=syntaxCircuits(inputs)
    const parts=[],decisions=[]
    for(const {units,joins,origin} of proposal.original){
      if(units.length<2){parts.push([origin]);continue}
      const groups=[[units[0]]]
      for(let i=0;i<units.length-1;i++){
        const pair=structure(units,joins,i)
        const logits=score(pair)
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
