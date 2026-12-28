// Arrows told in words: "the links", "every line that touches Kiln", "the arrows into Kiln or Glaze", "all the
// connections but the one from Mill to Oven", "the arrow that Mill sends out". An arrow has no name, so a message
// tells it by its ends. No list of verbs is kept: a small word of direction says which end is meant, whatever the
// verb, and without one either end may be. Counted on 26 December over the requests of round seventeen about several
// arrows: 288 were not found before, 77 are not found with this.
import book from './book.mjs'
import said from '../described-book.mjs'
import {formAmong,looksPlural,numberOf} from '../../common/words/index.mjs'
import {isEdge,negates} from './described.mjs'

const plain=p=>!!p&&!p.literal&&!p.symbol
const is=(list,p)=>plain(p)&&said[list].includes(p.key)
const verb=(list,p)=>plain(p)&&!!formAmong(p.key,said[list])
const joins=p=>!!p&&(p.symbol?p.key===',':book.listJoin.includes(p.key))
const outward=p=>is('away',p)||verb('outgoing',p),inward=p=>is('toward',p)&&p.key!=='at'||p?.key==='in'||verb('incoming',p)

// What the words after the word for the arrow say of its ends: rows of {id, role}. The phrase ends at a sign, at a
// word that opens another clause, or where the words go on without a name.
const sign=p=>p?.symbol?book.arrowSymbol[p.key]:undefined
const acts=p=>plain(p)&&['verb','auxiliary'].includes(p.kind)
function endsAfter(line,at,nameAt){
  const ends=[]
  let gap=[],role,i=at+1,doer=false
  for(;i<line.length;i++){
    const p=line[i],m=nameAt.get(p)
    if(m){
      const from=gap.some(outward),to=gap.some(inward),bare=gap.every(q=>is('relative',q)||book.determiner.includes(q.key))
      const way=gap.map(sign).find(Boolean)
      if(way){
        // "Mill -> Oven": the sign says it of both.
        role=way
        if(ends.at(-1)?.role==='either')ends.at(-1).role=way==='to'?'from':'to'
      }
      else if(gap.some(q=>plain(q)&&q.key==='between'))role='among'
      else if(ends.length&&gap.every(joins))role=ends.at(-1).role
      // "Connected to Kiln", "attached to it": either end, whichever way the arrow runs.
      else if(from!==to)role=from?'from':gap.some(q=>verb('either',q))?'either':'to'
      else if(from||!bare)role='either'
      // "The arrow that Mill sends out", "the arrow Mill gets": the named node does it.
      else{
        const next=line.slice(i+m.span.length,i+m.span.length+3)
        doer=true
        role=sign(next[0])?sign(next[0])==='to'?'from':'to':next.some(q=>verb('receive',q))?'to':next.some(q=>is('toward',q)||is('away',q))||gap.length&&next.length?'from':'either'
      }
      // "The arrow that lands on Mill to Oven": the second place is where it is to go, and no end that it has.
      if(ends.length&&['from','to'].includes(role)&&ends.at(-1).role===role&&!gap.some(joins))break
      ends.push({id:m.id,role})
      gap=[]
      i+=m.span.length-1
      continue
    }
    const next=line[i+1]
    if(p.symbol&&p.key!==','&&!(sign(p)&&ends.length&&nameAt.has(next))||p.literal)break
    // "The arrow into Mill should come from Oven": the verb says what is to happen to the arrow. Only the verb of a node
    // that does it belongs to the phrase, "the arrow that Mill sends to Oven".
    if(ends.length&&acts(p)&&!gap.some(q=>joins(q)||is('relative',q))){
      if(!doer)break
      doer=false
    }
    // "A, B and C", "into or out of A": the list goes on. Another joining word opens another part of the message.
    // "Into Glaze, Kiln can stay": a name after a comma belongs to the list only where the list goes on or ends.
    const after=nameAt.has(next)?line[i+1+nameAt.get(next).span.length]:undefined
    if(p.symbol&&nameAt.has(next)&&after&&!joins(after)&&!after.symbol)break
    if(joins(p)&&!(ends.length&&(nameAt.has(next)||joins(next)))&&!(!p.symbol&&(outward(next)||inward(next))))break
    if(book.subordinator.includes(p.key)&&!is('relative',p)||book.exceptWord.includes(p.key)||p.key==='then'||gap.length>6)break
    gap.push(p)
  }
  return ends
}
// "The Mill to Oven arrow", "Mill to Oven arrow: late": the ends stand before the word.
function endsBefore(line,at,names){
  const until=k=>names.find(m=>m.span.at(-1)===line[k]),b=until(at-1)
  if(!b)return []
  let k=at-1-b.span.length
  const joint=line[k]
  if(is('toward',joint)||sign(joint)||joint?.symbol||joint?.key==='and')k--
  const a=until(k)
  if(!a||a.id===b.id)return []
  const way=is('toward',joint)?'to':sign(joint)
  return way?[{id:a.id,role:way==='to'?'from':'to'},{id:b.id,role:way}]:[a,b].map(m=>({id:m.id,role:'either'}))
}
// One arrow has two ends: each node that is named is one of them.
const endsOf=(edges,ends)=>edges.filter(e=>ends.every(x=>x.role==='from'?e.start===x.id:x.role==='to'?e.end===x.id:e.start===x.id||e.end===x.id))
const fitting=(edges,ends)=>{
  const of=role=>ends.filter(e=>e.role===role).map(e=>e.id),from=of('from'),to=of('to'),either=of('either'),among=of('among')
  // "From A to B and from C to D": an end that comes back after the other one begins another pair.
  const again=ends.findIndex((e,i)=>['from','to'].includes(e.role)&&ends.slice(0,i).some((b,k)=>b.role===e.role&&ends.slice(k,i).some(x=>['from','to'].includes(x.role)&&x.role!==e.role)))
  if(again>0){const pairs=[ends.slice(0,again),ends.slice(again)].map(part=>new Set(fitting(edges,part)));return edges.filter(e=>pairs.some(p=>p.has(e)))}
  return edges.filter(e=>(!from.length||from.includes(e.start))&&(!to.length||to.includes(e.end))&&
    (!either.length||either.includes(e.start)||either.includes(e.end))&&(!among.length||among.includes(e.start)&&among.includes(e.end)))
}

