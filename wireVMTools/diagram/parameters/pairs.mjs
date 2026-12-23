// The policy has selected an arrow, but the text may state no arrow between its two nodes.
// Read the directed pairs the selected part does state, and move one end to the pair not drawn yet.
// One selected end always stays. No pair stated in the part means no correction.
import book from './book.mjs'
import {note,objectMentions} from './scope.mjs'
import {evidence} from './direction.mjs'

export function statedPairs(parts,scene){
  const mentions=objectMentions(parts,scene)
  const ids=[...new Set(mentions.map(m=>m.id))],found=[]
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
    const claims=evidence(parts,mentions,[ids[i],ids[j]],scene)
    for(const {from,to,markers} of claims)
      if(!found.some(p=>p.from===from&&p.to===to))found.push({from,to,markers})
  }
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
    const listed=before&&gap.every(p=>p.types.includes('syntax.coordination')||p.symbol&&!Object.hasOwn(book.arrowSymbol,p.key)||book.listJoin.includes(p.key))
    const opens=(n,k)=>stated.some(p=>p.from===n.id&&p.markers.some(q=>q.index===k))
    const own=before&&stated.find(p=>p.from===m.id&&p.markers[0].index>first)
    if(listed&&(!own||opens(before,own.markers[0].index)))groups.at(-1).push(m.id)
    else groups.push(Object.assign([m.id],{linked:!listed}))
  }
  return groups.some((g,i)=>i&&g.linked&&(groups[i-1].includes(a.from)&&g.includes(a.to)||
    groups[i-1].includes(a.to)&&g.includes(a.from)))
}

export function statedArrow(scene,a,context){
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
