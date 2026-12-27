// Resolve only the argument supplied by the selected operation. This helper
// has no dispatcher, write access to the scene, or authority to pick a tool.
import {lookupObjects} from '../lookup.mjs'
import {findParameters} from './references.mjs'

export function resolveReference(c,scene,query,focus,scope,call){
  const before=scope?.notes.length
  const enhanced=scope&&c.parameterRules?.lookup
  const result=enhanced?findParameters(c,scene,query,focus,scope):lookupObjects(c,scene,query,focus)
  if(scope&&!enhanced&&result.status==='found'&&result.objects.length===1)
    scope.references.push({id:result.objects[0],query})
  if(result.status==='missing'&&scope&&call&&c.resolveMissing){
    const extra=c.resolveMissing(c,scene,query,focus,scope,call,result)
    const note=scope.notes.length>before?scope.notes.pop():undefined
    const merged=extra.resolution
    if(note)merged.initial=note
    scope.notes.push(merged)
    if(extra.result.status==='found'&&extra.result.objects.length===1)
      scope.references.push({id:extra.result.objects[0],query:merged.resolved.query})
    return extra.result
  }
  return result
}
