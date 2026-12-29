// Only a pair supplied by the policy can be oriented. In the special case
// of a duplicated endpoint, consult its successful lookups from this turn.
import book from './book.mjs'
import register from '../register-book.mjs'
import lookup from '../lookup-book.mjs'
import {field,note,objectMentions,occurrences,question,requestScope,together,unit} from './scope.mjs'
import {pairDirection} from './direction.mjs'
import {isEdge} from './described.mjs'

// "Add a second arrow from Import to Balance", "another arrow", "one more arrow": the request asks for an arrow
// beside one that is already there. A word of repetition stands in the same nominal as the word for an arrow.
export function anotherArrow(c,context){
  const kinds=lookup.kind
  const all=context.completeReading?requestScope(context.completeReading).parts:context.parts
  const arrow=p=>!p.literal&&!p.symbol&&isEdge(kinds,p)
  return all.some(p=>!p.literal&&!p.symbol&&book.againWord.includes(p.key)&&
    all.some(q=>together(p,q)&&arrow(q)))
}

export function arrowParameters(scene,a,context,foreign){
  const {parts,notes,references}=context
  const duplicate=a.from===a.to
  const found=[...new Set(references.map(x=>x.id).filter(id=>
    scene.objects.some(o=>o.id===id&&o.kind==='node')))]
  const repaired=duplicate&&found.length===2&&found.includes(a.from)
  const pair=repaired?found:[a.from,a.to]
  const previous=notes.filter(n=>n.rule==='arrow')
  const taken=new Set(previous.flatMap(r=>r.consumed))
  const mentions=objectMentions(parts,scene)
  const labels=new Set(mentions.flatMap(m=>m.span))
  const anchors=mentions.filter(m=>pair.includes(m.id))
  for(const {id,query} of references){
    if(!pair.includes(id))continue
    for(const span of occurrences(parts,query)){
      if(span.some(p=>labels.has(p)))continue
      anchors.push({id,span})
    }
  }
  const evidence=[]
  const dependency=[]
  function orient(marker,id,role){
    const other=pair.find(k=>k!==id)
    const ends=role==='to'?{from:other,to:id}:{from:id,to:other}
    evidence.push({marker,ends})
  }
  for(const p of parts){
    if(p.literal||labels.has(p))continue
    const order=field(book.endDependency,p.key)
    if(order){
      const local=anchors.filter(t=>t.span[0].sentence===p.sentence)
      const left=local.filter(t=>t.span.at(-1).index<p.index).sort((x,y)=>y.span.at(-1).index-x.span.at(-1).index)[0]
      const right=local.filter(t=>t.span[0].index>p.index).sort((x,y)=>x.span[0].index-y.span[0].index)[0]
      if(left&&right&&left.id!==right.id){
        const connected=t=>t.span.some(q=>q.segment===p.segment||q.chunk.role&&q.chunk.verb===p.chunk||p.chunk.ties?.some(c=>c===q.chunk||c.verb===q.chunk))
        if(connected(left)&&connected(right)){
          const ends=order==='from'?{from:left.id,to:right.id}:{from:right.id,to:left.id}
          dependency.push({marker:p,ends})
        }
      }
    }
    const symbol=field(book.arrowSymbol,p.key)
    if(symbol){
      const same=anchors.filter(t=>t.span[0].sentence===p.sentence)
      const left=same.find(t=>t.span.at(-1).index===p.index-1)
      const right=same.find(t=>t.span[0].index===p.index+1)
      if(left&&right&&left.id!==right.id)orient(p,right.id,symbol)
      continue
    }
    const relation=p.kind==='marker'&&field(book.endRole,p.key),subject=p.kind==='verb'&&field(book.endSubject,p.key)
    const dirVerb=!subject&&p.kind==='verb'&&(field(book.directSubject,p.key)||field(book.endDependency,p.key))
    if(!relation&&!subject&&!dirVerb)continue
    // One group: of a list, "to Kiln, Glaze and Oven", each member may be the end of another arrow.
    const [end,...list]=relation?p.chunk.ties:p.chunk.under.filter(c=>c.role==='subject')
    if(relation||subject){
      if(!list.length)for(const {id,span} of anchors)if(span.some(q=>unit(q)===end)){
        // A unary relation marker ("move to B") in another segment, or separated from a later
        // anchor by sequential "then" ("move to B, then C"), is not strong evidence against [B, C].
        if(relation){
          const otherId=pair.find(k=>k!==id)
          const verb=p.chunk.ties[0]?.verb
          const linked=anchors.filter(m=>m.id===otherId&&m.span.some(q=>q.segment===p.segment||
            verb&&(q.chunk.verb===verb||unit(q)===verb)))
          const thenAfter=m=>m.span[0].index>span.at(-1).index&&parts.some(q=>
            q.sentence===p.sentence&&q.index>span.at(-1).index&&q.index<m.span[0].index&&
            !q.literal&&!labels.has(q)&&q.key==='then')
          if(!linked.some(m=>!thenAfter(m)))continue
        }
        orient(p,id,relation||subject)
      }
    }else if(end&&!list.length){
      // "Have Hub feed both of them": Hub is the unique subject of the directed verb, and its complement is a group
      // pronoun ("both"/"them") or the other anchor — never an unrelated verb like "Reservoir needs somewhere to go".
      const comp=p.chunk.under.filter(c=>c.role==='complement')
      const refersToOther=comp.some(c=>Object.hasOwn(register.group,c.key)||anchors.some(m=>m.span.some(q=>unit(q)===c&&!m.span.some(w=>unit(w)===end))))
      const subjIds=[...new Set(anchors.filter(m=>m.span.some(q=>unit(q)===end)).map(m=>m.id))]
      if(subjIds.length===1&&refersToOther)orient(p,subjIds[0],dirVerb)
    }
  }
  // A marker on a different pair in a coordinated command is not evidence.
  // Prefer the smallest segment containing both anchors and that relation.
  const segments=new Set(anchors.map(t=>t.span[0].segment))
  const complete=[...segments].filter(s=>pair.every(id=>anchors.some(t=>t.id===id&&t.span[0].segment===s)))
  const segment=complete.length===1?complete[0]:undefined
  const inScope=p=>!segment||p.segment===segment
  const local=parts.filter(inScope)
  const relevant=evidence.filter(e=>inScope(e.marker))
  if(!relevant.length)relevant.push(...dependency.filter(e=>inScope(e.marker)))
  // A marker that already joins two other nodes says nothing about this pair.
  const elsewhere=foreign?new Set(foreign.filter(p=>!pair.includes(p.from)||!pair.includes(p.to))
    .flatMap(p=>p.markers.map(m=>m.index))):undefined
  const free=relevant.filter(e=>!taken.has(e.marker.index)&&!elsewhere?.has(e.marker.index))
  const markers=[...new Set(free.map(e=>e.marker))]
  const scope={parts:local,segment,subject:anchors.flatMap(t=>t.span),guessed:!segment}
  const refuse=reason=>question(note('arrow',a,scope,'ask',undefined,markers,reason),
    'Which node should the arrow start at, and which should it point to?')
  const keep=(reason,confidence='weak')=>note('arrow',a,scope,'hint',{...a},[],reason,confidence)
  if(duplicate&&!repaired)return keep('no unique pair of looked up nodes','none')
  const direct=!duplicate&&pairDirection(context,scene,mentions,pair)
  if(direct?.conflict)return keep('conflicting directions for this pair')
  if(direct){
    const {from,to,markers,reason,source}=direct
    // Offsets in the complete request have a different coordinate system.
    // Never consume an unrelated token at the same offset in this part.
    const selected=source==='part'?markers:[]
    const r=note('arrow',a,scope,from===a.from?'both':'rule',{from,to},selected,reason)
    if(source==='request'){
      r.used=markers.map(p=>p.value)
      r.requestOffsets=markers.map(p=>p.index)
    }
    return {...r,source}
  }
  const selected=free[0]?.ends
  if(free.some(e=>e.ends.from!==selected.from))return keep('multiple orientations')
  if(markers.some(m=>local.some(p=>p.segment===m.segment&&p.index<m.index&&
      !p.literal&&!labels.has(p)&&book.negative.includes(p.key))))refuse('negated connection')
  if(!selected&&relevant.length)return keep('direction already used')
  const resolved=selected??{from:pair[0],to:pair[1]}
  if(previous.some(r=>r.resolved?.from===resolved.from&&r.resolved?.to===resolved.to)&&!markers.length)
    return keep('repeated connection without new evidence')
  if(repaired)return {...note('arrow',a,scope,'rule',resolved,markers,
    'two distinct nodes found by the policy in this turn'),found}
  return note('arrow',a,scope,!selected?'hint':selected.from===a.from?'both':'rule',resolved,markers,
    !selected?'typed endpoints':selected.from===a.from?'confirmed orientation':'orientation from the endpoint relation',
    selected?'strong':'none')
}
