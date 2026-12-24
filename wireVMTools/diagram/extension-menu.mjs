// The tools that version 8 of execution appends to the menu, after every earlier operation: no existing row of a
// fitted archive is renumbered. The host validates the real call; an older archive has no such choice and its
// host refuses these calls.
import contracts from './extension-contracts.mjs'

export const extensions=contracts.map(c=>c.operation)
export const extensionEffects=Object.fromEntries(contracts.map(c=>[c.operation,c.effect]))
export function extensionProfile(profile){
  const fields={...profile.fields},bases={...profile.bases}
  for(const c of contracts){
    if(fields[c.operation])throw Error('Duplicate extension signature')
    fields[c.operation]=c.fields
    bases[c.operation]=c.bases
  }
  return {...profile,fields,bases}
}
export function extensionHost(host){
  let {ops,slots,types}=host
  for(const c of contracts){
    if(ops.includes(c.operation))throw Error('Duplicate extension operation')
    const roles=Object.keys(c.fields)
    ops=ops.concat(c.operation)
    slots=[...slots,roles]
    types=[...types,Object.fromEntries(roles.map(k=>[k,c.fields[k].to[0]]))]
  }
  return {...host,extensions:true,ops,slots,types}
}
