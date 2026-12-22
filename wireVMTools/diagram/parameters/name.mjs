// Copy one label from an exact quotation or a single nominal attachment.
// A noun from the old name is not evidence for a new name.
import book from './book.mjs'
import {folded,note,occurrences,question,targetScope,words} from './scope.mjs'

export function nameParameters(scene,a,context){
  const hint=a.name??a.value
  if(!hint)return
  const scope=targetScope(context,scene,a.target,[hint])
  const {parts,labels,used}=scope
  const target=scene.objects.find(o=>o.id===a.target)
  const refuse=(reason,values=[])=>question(note('name',a,scope,'ask',undefined,values,reason),
    target?'What should the new label for '+(target.label||target.kind)+' be?':'What should this node be called?')
  const allowed=p=>!used.has(p.index)&&!labels.has(p)&&!scope.subject.includes(p)
  const quotes=parts.filter(p=>p.literal&&allowed(p))
  const quoted=quotes.filter(p=>p.key===folded(hint)||p.key.split(' ').includes(folded(hint)))
  const spans=occurrences(parts,hint).filter(span=>span.every(allowed))
  const signed=new Set(parts.filter(p=>p.symbol&&book.labelSign.includes(p.key)).map(p=>p.index+1))
  const after=parts.filter(p=>signed.has(p.index)&&allowed(p))
  const records=quoted.length?quoted:quotes.length&&!spans.length?quotes:after
  if(new Set(records.map(p=>p.value)).size>1)refuse('several possible labels',records)
  const start=records[0]??spans[0]?.[0]
  if(!start){
    if(parts.length&&(occurrences(parts,hint).length||scope.subject.length))refuse('name unavailable or already assigned')
    return note('name',a,scope,'hint',{name:hint},[],'typed name')
  }
  let selection=spans.find(s=>s.includes(start))??[start]
  if(start.literal)selection=[start]
  else if(start.types.includes('syntax.nominal')){
    const group=parts.filter(p=>allowed(p)&&p.segment===start.segment&&!p.literal&&
      p.wires.some(id=>start.wires.includes(id))&&p.types.includes('syntax.nominal'))
    const contiguous=group.every((p,i)=>!i||p.index===group[i-1].index+1)
    // Do not shorten a multi-word hint that already spans attachments.
    if(contiguous&&selection.every(p=>group.includes(p))&&
      (records.length||group.every(p=>p.value[0].toUpperCase()===p.value[0])))selection=group
  }
  const name=words(selection)
  if(!name||target&&folded(target.label)===folded(name))refuse('same name',selection)
  return note('name',a,scope,name===hint?'both':'rule',{name},selection,
    start.literal?'quoted label':records.length?'label after a sign':selection.length>1?'complete nominal':'typed name')
}
