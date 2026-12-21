import {compileMenu} from './policy-contract.mjs'

export function applyProfile(runtime){
  const {lib:original,host:old}=runtime
  if(original.config.ops.length!==67||!original.observeTypes||!original.library)
    throw Error('The extension requires the typed release menu')
  const host={...old,sessionProfile:structuredClone(old.sessionProfile)}
  const lib={...original,mem:new Map(original.mem),effects:{...original.effects},
    profile:structuredClone(original.profile)}
  const profile=lib.profile
  const ops=original.config.ops.slice(1)
  const rows=[...original.config.public],classes=new Set(original.config.classes)
  const ids=[]
  const extensions=runtime.tools.extensions
  for(const {contract:e,configure} of extensions){
    ids.push(e.name)
    for(const type of Object.keys(e.fields)){
      if(Object.hasOwn(profile.fields,type))throw Error('Duplicate extended type '+type)
      profile.fields[type]=e.fields[type]
      profile.bases[type]=e.bases[type]
      if(!type.startsWith('tool.'))classes.add(type)
    }
    if(e.producers?.length)profile.fields['draw.selection'].source.type.push(...e.producers)
    for(const op of e.ops){
      if(!e.effects[op]||ops.includes(op))throw Error('Missing or duplicate contract '+op)
      lib.effects[op]=e.effects[op]
      ops.push(op)
    }
    if(configure)configure(lib)
    else for(const w of e.constants??[]){
      if(lib.mem.has(w.id))throw Error('Duplicate constant '+w.id)
      rows.push(w)
      lib.mem.set(w.id,w)
    }
    const session=host.sessionProfile
    for(const [name,types] of Object.entries(e.scopes??{})){
      if(session.scopes[name])throw Error('Repeated session scope')
      session.scopes[name]=types
      for(const type of types){
        session.fields[type]=e.fields[type]
        session.bases[type]=e.bases[type]
      }
    }
  }
  lib.config=compileMenu({...original.config,classes:[...classes],public:rows},ops.filter(runtime.tools.owner),profile)
  return {...runtime,host,lib,extensions:ids}
}
