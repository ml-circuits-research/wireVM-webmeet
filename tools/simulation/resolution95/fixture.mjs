// The editor's perception projection also enumerates optional issue controls.
// This typed lookup fixture has none. Keep its board and SOP inputs unchanged.
import {perception as project} from '../../../wireVMTools/common/wires.mjs'
export {wire,str,ref,atom,handle} from '../../../wireVMTools/common/wires.mjs'
export const perception=(c,...args)=>project({...c,book:{issue:{},...c.book}},...args)
