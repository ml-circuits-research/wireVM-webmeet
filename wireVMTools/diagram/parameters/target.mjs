// Resolve only the argument supplied by the selected operation. This helper
// has no dispatcher, write access to the scene, or authority to pick a tool.
import {lookupObjects} from '../lookup.mjs'
import {targetValue} from '../target-menu.mjs'
import {parameters} from './index.mjs'
import {findParameters} from './references.mjs'
import {linkedLookup} from './anaphora.mjs'
import {question,selectedScope} from './scope.mjs'

// A single receipt is published per edit. Restore nested lookup notes for
// later reference resolution, which tracks evidence used by earlier lookups.
function lookupScope(scope){
  if(!scope?.notes.some(n=>n.rule==='target'))return scope
  const notes=scope.notes.flatMap(n=>n.rule==='target'?[n.target.resolution,n.parameter].filter(Boolean):[n])
  return {...scope,notes}
}

export function resolveReference(c,scene,query,focus,scope,call){
  const before=scope?.notes.length
  const enhanced=scope&&(scope.selected||c.parameterRules?.lookup)
  const local=enhanced?lookupScope(scope):scope
  const start=local?.notes.length
  const direct=enhanced?findParameters(c,scene,query,focus,local):lookupObjects(c,scene,query,focus)
  if(local!==scope)scope.notes.push(...local.notes.slice(start))
  const linked=scope?.preceding&&!enhanced?linkedLookup(c,scene,query,focus,scope,direct):undefined
  const result=linked??direct
  if(scope&&!enhanced&&result.status==='found'&&result.objects.length===1)
    scope.references.push({id:result.objects[0],query:linked?scope.notes.at(-1).resolved.query:query})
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

// A unique reference can be a documented fallback accepted by draw-find.
// Keep the basis, skipped words and confidence visible alongside the
// original policy pointer, independently of any correction to the value.
export function targetParameters(c,scene,focus,op,hint,args,scope,evidence,mem){
  const id=args.target
  if(!c.targetHints||!scope||!targetValue('tool.draw-'+op,'target',mem.get(id),evidence,mem))
    throw Error('Edit target requires a current reference')
  const local={...scope,notes:scope.notes.slice(),references:scope.references.slice()}
  const lookup=selectedScope(local,{query:id})
  const result=resolveReference(c,scene,hint.target,focus,lookup,{type:'tool.draw-'+op,args,mem,evidence})
  const selected=result.status==='found'&&result.objects.length===1&&
    scene.objects.find(o=>o.id===result.objects[0])
  const resolution=local.notes[scope.notes.length]
  const record={rule:'target',hint:{...hint},target:{id,query:hint.target,result,resolution},
    resolved:{},consumed:[],used:[],skipped:result.skipped??[],overrode:false,
    confidence:result.guessed?'weak':'none',decision:'hint',guessed:result.guessed??false,
    reason:result.guessed?'unique fallback reference':'unique reference'}
  if(!selected){
    record.reason='unresolved reference'
    question(record,'Which object should I edit?')
  }
  if(op==='scale'&&selected.kind!=='node'){
    record.reason='scale requires a node'
    question(record,'Which node should I resize?')
  }
  const bound={...hint,target:selected.id}
  const prior=local.notes.length
  try{
    record.resolved=parameters(c,scene,op,bound,local)
    if(record.resolved.target!==selected.id)throw Error('Edit changed its subject')
  }catch(error){
    if(error.resolution)question({...record,parameter:error.resolution,resolved:bound},error.message)
    throw error
  }
  const parameter=local.notes[prior]
  if(parameter){
    const {consumed,used,segment}=parameter
    Object.assign(record,{parameter,consumed,used,segment})
  }
  const override=[parameter,resolution].find(n=>n?.overrode)
  if(override)Object.assign(record,{decision:'rule',overrode:true,confidence:override.confidence,reason:override.reason})
  scope.references.push(...local.references.slice(scope.references.length))
  scope.notes.push(record)
  return record.resolved
}