// Where the sentence leaves arrows out: "except the one from A to B", "but leave the one into C", "the one from A to
// B stays". A name right after the word for an exception counts too, not after "but": "but Kiln should be red".
function leftOut(line,edges,nameAt,kinds,head){
  const one=p=>plain(p)&&(p.key==='one'||p.key==='ones'||p.key==='those'||isEdge(kinds,p)),out=new Set()
  for(let i=0;i<line.length;i++){
    const p=line[i]
    if(!plain(p)||nameAt.has(p)||line.some(q=>nameAt.get(q)?.span.includes(p)))continue
    const pair=p.key+' '+(line[i+1]?.key??''),two=book.exceptWord.includes(pair)
    const except=two||book.exceptWord.includes(p.key),keep=book.leaveWord.includes(p.key)
    let j=i+(two?2:1)
    if(except||keep){
      while(plain(line[j])&&(book.leaveWord.includes(line[j].key)||book.determiner.includes(line[j].key)||is('near',line[j])||is('none',line[j])||line[j].key==='for')&&!one(line[j]))j++
      if(!one(line[j])&&!(except&&p.key!=='but'&&(nameAt.has(line[j])||outward(line[j])||inward(line[j]))))continue
      if(!one(line[j]))j--
    }
    else if(one(p)&&p!==head&&line.slice(i+1,i+16).some(q=>plain(q)&&book.stayWord.includes(q.key)))j=i
    else continue
    if(line[j]===head)continue
    const ends=endsAfter(line,j,nameAt)
    if(!ends.length)continue
    const fit=fitting(edges,ends)
    for(const e of fit.length?fit:edges.filter(e=>ends.length===2&&ends.every(x=>[e.start,e.end].includes(x.id))))out.add(e.id)
  }
  return out
}

