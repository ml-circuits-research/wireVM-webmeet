// A lookup may recover a fuller subject. Only an actual lookup creates a match.
// In particular a failed lookup here never turns into an edit.
import defaults from '../lookup-book.mjs'
import references from '../reference-book.mjs'
import {lookupObjects} from '../lookup.mjs'
import {objectMentions,occurrences,words,note} from './scope.mjs'

export function findParameters(c,scene,query,focus,context){
  const direct=lookupObjects(c,scene,query,focus)
  const {parts,notes}=context
  const hits=occurrences(parts,query).flat()
  const sections=new Set(hits.map(p=>p.segment))
  const segment=sections.size===1?hits[0].segment:undefined
  const local=segment?parts.filter(p=>p.segment===segment):parts
  const used=new Set(notes.flatMap(r=>r.consumed))
  const labels=objectMentions(parts,scene)
  const targets=[...labels]
  if(focus&&scene.objects.some(o=>o.kind==='node'&&o.id===focus)){
    const catalog=c.lookupBook??defaults
    for(const term of new Set([...catalog.focus,...c.discussionFocus?references.focus:[]]))
      for(const span of occurrences(parts,term)){
        if(span.some(p=>p.literal||labels.some(m=>m.span.includes(p))))continue
        targets.push({id:focus,span,focus:true})
      }
  }
  const receipt=(result,chosen,decision,reason,guessed)=>{
    const value=chosen?words(chosen.span):query
    const scope={parts:guessed?parts:local,subject:[],segment:guessed?undefined:segment,guessed}
    const trace=note('lookup',{query,status:direct.status,objects:direct.objects},scope,
      decision,{query:value,status:result.status,objects:result.objects},chosen?.span??hits,reason)
    notes.push(trace)
    if(result.status==='found'&&result.objects.length===1)
      context.references.push({id:result.objects[0],query:value})
    return result
  }
  if(direct.status==='found'){
    const same=targets.find(t=>t.id===direct.objects[0]&&t.span.some(p=>hits.includes(p)))
    return receipt(direct,same,same?'both':'hint','existing lookup',false)
  }
  if(!parts.length||direct.status==='conflict')return receipt(direct,null,'hint','no usable reading',false)
  const available=targets.filter(t=>t.span.every(p=>!used.has(p.index))&&
    (direct.status==='missing'||direct.objects.includes(t.id)))
  // A partial label may share an attachment with the proposed query. A
  // different nominal elsewhere in the sentence is not evidence of identity.
  const shared=available.filter(t=>t.span.some(p=>hits.includes(p)))
  const linked=available.filter(t=>t.span.every(p=>local.includes(p))&&
    t.span.some(p=>hits.some(h=>p.segment===h.segment&&p.wires.some(id=>h.wires.includes(id)))))
  const choices=shared.length?shared:linked
  if(new Set(choices.map(t=>t.id)).size!==1)
    return receipt(direct,null,'hint','no unique reference',false)
  const chosen=choices[0]
  const result=lookupObjects(c,scene,words(chosen.span),focus)
  if(result.status!=='found'||result.objects[0]!==chosen.id)
    return receipt(direct,null,'hint','alternative is ambiguous',false)
  return receipt(result,chosen,'rule',chosen.focus?'focused reference':'complete label',!segment)
}
