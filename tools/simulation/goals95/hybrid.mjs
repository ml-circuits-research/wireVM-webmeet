// Keep the exact structural decision function of boundary92. A proposal
// may expose the same SOP wire to more than one branch before that decision.
import {structure} from '../boundary92/features.mjs'
import {score,sources} from '../boundary92/project.mjs'
import {shared93} from '../shared93/project.mjs'
export {sources}

export function hybrid(readings){
  const proposal=shared93(readings)
  const parts=[],decisions=[]
  for(const {units,joins,origin} of proposal.original){
    let start=0
    for(let i=0;i<units.length-1;i++){
      const logits=score(structure(units,joins,i))
      const cut=logits[1]>logits[0]
      decisions.push({i,cut,logits})
      if(cut){
        parts.push(units.slice(start,i+1))
        start=i+1
      }
    }
    parts.push(start?units.slice(start):[origin])
  }
  return {...proposal,parts,decisions}
}
