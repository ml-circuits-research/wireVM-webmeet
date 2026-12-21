// The state and history precede the open question. Preserve every original pointer.
import {represent} from '../../../wireVMTools/common/wires.mjs'
export function adjacent(active){
  active.projection={encode(tx){
    const history=tx.markers.filter(w=>w.type!=='profile.live-source')
    const live=tx.markers.filter(w=>w.type==='profile.live-source')
    return represent(active.lib.config,tx.state,[...history,...tx.inputs,...live])
  }}
  return active
}
