// Only the selected diagram provider sees this projection. The coordinates and
// attachments come from the validated SOP reading. There is no command parser.
import {sourceSegments} from '../../common/source-segments.mjs'
import book from './book.mjs'
export const folded=value=>String(value??'').trim().normalize('NFKC').toLowerCase()
export const field=(table,key)=>Object.hasOwn(table,key)?table[key]:undefined
export const words=parts=>parts.map(p=>p.value).join(' ')
// A verb of a list in one of its regular forms: "delete", "deletes", "deleted", "deleting", "dropped".
// Spelled as English spells a form: "-es" after a hiss or an o, "-d" after an e, and a short word that ends in one consonant doubles it.
// Until 27 December "rides" and "riding" were forms of "rid" and "bind" one of "bin", so a told ride was read as a wish to delete.
const short=/^[^aeiou]*[aeiou][^aeiouwxy]$/
export const formOf=(list,word)=>list.some(v=>word===v||word===v+'s'||/(?:[sxzo]|[cs]h)$/.test(v)&&word===v+'es'||
  (v.endsWith('e')?word===v+'d'||word===(/[eoy]e$/.test(v)?v:v.slice(0,-1))+'ing':!short.test(v)&&(word===v+'ed'||word===v+'ing'))||
  word===v+v.at(-1)+'ed'||word===v+v.at(-1)+'ing')

export function requestScope(sentences,segments=false){
  const parts=[]
  for(const [sentence,rows] of sentences.entries()){
    const wires=new Map(rows.map(w=>[w.id,w]))
    const clause=new Map()
    for(const w of rows)if(w.type==='syntax.clause'){
      clause.set(w.id,w.id)
      for(const [,kind,id] of w.slots)if(kind==='ref'&&wires.get(id)?.type==='syntax.nominal'){
        if(!clause.has(id))clause.set(id,w.id)
        else if(clause.get(id)!==w.id)clause.set(id,null)
      }
    }
    let section=0,owner
    for(const p of rows.sourceOrder??[]){
      const ids=p.wires.filter(id=>wires.has(id))
      if(!ids.length||ids.length!==p.wires.length)throw Error('Unbound diagram parameter')
      const owners=new Set(ids.map(k=>clause.get(k)).filter(Boolean))
      const current=owners.size===1?[...owners][0]:undefined
      const previous=parts.at(-1)
      if(ids.some(id=>wires.get(id).type==='syntax.coordination')||
        p.boundary&&!p.literal&&!previous?.literal&&!p.symbol&&!previous?.symbol||
        current&&owner&&current!==owner){
        section++
        owner=undefined
      }
      owner=current??owner
      const roles=ids.flatMap(id=>wires.get(id).slots.filter(([,t,s])=>t==='str'&&folded(s)===folded(p.value)).map(([k])=>k))
      const links=ids.flatMap(id=>wires.get(id).slots.filter(([,kind])=>kind==='ref').map(([role,,to])=>({role,to})))
      parts.push({...p,index:parts.length,key:folded(p.value),segment:sentence+'.'+section,sentence,roles,links,
        types:ids.map(id=>wires.get(id).type)})
    }
  }
  // refusals: what a refused call established about the request, for the calls that follow in this part of the
  // message. Unlike the notes it outlives the call: a failed call takes its notes back.
  // sentences: the reading itself, for a tool that reads clauses: the sketch of a story.
  return {parts,notes:[],references:[],refusals:[],spans:segments?sourceSegments(sentences):undefined,
    completeReading:sentences.completeReading,sentences}
}

// The policy selects a span through a typed argument pointer. Never search
// for one at execution time or change the subject or the operation here.
export function selectedScope(scope,args){
  if(!scope?.spans)return scope
  const span=scope.spans.get(args.query??args.value??args.name)
  if(!span)return scope
  const parts=scope.parts.slice(span.first,span.last+1)
  if(words(parts)!==span.surface)throw Error('Segment coordinate mismatch')
  return {...scope,parts,selected:span}
}

// Locate whole source spans, including repeated occurrences of the same value.
// across: also where the words run over a cut inside their sentence, as a description may, "the thing that | feeds X".
export function occurrences(parts,value,across=false){
  const key=folded(value),matches=[]
  if(!key)return matches
  for(let j=0;j<parts.length;j++){
    let found=''
    for(let k=j;k<parts.length&&(across?parts[k].sentence===parts[j].sentence:parts[k].segment===parts[j].segment);k++){
      found+=(found?' ':'')+parts[k].key
      if(found===key)matches.push(parts.slice(j,k+1))
      if(!key.startsWith(found+' '))break
    }
  }
  return matches
}

export function objectMentions(parts,scene){
  const mentions=scene.objects.flatMap(o=>o.kind!=='node'?[]:
    occurrences(parts,o.label).map(span=>({id:o.id,span})))
  // A label nested inside a longer label is not a second independent mention.
  return mentions.filter(m=>!mentions.some(other=>other.span.length>m.span.length&&
    other.span.includes(m.span[0])&&other.span.includes(m.span.at(-1))))
}

export function targetScope(context,scene,target,hints){
  const {parts,notes,references}=context
  const mentions=objectMentions(parts,scene)
  const labels=new Set(mentions.flatMap(m=>m.span))
  const query=references.findLast(x=>x.id===target)?.query
  const byName=mentions.filter(m=>m.id===target).flatMap(m=>m.span)
  const byQuery=occurrences(parts,query).flat()
  const subject=byName.length?byName:byQuery
  const markers=hints.flatMap(v=>occurrences(parts,v)).flat().filter(p=>!labels.has(p))
  const subjectIds=new Set(subject.map(p=>p.segment))
  const markerIds=new Set(markers.map(p=>p.segment))
  const both=[...subjectIds].filter(id=>markerIds.has(id))
  const segment=both.length===1?both[0]:subjectIds.size===1?[...subjectIds][0]:
    markerIds.size===1?[...markerIds][0]:undefined
  const selected=segment?parts.filter(p=>p.segment===segment):parts
  const used=new Set(notes.filter(r=>r.rule!=='lookup').flatMap(r=>r.consumed??[]))
  const available=selected.filter(p=>!labels.has(p)&&!p.literal&&!used.has(p.index)&&
    !(byQuery.includes(p)&&!markers.includes(p)))
  return {parts:selected,available,subject,mentions,markers,labels,used,query,segment,
    guessed:!segment,negative:available.some(p=>book.negative.includes(p.key))}
}

export function note(rule,hint,scope,decision,resolved,chosen,reason,confidence=decision==='hint'?'none':'strong'){
  const used=new Set(chosen)
  const scoped=scope.parts
  return {rule,decision,confidence,overrode:decision==='rule',hint:{...hint},resolved,reason,
    segment:scope.segment??null,guessed:scope.guessed,
    consumed:chosen.map(p=>p.index),used:chosen.map(p=>p.value),
    skipped:scoped.filter(p=>!used.has(p)&&!scope.subject.includes(p)).map(p=>p.value)}
}
export function question(resolution,prompt){
  throw Object.assign(Error(prompt),{resolution:{...resolution,decision:'ask',overrode:false,confidence:'strong'}})
}
