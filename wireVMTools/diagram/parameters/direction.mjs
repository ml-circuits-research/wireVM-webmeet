// Resolve an orientation only for the two IDs in a selected arrow call.
// The two labels must be tied to the same operator or syntactic relation.
import book from './book.mjs'
import {field,folded,objectMentions,requestScope} from './scope.mjs'

export function evidence(parts,mentions,pair,scene){
  const labels=new Set(mentions.flatMap(m=>m.span))
  const anchors=mentions.filter(m=>pair.includes(m.id))

  const labelsById=pair.map(id=>[id,folded(scene.objects.find(o=>o.id===id)?.label)])
  const adjacent=(p,side)=>{
    const at=p.index+side
    const matches=mentions.filter(m=>m.span[0].sentence===p.sentence&&m.span.at(side<0?-1:0).index===at)
    if(matches.length){
      const id=unique(matches)
      return pair.includes(id)?id:undefined
    }
    // One SOP nominal can contain a conjunction and the ends of two links.
    // Only the edge of a nonliteral atom next to a symbol can be an anchor.
    const part=parts.find(q=>q.index===at&&q.sentence===p.sentence)
    if(!p.symbol||!part||part.literal||part.symbol)return
    const matchesEdge=labelsById.filter(([,name])=>name&&(side<0?
      part.key.endsWith(' '+name):part.key.startsWith(name+' ')))
    if(matchesEdge.length===1)return matchesEdge[0][0]
  }
  const claims=[],adjacentClaims=[]
  const relations=[]
  const unique=items=>{
    const ids=new Set(items.map(m=>m.id))
    if(ids.size===1)return items[0].id
  }
  const at=(p,role)=>p.links.find(l=>l.role===role)?.to
  const bound=(p,wire)=>{
    if(!wire)return []
    const group=new Set([wire])
    for(const q of parts){
      if(q.sentence!==p.sentence||!q.wires.includes(wire)||!q.types.includes('syntax.coordination'))continue
      for(const link of q.links)if(link.role==='conjunct')group.add(link.to)
    }
    return [...new Set(anchors.filter(m=>m.span.some(w=>w.sentence===p.sentence&&
      w.wires.some(id=>group.has(id)))).map(m=>m.id))]
  }
  function propose(from,to,markers,reason,immediate=false){
    if(!from||!to||from===to)return
    if(markers.some(m=>parts.some(w=>w.segment===m.segment&&!w.literal&&!labels.has(w)&&
      w.index<m.index&&book.negative.includes(w.key))))return
    const choices=immediate?adjacentClaims:claims
    choices.push({from,to,markers,reason})
  }
  const directional=p=>!p.literal&&!labels.has(p)&&(
    field(book.arrowSymbol,p.key)||p.types.includes('syntax.relation')&&field(book.endRole,p.key))
  const between=(a,b)=>parts.some(w=>w.index>a&&w.index<b&&directional(w))
  for(const p of parts){
    if(p.literal||labels.has(p))continue
    const symbol=field(book.arrowSymbol,p.key)
    if(symbol){
      const left=adjacent(p,-1)
      const right=adjacent(p,1)
      if(symbol==='to')propose(left,right,[p],'adjacent arrow symbol',true)
      else propose(right,left,[p],'adjacent arrow symbol',true)
      continue
    }
    if(!p.types.includes('syntax.relation'))continue
    const role=field(book.endRole,p.key)
    if(!role)continue
    const head=at(p,'from'),tail=at(p,'to')
    if(!head||!tail)continue
    const left=adjacent(p,-1),right=adjacent(p,1)
    if(left&&right&&left!==right){
      if(role==='to')propose(left,right,[p],'adjacent endpoints',true)
      else propose(right,left,[p],'adjacent endpoints',true)
    }
    const objects=bound(p,tail)
    if(!objects.length)continue
    const sources=bound(p,head)
    for(const a of sources)for(const b of objects){
      if(!anchors.some(m=>m.id===a&&m.span.some(w=>w.sentence===p.sentence&&w.wires.includes(head)&&
        w.index<p.index&&!between(w.index,p.index))))continue
      if(role==='to')propose(a,b,[p],'directed relation')
      else propose(b,a,[p],'directed relation')
    }
    relations.push({p,role,head,objects})
  }
  // Two prepositions can share one governor. Coordination can attach
  // several target nouns to one marker. None authorizes another call.
  for(const left of relations)for(const right of relations){
    if(left.role!=='from'||right.role!=='to'||left.head!==right.head||left.p.sentence!==right.p.sentence)continue
    if(left.p.index>right.p.index||between(left.p.index,right.p.index))continue
    for(const a of left.objects)for(const b of right.objects)
      propose(a,b,[left.p,right.p],'endpoints on the same relation')
  }
  if(adjacentClaims.length)return adjacentClaims
  // An explicit relation attached to a verb may govern its subject, or
  // the object transferred by the subject. Do not assume that every verb
  // means a transfer or that every use of an auxiliary is passive.
  for(const verb of parts){
    if(verb.literal||labels.has(verb)||!verb.types.includes('syntax.clause')||!verb.roles.includes('verb'))continue
    const subject=bound(verb,at(verb,'subject'))
    if(!subject.length)continue
    const complement=at(verb,'complement')
    const member=p=>p.sentence===verb.sentence&&p.wires.some(w=>verb.wires.includes(w))
    const subjectRole=field(book.endSubject,verb.key)
    const active=subjectRole||field(book.endDependency,verb.key)||field(book.directSubject,verb.key)
    const passive=field(book.passiveSubject,verb.key)
    const connect=(role,targets,markers,reason)=>{
      for(const a of subject)for(const b of targets){
        if(role==='from')propose(a,b,markers,reason)
        else propose(b,a,markers,reason)
      }
    }
    if(active&&complement)connect(active,bound(verb,complement),[verb],'subject and object of a directed verb')
    if(passive&&parts.some(p=>member(p)&&p.roles.includes('auxiliary'))){
      for(const p of parts)if(p.sentence===verb.sentence&&!p.literal&&!labels.has(p)&&
        p.types.includes('syntax.relation')&&verb.wires.includes(at(p,'from'))&&book.agentMarker.includes(p.key))
        connect(passive,bound(p,at(p,'to')),[verb,p],'passive subject and agent')
    }
    for(const {p,role,head,objects} of relations){
      if(p.sentence!==verb.sentence||p.index<=verb.index)continue
      if(!verb.wires.includes(head)&&!(subjectRole&&complement===head))continue
      if(subjectRole===role)continue
      connect(role==='to'?'from':'to',objects,[verb,p],'subject and directed endpoint')
    }
  }
  return claims
}

export function pairDirection(context,scene,mentions,pair){
  const {parts,completeReading}=context
  let claims=evidence(parts,mentions,pair,scene)
  let source='part'
  if(!claims.length&&completeReading){
    const full=requestScope(completeReading).parts
    const all=objectMentions(full,scene)
    const labels=new Set(all.flatMap(m=>m.span))
    if(full.some(p=>!p.literal&&!labels.has(p)&&book.negative.includes(p.key)))return
    claims=evidence(full,all,pair,scene)
    source='request'
  }
  if(!claims.length)return
  if(claims.some(c=>c.from!==claims[0].from))return {conflict:true,source}
  return {...claims[0],source}
}
