// The state and history precede the open question. Preserve every original pointer.
import {represent} from '../../../wireVMTools/common/wires.mjs'
export function adjacent(active){
  active.projection={encode(tx){
    const history=tx.markers.filter(w=>w.type!=='profile.live-source')
    const live=tx.markers.filter(w=>w.type==='profile.live-source')
    const enc=represent(active.lib.config,tx.state,[...history,...tx.inputs,...live])
    // The early prefix includes typed observations, the current profile and
    // closed exchanges. Only the pending prompt and reply start the workspace.
    enc.worldCount+=history.length-tx.openReadingCount
    return enc
  }}
  return active
}
