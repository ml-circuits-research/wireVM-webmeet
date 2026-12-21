// A range is meaningful only when the reader supplied an ordered coordination.
// Plain text and gaps between mentions are not evidence of list membership.
import {all,get} from '../../common/wires.mjs'
import {requireThat as need} from '../scene.mjs'

export function enumerate(inputs,mem,first,last){
  need(first!==last,'Distinct list endpoints required')
  const literals=new Map()
  for(const w of inputs){
    if(w.type!=='vm.value')continue
    const source=mem.get(get(w,'source'))
    if(source?.type!=='syntax.nominal')continue
    if(!literals.has(source.id))literals.set(source.id,[])
    literals.get(source.id).push(w.id)
  }
  const candidates=[]
  for(const group of inputs){
    if(group.type!=='syntax.coordination')continue
    const items=all(group,'conjunct').map(id=>literals.get(id)??[])
    const from=items.findIndex(ids=>ids.includes(first))
    const to=items.findIndex(ids=>ids.includes(last))
    if(from===-1||to<=from)continue
    const interior=items.slice(from+1,to)
    need(interior.every(ids=>ids.length===1),'Ambiguous or missing coordinated value')
    const values=[first,...interior.flat(),last]
    need(new Set(values).size===values.length,'Repeated list member')
    candidates.push(values)
  }
  need(candidates.length===1,'One explicit ordered coordination required')
  return candidates[0]
}
