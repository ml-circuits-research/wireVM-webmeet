// Carry a typed outcome only within one visitor message. A failed lookup
// never introduces an object, even if the session still has an old focus.
import {get,all} from '../../wireVMTools/common/wires.mjs'

export function circuitLink(previous,result,part){
  const {session,observations,receipts=[]}=result
  if(result.error||result.cancelled||result.interrupted||result.partial||
    receipts.some(r=>r.issue||r.status==='missing'||r.status==='ambiguous'||r.status==='conflict'||r.status==='question')){
    return {part,status:'unresolved'}
  }
  const id=session.focus
  const mention=observations.findLast(w=>{
    if(w.type!=='draw.result'&&w.type!=='draw.outcome'&&w.type!=='draw.focus')return false
    const ids=all(w,'object')
    return ids.length===1&&ids[0]===id
  })
  if(mention&&session.scene.objects.some(o=>o.id===id&&o.kind==='node')){
    return {part,status:'bound',object:id,by:get(mention,'by')||mention.id}
  }
  if(result.changed||session.pending||previous?.object&&id!==previous.object)return undefined
  return previous
}
