// Resolve an orientation only for the two IDs in a selected arrow call.
// The two labels must be tied to the same operator or syntactic relation.
import book from './book.mjs'
import {subjectsOf} from '../../common/chunks.mjs'
import {formAmong} from '../../common/words/index.mjs'
import {field,folded,objectMentions,requestScope,unit} from './scope.mjs'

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
  const bound=groups=>[...new Set(anchors.filter(m=>m.span.some(w=>groups.includes(unit(w)))).map(m=>m.id))]
  function propose(from,to,markers,reason,immediate=false){
    if(!from||!to||from===to)return
    if(markers.some(m=>parts.some(w=>w.segment===m.segment&&!w.literal&&!labels.has(w)&&
      w.index<m.index&&book.negative.includes(w.key))))return
    const choices=immediate?adjacentClaims:claims
    choices.push({from,to,markers,reason})
  }
  const directional=p=>!p.literal&&!labels.has(p)&&(
    field(book.arrowSymbol,p.key)||p.kind==='marker'&&field(book.endRole,p.key))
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
    if(p.kind!=='marker')continue
    const role=field(book.endRole,p.key)
    if(!role)continue
    const tied=p.chunk.ties,head=tied[0]?.verb
    if(!tied.length)continue
    const left=adjacent(p,-1),right=adjacent(p,1)
    if(left&&right&&left!==right){
      if(role==='to')propose(left,right,[p],'adjacent endpoints',true)
      else propose(right,left,[p],'adjacent endpoints',true)
    }
    const objects=bound(tied)
    if(!objects.length)continue
    const sources=bound([head])
    for(const a of sources)for(const b of objects){
      if(!anchors.some(m=>m.id===a&&m.span.some(w=>unit(w)===head&&
        w.index<p.index&&!between(w.index,p.index))))continue
      if(role==='to')propose(a,b,[p],'directed relation')
      else propose(b,a,[p],'directed relation')
    }
    relations.push({p,role,head,objects})
  }
  // Two prepositions can share one governor. Coordination can attach
  // several target nouns to one marker. None authorizes another call.
  for(const left of relations)for(const right of relations){
    if(left.role!=='from'||right.role!=='to'||left.head!==right.head||!left.head&&left.p.segment!==right.p.segment)continue
    if(left.p.index>right.p.index||between(left.p.index,right.p.index))continue
    for(const a of left.objects)for(const b of right.objects)
      propose(a,b,[left.p,right.p],'endpoints on the same relation')
  }
  if(adjacentClaims.length)return adjacentClaims
  // An explicit relation attached to a verb may govern its subject, or
  // the object transferred by the subject. Do not assume that every verb
  // means a transfer or that every use of an auxiliary is passive.
  for(const verb of parts){
    if(verb.literal||labels.has(verb)||verb.kind!=='verb')continue
    const {under}=verb.chunk,subject=bound(subjectsOf(verb.chunk)),complement=under.filter(c=>c.role==='complement')
    if(!subject.length)continue
    const subjectRole=field(book.endSubject,verb.key)
    const active=subjectRole||field(book.endDependency,verb.key)||field(book.directSubject,verb.key)
    const passive=field(book.passiveSubject,verb.key)
    const connect=(role,targets,markers,reason)=>{
      for(const a of subject)for(const b of targets){
        if(role==='from')propose(a,b,markers,reason)
        else propose(b,a,markers,reason)
      }
    }
    if(active&&complement.length)connect(active,bound(complement),[verb],'subject and object of a directed verb')
    if(passive&&under.some(c=>c.kind==='auxiliary')){
      for(const p of parts)if(!p.literal&&!labels.has(p)&&p.kind==='marker'&&p.chunk.ties[0]?.verb===verb.chunk&&book.agentMarker.includes(p.key))
        connect(passive,bound(p.chunk.ties),[verb,p],'passive subject and agent')
    }
    for(const {p,role,head,objects} of relations){
      if(p.sentence!==verb.sentence||p.index<=verb.index)continue
      if(head!==verb.chunk&&!(subjectRole&&complement.includes(head)))continue
      if(subjectRole===role)continue
      connect(role==='to'?'from':'to',objects,[verb,p],'subject and directed endpoint')
    }
  }
  // Nominal endpoint role predicates: "Approval is the origin, Review the destination."
  // and role-before-name form: "origin Next Train, destination Itinerary", "whose destination is X, whose source is Y".
  for(const m of anchors){
    const startIdx=m.span[0].index,endIdx=m.span.at(-1).index,sent=m.span[0].sentence
    let role,marker
    const after=parts.filter(p=>p.sentence===sent&&p.index>endIdx).slice(0,4)
    for(const p of after){
      if(p.literal||p.symbol)break
      if(anchors.some(o=>o.id!==m.id&&o.span.includes(p)))break
      const r=p.kind!=='verb'?field(book.endSubject,p.key):undefined
      if(r){role=r;marker=p;break}
      if(p.kind==='verb'&&!book.copula.includes(p.key))break
    }
    if(!role){
      const before=parts.filter(p=>p.sentence===sent&&p.index<startIdx).slice(-3).reverse()
      for(const p of before){
        if(p.literal||p.symbol)break
        if(anchors.some(o=>o.id!==m.id&&o.span.includes(p)))break
        const r=p.kind!=='verb'?field(book.endSubject,p.key):undefined
        if(r){role=r;marker=p;break}
        if(book.determiner.includes(p.key)||book.copula.includes(p.key))continue
        break
      }
    }
    if(role&&marker){
      const other=pair.find(k=>k!==m.id)
      propose(role==='from'?m.id:other,role==='from'?other:m.id,[marker],'nominal endpoint role')
    }
  }
  // Prerequisite routing: "Whoever wants X has to go through Y." -> Y feeds X.
  for(const p of parts){
    if(p.literal||labels.has(p)||p.kind!=='verb'||!formAmong(p.key,book.wantVerb))continue
    const sent=p.sentence
    const afterWant=parts.filter(q=>q.sentence===sent&&q.index>p.index)
    const through=afterWant.find(q=>!q.literal&&!labels.has(q)&&(q.key==='through'||q.key==='via'))
    if(!through)continue
    const x=anchors.find(m=>m.span[0].sentence===sent&&m.span[0].index>p.index&&m.span.at(-1).index<through.index)
    const y=anchors.find(m=>m.span[0].sentence===sent&&m.span[0].index>through.index)
    if(x&&y&&x.id!==y.id)propose(y.id,x.id,[p,through],'prerequisite through mediator')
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
