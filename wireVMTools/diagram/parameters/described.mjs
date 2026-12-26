// The nodes that a description means where it holds no name of theirs: "the last two", "the green ones", "the
// others", "the new one", "the one after Kiln", "the one with no arrows". Inside draw-find only, under
// describedLookup (version 16 of execution): the policy points at the description, the drawing says which nodes
// fit it. Of 2,023 written messages that no fit saw, 331 speak of a node without its name; wireVSS picked it right
// in 150 when it had to compare colours and count nodes itself (26 December).
// Every word of the description must be known here: a hint with any other word is left to the rest of the lookup.
import {numberOf,looksPlural,formAmong,baseForms} from '../../common/words/index.mjs'
import {descriptionFields,nodesThatFit,inOrder} from '../lookup.mjs'
import defaults from '../lookup-book.mjs'
import said from '../described-book.mjs'
import {outOfReach} from './negation.mjs'
import book from './book.mjs'
import {objectMentions,requestScope} from './scope.mjs'

const is=(list,p)=>!p.literal&&!p.symbol&&said[list].includes(p.key)
const isEdge=(kinds,p)=>kinds[p.key]==='edge'||book.nodeWord.includes(p.key)&&!book.nodeNoun.includes(p.key)

// span: the words of the hint in the message. Returns the nodes and the reason, or nothing.
export function describedNodes(c,scene,span,context,focus=''){
  const kinds=(c.lookupBook??defaults).kind,nodes=scene.objects.filter(o=>o.kind==='node'),edges=scene.objects.filter(o=>o.kind==='edge')
  const {parts}=context,names=objectMentions(parts,scene),inName=new Set(names.flatMap(m=>m.span))
  if(!nodes.length||!span.length||span[0].literal||inName.has(span[0]))return
  // The clause from the hint on, as far as the next sign: a name in it can be what the description leans on.
  const line=parts.filter(p=>p.sentence===span[0].sentence),from=line.indexOf(span[0])
  let end=from
  while(end<line.length&&end<from+12&&(!line[end].symbol||span.includes(line[end])))end++
  const run=line.slice(from,end)
  // "The one after it": what was talked about last stands for its name.
  const it=run.findIndex((p,i)=>i&&p.key==='it'&&!p.literal),leaning=focus&&it>0?[...names,{id:focus,span:[run[it]]}]:names
  const anchor=leaning.filter(m=>run.includes(m.span[0])).sort((x,y)=>run.indexOf(x.span[0])-run.indexOf(y.span[0]))[0]
  const links=p=>!p.literal&&!!formAmong(p.key,said.link)||isEdge(kinds,p)
  let words=span.filter(p=>!inName.has(p)),rows=nodes,reason=[]

  // Beside a named node, along the arrows: "the one after Kiln", "what feeds Kiln", "the one Kiln points to".
  if(anchor&&run.some(p=>is('head',p))){
    const at=run.indexOf(anchor.span[0]),gap=run.slice(0,at),last=gap.findLast(p=>!book.determiner.includes(p.key))
    const verb=gap.findIndex(links),order=gap.findIndex(p=>is('after',p)||is('before',p))
    const next=edges.filter(e=>e.start===anchor.id).map(e=>e.end),past=edges.filter(e=>e.end===anchor.id).map(e=>e.start)
    let side,cut
    if(order>=0&&last===gap[order]){
      side=is('after',last)?next:past;cut=order
      const i=nodes.findIndex(o=>o.id===anchor.id)+(is('after',last)?1:-1)
      if(!side.length&&nodes[i])side=[nodes[i].id]
    }else if(verb>=0){
      side=last===gap[verb]&&!isEdge(kinds,last)||is('toward',last)?past:is('away',last)?next:undefined;cut=verb
    }else if(gap.every(p=>is('head',p)||is('filler',p)||book.determiner.includes(p.key))&&
      run.slice(at+anchor.span.length,at+anchor.span.length+4).some(links)){side=next;cut=at}
    if(side){
      rows=nodes.filter(o=>side.includes(o.id));reason.push('beside a named node')
      words=gap.slice(0,cut)
    }
  }
  // The last one drawn, told by what was done: "the one I just added".
  let fresh=false
  const just=run.findIndex(p=>p.key==='just')
  if(!reason.length&&just>0&&just<6&&run[just+1]&&is('made',run[just+1])&&run.slice(0,just).some(p=>is('head',p))){
    fresh=true
    words=run.slice(0,just).filter(p=>!book.speaker.includes(p.key)&&!is('filler',p))
  }
  // Without an arrow: "the one on its own", "the box with nothing attached".
  if(!reason.length){
    const own=run.findIndex((p,i)=>is('alone',p)||is('itself',p)&&i&&is('possessive',run[i-1])||
      is('none',p)&&run.slice(i+1,i+4).some(links))
    if(own>=0&&run.slice(0,own).some(p=>is('head',p)||kinds[p.key]==='node')&&run.slice(0,own).every(p=>!inName.has(p))){
      rows=rows.filter(o=>!edges.some(e=>e.start===o.id||e.end===o.id));reason.push('without an arrow')
      words=run.slice(0,own).filter(p=>!is('filler',p))
    }
  }
  if(words.some(p=>p.symbol||p.literal))return
  const has=list=>words.some(p=>is(list,p))
  fresh||=has('fresh')
  if(has('rest')){
    // All that the message neither names nor has looked up before this.
    const whole=context.completeReading?requestScope(context.completeReading).parts:parts
    const spoken=new Set([...objectMentions(whole,scene).map(m=>m.id),...context.references.map(r=>r.id)])
    if(!spoken.size)return
    rows=rows.filter(o=>!spoken.has(o.id));reason.push('the rest')
  }
  const number=p=>{const n=p.key==='one'?undefined:numberOf(p.key);return n&&n.kind!=='ordinal'&&n.value>1&&n.value<=nodes.length?n.value:undefined}
  const count=words.map(number).find(Boolean)
  const plural=!!count||has('many')||words.some(p=>looksPlural(p.key)&&(kinds[p.key]==='node'||baseForms(p.key).some(k=>c.book.shape[k])))
  const rest=words.filter(p=>!is('head',p)&&!is('rest',p)&&!is('fresh',p)&&!is('filler',p)&&!number(p)&&!book.determiner.includes(p.key))
  const fields=rest.length?descriptionFields(c,rest.map(p=>p.key)):{}
  if(!fields||fields.kind&&fields.kind!=='node'||fields.rank==='middle')return
  const looks=!!(fields.colour||fields.shape||fields.size||fields.extremum),placed=!!(fields.rank||fields.ordinal!==undefined||fields.side)
  if(looks){rows=nodesThatFit(c,rows,fields);reason.push('by the look')}
  if(c.parameterRules?.negation&&plural){const barred=outOfReach(context,scene);rows=rows.filter(o=>!barred.has(o.id))}
  if(placed||fresh){
    // The order on the drawing where the nodes stand in a line, else the order in which they were drawn.
    const list=fresh&&!placed?rows:inOrder(rows,fields.side),n=count??1
    if(n>list.length||plural&&!count)return
    if(fresh&&!placed||fields.rank==='last')rows=list.slice(-n)
    else if(fields.reverse)rows=[list[list.length-fields.ordinal]].filter(Boolean)
    else if(fields.ordinal!==undefined)rows=n>1?[]:[list[fields.ordinal-1]].filter(Boolean)
    else rows=list.slice(0,n)
    reason.push(placed?'by the order':'the last drawn')
  }
  // "the cards", "the boxes": nothing but the word for the kind, in the plural, means all of them.
  // In the singular, the only node of the drawing: "the box should be violet".
  if(!reason.length){
    if(count||!words.some(p=>kinds[p.key]==='node'||book.nodeNoun.includes(p.key))||!plural&&nodes.length>1)return
    reason.push(plural?'all of the kind':'the only one')
  }
  if(!rows.length||count&&rows.length!==count||rows.length>1&&!plural)return
  return {objects:rows.map(o=>o.id),reason:reason.join(', ')}
}
