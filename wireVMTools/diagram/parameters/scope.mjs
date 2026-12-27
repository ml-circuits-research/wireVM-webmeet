// Only the selected diagram provider sees this projection. The coordinates and
// attachments come from the validated SOP reading, as chunks. There is no command parser.
import book from './book.mjs'
import {groupsOf} from '../../common/chunks.mjs'
export const folded=value=>String(value??'').trim().normalize('NFKC').toLowerCase()
export const field=(table,key)=>Object.hasOwn(table,key)?table[key]:undefined
export const words=parts=>parts.map(p=>p.value).join(' ')
// The words of a message in order, each with its group (common/chunks.mjs) and the kind of that group; a word of
// marking or joining is a group of its own. head: the last word of a nominal. A segment ends at a pause, at a word of
// joining and where the verb changes.
export function requestScope(sentences){
  const parts=[],chunks=[]
  for(const [sentence,rows] of sentences.entries()){
    const known=new Set(rows.map(w=>w.id)),order=rows.sourceOrder??[]
    if(order.some(p=>!p.wires.length||p.wires.some(id=>!known.has(id))))throw Error('Unbound diagram parameter')
    const groups=groupsOf(rows),of=[]
    for(const c of groups)for(const i of c.parts)of[i]=c
    chunks.push(groups)
    let section=0,owner
    for(const [i,p] of order.entries()){
      const chunk=of[i],{kind}=chunk,current=clauseOf(chunk,groups,order),previous=parts.at(-1)
      if(kind==='conjunction'||p.boundary&&!p.literal&&!previous?.literal&&!p.symbol&&!previous?.symbol||
        current&&owner&&current!==owner){
        section++
        owner=undefined
      }
      owner=current??owner
      parts.push({...p,index:parts.length,key:folded(p.value),segment:sentence+'.'+section,sentence,chunk,kind,
        head:kind==='nominal'&&chunk.parts.at(-1)===i})
    }
  }
  // refusals: what a refused call established about the request, for the calls that follow in this part of the
  // message. Unlike the notes it outlives the call: a failed call takes its notes back.
  // sentences: the reading itself, for the replies, which read its clauses (misc/acknowledge.mjs).
  return {parts,chunks,notes:[],references:[],refusals:[],
    completeReading:sentences.completeReading,sentences}
}
// The verb whose clause a group is a part of: itself, the verb of a small word, the verb that it is an argument of. The
// names of a list, with a word of joining or a pause between them, may go on with a verb of their own; the two arguments
// of "Give the one I just added a diamond shape" are no list. A piece without a verb is a clause all the same, "but not
// Kiln", "Kiln a circle", and its first nominal stands for it.
function clauseOf(c,groups,order){
  const at=groups.indexOf(c),bare=g=>g?.role&&!g.verb
  if(c.kind==='verb')return c
  if(c.kind==='marker'||c.kind==='conjunction'||c.kind==='nominal'&&!c.role)return
  if(c.kind==='negation'&&!c.verb?.negated)return (x=>x.marker?undefined:x)(groups.slice(at).find(x=>x.negated)??c)
  if(c.negated||bare(c))return groups[groups.findLastIndex((g,i)=>i<at&&!bare(g))+1]
  if(c.kind!=='nominal')return c.verb
  const same=c.verb.under.filter(x=>x.kind==='nominal'&&x.role===c.role),i=same.indexOf(c)
  const joined=(a,b)=>a&&b&&(order[b.parts[0]].boundary||groups.slice(groups.indexOf(a),groups.indexOf(b)).some(x=>x.kind==='conjunction'))
  return joined(same[i-1],c)||joined(c,same[i+1])?undefined:c.verb
}
// The group that a word counts for: its own, a small word for its verb, "is not", "make green".
export const unit=p=>['nominal','verb'].includes(p.chunk.kind)?p.chunk:p.chunk.verb??p.chunk
export const together=(p,q)=>unit(p)===unit(q)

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
