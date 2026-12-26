// Arrows told in words: "the links", "every line that touches Kiln", "the arrows into Kiln or Glaze", "all the
// connections but the one from Mill to Oven", "the arrow that Mill sends out". An arrow has no name, so a message
// tells it by its ends. No list of verbs is kept: a small word of direction says which end is meant, whatever the
// verb, and without one either end may be. Counted on 26 December over the requests of round seventeen about several
// arrows: 288 were not found before, 77 are not found with this.
import book from './book.mjs'
import said from '../described-book.mjs'
import {formAmong,looksPlural,numberOf} from '../../common/words/index.mjs'
import {isEdge} from './described.mjs'

const plain=p=>!!p&&!p.literal&&!p.symbol
const is=(list,p)=>plain(p)&&said[list].includes(p.key)
const verb=(list,p)=>plain(p)&&!!formAmong(p.key,said[list])
const joins=p=>!!p&&(p.symbol?p.key===',':book.listJoin.includes(p.key))
const outward=p=>is('away',p)||verb('outgoing',p),inward=p=>is('toward',p)&&p.key!=='at'||p?.key==='in'||verb('incoming',p)

// What the words after the word for the arrow say of its ends: rows of {id, role}. The phrase ends at a sign, at a
// word that opens another clause, or where the words go on without a name.
function endsAfter(line,at,nameAt){
  const ends=[]
  let gap=[],role,i=at+1
  for(;i<line.length;i++){
    const p=line[i],m=nameAt.get(p)
    if(m){
      const from=gap.some(outward),to=gap.some(inward),bare=gap.every(q=>is('relative',q)||book.determiner.includes(q.key))
      if(gap.some(q=>plain(q)&&q.key==='between'))role='among'
      else if(ends.length&&gap.every(joins))role=ends.at(-1).role
      else if(from!==to)role=from?'from':'to'
      else if(from||!bare)role='either'
      // "The arrow that Mill sends out", "the arrow Mill gets": the named node does it.
      else{
        const next=line.slice(i+m.span.length,i+m.span.length+3)
        role=next.some(q=>verb('receive',q))?'to':next.some(q=>is('toward',q)||is('away',q))||gap.length&&next.length?'from':'either'
      }
      ends.push({id:m.id,role})
      gap=[]
      i+=m.span.length-1
      continue
    }
    const next=line[i+1]
    if(p.symbol&&p.key!==','||p.literal)break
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
const fitting=(edges,ends)=>{
  const of=role=>ends.filter(e=>e.role===role).map(e=>e.id),from=of('from'),to=of('to'),either=of('either'),among=of('among')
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
  const head=hits.find(p=>plain(p)&&!inName.has(p)&&isEdge(kinds,p))
  if(!head||!edges.length)return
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
  const ends=endsAfter(line,at,nameAt),fit=fitting(edges,ends)
  // Three names give the arrow another end: "The arrow from Kiln to Crating should go to Rejects." See arrowByEnds.
  if(!several)return ends.length&&ends.length<3&&fit.length===1?{objects:[fit[0].id],reason:'an arrow told by its ends'}:undefined
  const open=line[at+1]
  if(!ends.length&&!every&&(!before.length||is('relative',open)||plain(open)&&open.roles.includes('marker')&&!outward(open)))return
  const out=leftOut(line,edges,nameAt,kinds,head),objects=fit.filter(e=>!out.has(e.id)).map(e=>e.id)
  return {objects,several:count!==undefined&&count>1&&count!==objects.length,
    reason:(ends.length?'the arrows told by their ends':'all the arrows')+(out.size?', without those the message leaves out':'')}
}