// hits: the words of the hint in the message; names: where the message names nodes. Returns the arrows and the
// reason, or nothing where the words are not about arrows or say something this does not read.
export function describedArrows(kinds,scene,parts,hits,names,focus){
  const edges=scene.objects.filter(o=>o.kind==='edge'),inName=new Set(names.flatMap(m=>m.span))
  // "The one from Mill to Oven" is an arrow as well: no node runs from one to another.
  const word=hits.find(p=>plain(p)&&!inName.has(p)&&isEdge(kinds,p)),head=word??hits.find(p=>plain(p)&&!inName.has(p)&&p.key==='one')
  if(!head||!edges.length||hits.some(p=>is('head',p)&&p!==head))return
  const line=parts.filter(p=>p.sentence===head.sentence),at=line.indexOf(head)
  const nameAt=new Map(names.map(m=>[m.span[0],m]))
  if(focus)for(const p of line)if(plain(p)&&p.key==='it'&&!inName.has(p)&&line.indexOf(p)>at)nameAt.set(p,{id:focus,span:[p]})
  // What stands before the word: "all of the", "these two", "every". Anything else describes the arrows further.
  let i=at-1
  const before=[]
  while(i>=0&&plain(line[i])&&!inName.has(line[i])&&(book.determiner.includes(line[i].key)||book.universal.includes(line[i].key)||line[i].key==='of'||numberOf(line[i].key)?.kind==='cardinal'||is('indefinite',line[i])))before.push(line[i--])
  if(before.some(p=>is('none',p)||is('rest',p)||is('indefinite',p)))return
  const every=before.some(p=>book.universal.includes(p.key)),count=before.map(p=>numberOf(p.key)).find(n=>n?.kind==='cardinal')?.value
  const several=every||looksPlural(head.key)
  // "Draw one arrow leaving Kiln": one that is not there yet.
  if(!several&&before.some(p=>p.key==='a'||p.key==='an'||numberOf(p.key)?.value===1))return
  const after=endsAfter(line,at,nameAt),ends=several||after.length?after:endsBefore(line,at,names),fit=several?fitting(edges,ends):endsOf(edges,ends)
  // "where the arrow from X lands -> make that one an ellipse" names the landing node, not the arrow itself.
  const landingVerb=new Set(['land','lands','landed','terminate','terminates','arrive','arrives','stop','stops','end','ends','go','goes','point','points'])
  const placeBefore=line.slice(Math.max(0,at-4),at).some(p=>plain(p)&&(p.key==='where'||p.key==='wherever'||p.key==='place'))
  const lastEnd=ends.length?names.find(m=>m.id===ends.at(-1).id&&line.includes(m.span[0])):undefined
  const afterEnd=lastEnd?line.slice(line.indexOf(lastEnd.span.at(-1))+1,line.indexOf(lastEnd.span.at(-1))+3):[]
  const hasModal=afterEnd.some(p=>plain(p)&&p.kind==='auxiliary')
  if(!several&&placeBefore&&!hasModal&&afterEnd.some(p=>plain(p)&&landingVerb.has(p.key)))return
  // Three names give the arrow another end: "The arrow from Kiln to Crating should go to Rejects." See arrowByEnds.
  if(!word&&!['from','to'].every(role=>ends.some(e=>e.role===role)))return
  // Endpoint-scoped disambiguation: "W replaces X at the beginning of the arrow to Z".
  // When multiple arrows enter/leave Z, narrow to the one whose replaced end is X.
  let chosen=fit
  if(!several&&chosen.length>1){
    const startCue=new Set(['beginning','start','origin','tail','source'])
    const endCue=new Set(['end','tip','head','target','destination'])
    const pre=line.slice(Math.max(0,at-6),at)
    const slot=pre.some(p=>plain(p)&&startCue.has(p.key))?'start':pre.some(p=>plain(p)&&endCue.has(p.key))?'end':undefined
    if(slot){
      const usedIds=new Set(ends.map(e=>e.id))
      const cueIdx=pre.findLastIndex(p=>plain(p)&&(slot==='start'?startCue.has(p.key):endCue.has(p.key)))
      const cut=line.indexOf(pre[cueIdx])
      const oldEnd=names.filter(m=>!usedIds.has(m.id)&&line.includes(m.span[0])&&line.indexOf(m.span.at(-1))<cut)
        .sort((x,y)=>line.indexOf(y.span.at(-1))-line.indexOf(x.span.at(-1)))[0]
      if(oldEnd){
        const narrowed=chosen.filter(e=>e[slot]===oldEnd.id)
        if(narrowed.length===1)chosen=narrowed
      }
    }
  }
  if(!several)return ends.length&&ends.length<3&&chosen.length>=1?{objects:chosen.map(e=>e.id),...(chosen.length>1?{several:true}:{}),reason:'an arrow told by its ends',
    // Said so plainly that a name inside the hint is an end: "edge into Mill" of "the edge into Mill".
    sure:head.kind!=='verb'&&(ends.length===2||before.some(p=>book.determiner.includes(p.key)))}:undefined
  const open=line[at+1]
  if(!ends.length&&!every&&(!before.length||is('relative',open)||plain(open)&&open.kind==='marker'&&!outward(open)))return
  // "All arrows that don't touch Kiln": those that the ends do not tell. "All arrows that are not dashed": not all of them.
  // Only up to a sign or a word that opens another part: "all the arrows, but not the one into Kiln" leaves one out.
  const stop=line.findIndex((p,i)=>i>at&&(nameAt.has(p)||p.symbol||joins(p)||book.exceptWord.includes(p.key))),denied=line.slice(at+1,stop<0?at+6:stop).some(negates)
  if(denied&&!ends.length)return {objects:[],reason:'a condition on the arrows that is not read'}
  const told=denied?edges.filter(e=>!fit.includes(e)):fit
  const out=leftOut(line,edges,nameAt,kinds,head),objects=told.filter(e=>!out.has(e.id)).map(e=>e.id)
  return {objects,several:count!==undefined&&count>1&&count!==objects.length,
    reason:(ends.length?'the arrows told by their ends':'all the arrows')+(out.size?', without those the message leaves out':'')}
}
