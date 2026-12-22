// This is an argument interpretation inside draw-find. The policy must point
// at the referring expression itself. A nearby term is insufficient.
import defaults from '../lookup-book.mjs'
import references from '../reference-book.mjs'
import {occurrences,objectMentions,note,words} from './scope.mjs'
import {lookupObjects} from '../lookup.mjs'

export function linkedLookup(c,scene,query,focus,context,direct){
  const {preceding,parts,notes}=context
  if(!preceding||direct.status==='conflict')return
  const hits=occurrences(parts,query)
  if(hits.length!==1)return
  const [hint]=hits
  if(hint.some(p=>p.literal||p.symbol))return
  if(objectMentions(hint,scene).length)return
  const lexicon=c.lookupBook??defaults
  const indexed=new Set([...lexicon.focus,...references.focus])
  const mentions=[]
  for(const form of indexed)for(const span of occurrences(hint,form)){
    if(!span.some(p=>p.types.includes('syntax.nominal')))continue
    if(hint.some(p=>p.types.includes('syntax.nominal')&&p.roles.includes('head')&&
      !span.some(m=>m.wires.some(id=>p.wires.includes(id)))))continue
    if(!span.some(p=>p.roles.includes('head'))&&direct.status!=='ambiguous')continue
    mentions.push(span)
  }
  const unique=mentions.filter(s=>!mentions.some(t=>t.length>s.length&&s.every(p=>t.includes(p))))
  if(unique.length!==1)return
  const [span]=unique
  // A previous failed circuit cannot donate the selection it inherited.
  // This does not change an explicit label, a different successful lookup
  // or a selection established inside the current circuit.
  const stale=preceding.status==='unresolved'
  if(direct.status==='found'&&(!stale||!direct.basis.every(b=>b==='focus')))return
  if(context.references.length&&stale)return
  if(!stale&&(preceding.object!==focus||!scene.objects.some(o=>o.kind==='node'&&o.id===focus)))return
  if(direct.status==='ambiguous'&&!direct.objects.includes(focus))return
  let found
  if(stale)found={status:'missing',objects:[],basis:[]}
  else{
    found=lookupObjects(c,scene,words(span),focus)
    if(found.status!=='found'||found.objects[0]!==focus||found.basis[0]!=='focus')return
  }
  const hintResult={query,status:direct.status,objects:direct.objects}
  const resolution={query:words(span),status:found.status,objects:found.objects}
  const local={parts:hint,segment:hint[0].segment,subject:[],guessed:false}
  const trace=note('reference',hintResult,local,'rule',resolution,span,
    stale?'preceding circuit left the reference unresolved':'selected nominal refers to the preceding result')
  trace.dependency={...preceding}
  notes.push(trace)
  return found
}
