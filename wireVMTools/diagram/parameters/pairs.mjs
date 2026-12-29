// The policy has selected an arrow, but the text may state no arrow between its two nodes.
// Read the directed pairs the selected part does state, and move one end to the pair not drawn yet.
// One selected end always stays. No pair stated in the part means no correction.
import book from './book.mjs'
import {field,note,objectMentions} from './scope.mjs'
import {evidence} from './direction.mjs'

// A clause with one subject and several objects states an arrow between the subject and each object, and none
// between two objects: "Table invites Estimates, Series and Chair", "Hunger goes to Rice and to Menu". The objects
// are the complements of the clause and what hangs from it by a marker.
// The subject is the start of each arrow unless the verb is one that the book reads the other way.
function hubPairs(parts,mentions){
  const found=[]
  const named=(verb,ends)=>mentions.filter(m=>m.span.some(p=>p.chunk.verb===verb.chunk&&ends(p.chunk)))
  for(const verb of parts){
    if(verb.literal||verb.kind!=='verb')continue
    const subject=new Set(named(verb,c=>c.role==='subject').map(m=>m.id))
    if(subject.size!==1)continue
    if(parts.some(p=>p.sentence===verb.sentence&&!p.literal&&book.negative.includes(p.key)))continue
    // The objects: the complements of the clause and what hangs from the clause itself by a marker.
    // What hangs so from one of the objects, as in "goes to Room, which goes to Care", is another arrow.
    const [hub]=subject
    const objects=named(verb,c=>c.role==='complement'||!c.role&&c.marker).filter(m=>m.id!==hub).sort((a,b)=>a.span[0].index-b.span[0].index)
    const ids=[...new Set(objects.map(m=>m.id))]
    if(ids.length<2)continue
    const side=field(book.endDependency,verb.key)??field(book.directSubject,verb.key)??'from'
    for(const id of ids)found.push(side==='to'?{from:id,to:hub,markers:[verb]}:{from:hub,to:id,markers:[verb]})
  }
  return found
}

export function statedPairs(parts,scene){
  const mentions=objectMentions(parts,scene)
  const ids=[...new Set(mentions.map(m=>m.id))],found=[]
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
    const claims=evidence(parts,mentions,[ids[i],ids[j]],scene)
    for(const {from,to,markers} of claims)
      if(!found.some(p=>p.from===from&&p.to===to))found.push({from,to,markers})
  }
  for(const p of hubPairs(parts,mentions))
    if(!found.some(q=>q.from===p.from&&q.to===p.to||q.from===p.to&&q.to===p.from))found.push(p)
  return found.sort((a,b)=>a.markers.at(-1).index-b.markers.at(-1).index)
}

// Names listed together share what comes before and after them. Two neighbouring groups with
// words between them may well be an arrow that the syntax does not spell out: trust the policy there.
function plausible(parts,scene,stated,a){
  const mentions=objectMentions(parts,scene).sort((x,y)=>x.span[0].index-y.span[0].index)
  const groups=[]
  for(const [i,m] of mentions.entries()){
    const before=mentions[i-1],first=m.span[0].index
    const gap=before?parts.filter(p=>p.index>before.span.at(-1).index&&p.index<first):[]
    const listed=before&&gap.every(p=>p.kind==='conjunction'||p.symbol&&!Object.hasOwn(book.arrowSymbol,p.key)||book.listJoin.includes(p.key))
    const opens=(n,k)=>stated.some(p=>p.from===n.id&&p.markers.some(q=>q.index===k))
    const own=before&&stated.find(p=>p.from===m.id&&p.markers[0].index>first)
    // Coordinated fan-in sources ("Combine A and B into C", "A, B and C all point into D",
    // "Draw arrows from A, B, C, D into E") share a non-symbolic relation/verb marker with the
    // final conjunct. Keep them in the same source group when the earlier conjunct has no prior arrow.
    const sharedFanIn=own&&!own.markers.some(q=>q.symbol)&&
      !stated.some(p=>(p.to===before.id||p.from===before.id)&&p.markers[0].index<first)
    if(listed&&(!own||opens(before,own.markers[0].index)||sharedFanIn))groups.at(-1).push(m.id)
    else groups.push(Object.assign([m.id],{linked:!listed}))
  }
  return groups.some((g,i)=>i&&g.linked&&(groups[i-1].includes(a.from)&&g.includes(a.to)||
    groups[i-1].includes(a.to)&&g.includes(a.from)))
}

export function statedArrow(scene,a,context){
  // Never override an endpoint resolved from a graph-relative description back to its anchor node.
  const described=new Set((context.notes??[]).filter(n=>n.rule==='lookup'&&n.resolved?.status==='found'&&
    String(n.reason??'').startsWith('a description:')).flatMap(n=>n.resolved.objects))
  if(described.has(a.from)||described.has(a.to))return
  const {parts}=context
  const stated=statedPairs(parts,scene)
  const same=p=>p.from===a.from&&p.to===a.to||p.from===a.to&&p.to===a.from
  if(!stated.length)return
  const drawn=p=>scene.objects.some(o=>o.kind==='edge'&&o.start===p.from&&o.end===p.to)
  if(stated.some(p=>same(p)&&!drawn(p)))return
  if(!scene.objects.some(o=>o.kind==='edge'&&o.start===a.from&&o.end===a.to)&&plausible(parts,scene,stated,a))return
  const open=stated.filter(p=>!drawn(p))
  const start=open.filter(p=>p.from===a.from),end=open.filter(p=>p.to===a.to)
  const crossed=open.filter(p=>p.from===a.to||p.to===a.from)
  const choices=start.length&&end.length?[...start,...end]:start.length?start:end.length?end:crossed
  if(!choices.length)return
  const [first]=open.filter(p=>choices.includes(p))
  return note('pair',a,{parts,subject:[],guessed:false},'rule',{from:first.from,to:first.to},first.markers,
    'the text states this arrow and not the selected one',choices.length===1?'strong':'weak')
}
