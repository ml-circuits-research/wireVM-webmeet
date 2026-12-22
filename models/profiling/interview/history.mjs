// Research observation. Keep the graph, order, labels and argument domains.
// Only the type of a reading attached to a previously answered question changes.
import {get} from '../../../wireVMTools/common/wires.mjs'
import {adjacent} from './adjacent.mjs'

export function history(active,distinct){
  adjacent(active)
  if(!distinct)return active
  const {encode}=active.projection
  active.projection={encode(tx){
    const closed=new Set(tx.markers.filter(w=>w.type==='profile.answer').map(w=>get(w,'question')))
    const markers=tx.markers.map(w=>w.type==='profile.open-reading'&&closed.has(get(w,'question'))
      ?{...w,type:'profile.past-reading'}:w)
    return encode({...tx,markers})
  }}
  return active
}
