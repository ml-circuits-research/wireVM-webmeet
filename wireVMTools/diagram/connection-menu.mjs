// Optional signature. The host validates the real call, and the neural menu
// appends it after every prior operation. No existing pointer is renumbered.
import contract from './connection-contract.mjs'

export const connect=contract.operation
export function connectionProfile(profile){
  if(profile.fields[connect])throw Error('Duplicate connection signature')
  return {...profile,fields:{...profile.fields,[connect]:contract.fields},
    bases:{...profile.bases,[connect]:contract.bases}}
}
export function connectionHost(host){
  if(host.ops.includes(connect))throw Error('Duplicate connection operation')
  const roles=Object.keys(contract.fields)
  const types=Object.fromEntries(roles.map(k=>[k,contract.fields[k].to[0]]))
  return {...host,connectHints:true,ops:host.ops.concat(connect),slots:[...host.slots,roles],
    types:[...host.types,types]}
}
