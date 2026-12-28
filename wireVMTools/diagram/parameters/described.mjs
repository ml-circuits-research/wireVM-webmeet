// The nodes that a description means where it holds no name of theirs: "the last two", "the green ones", "the
// others", "the new one", "the one after Kiln", "the one with no arrows". Inside draw-find only, under
// describedLookup (version 16 of execution): the policy points at the description, the drawing says which nodes
// fit it. Of 2,023 written messages that no fit saw, 331 speak of a node without its name; wireVSS picked it right
// in 150 when it had to compare colours and count nodes itself (26 December).
// Every word of the description must be known here: a hint with any other word is left to the rest of the lookup.
import {auxiliaryOf,classesOf,numberOf,looksPlural,formAmong,baseForms} from '../../common/words/index.mjs'
import {descriptionFields,nodesThatFit,inOrder} from '../lookup.mjs'
import defaults from '../lookup-book.mjs'
import said from '../described-book.mjs'
import {outOfReach} from './negation.mjs'
import book from './book.mjs'
import register from '../register-book.mjs'
import {objectMentions,requestScope} from './scope.mjs'

const is=(list,p)=>!p.literal&&!p.symbol&&said[list].includes(p.key)
const possOut=new Set(['target','destination','successor','next','child','output','recipient'])
const possIn=new Set(['source','origin','predecessor','feeder','parent','input','sender'])
export const isPossessiveNeighbor=span=>span.some((p,i)=>book.possessive.includes(p.key)&&span[i+1]&&(possOut.has(span[i+1].key)||possIn.has(span[i+1].key)))
// Conservative 1-edit Damerau-Levenshtein check for misspelled long edge nouns ("arraw", "arow", "conection").
// Requires matching first letter so words like "narrow", "marrow", or "barrow" never match "arrow".
function oneEdit(a,b){
  if(Math.abs(a.length-b.length)>1)return false
  if(a.length===b.length){
    let diff=0
    for(let i=0;i<a.length;i++){
      if(a[i]===b[i])continue
      if(i+1<a.length&&a[i]===b[i+1]&&a[i+1]===b[i]){diff++;i++}
      else diff++
      if(diff>1)return false
    }
    return diff===1
  }
  const [s,l]=a.length<b.length?[a,b]:[b,a]
  let i=0,j=0,skip=0
  while(i<s.length&&j<l.length){
    if(s[i]===l[j]){i++;j++;continue}
    if(++skip>1)return false
    j++
  }
  return true
}
function nearEdge(kinds,key){
  if(typeof key!=='string'||key.length<4||kinds[key]||classesOf(key).length||numberOf(key))return false
  for(const k of Object.keys(kinds))if(kinds[k]==='edge'&&k.length>=5&&key[0]===k[0]&&oneEdit(key,k))return true
  for(const k of book.nodeWord)if(!book.nodeNoun.includes(k)&&k.length>=5&&key[0]===k[0]&&oneEdit(key,k))return true
  return false
}
export const isEdge=(kinds,p)=>kinds[p.key]==='edge'||book.nodeWord.includes(p.key)&&!book.nodeNoun.includes(p.key)||
  !p.literal&&!p.symbol&&nearEdge(kinds,p.key)

const isHead=(kinds,p)=>is('head',p)||!p.literal&&kinds[p.key]==='node'
// A word that carries meaning of its own: no word of grammar, no number, none of the small words of a description.
const content=p=>!p.symbol&&!p.literal&&!classesOf(p.key).length&&!numberOf(p.key)&&!book.determiner.includes(p.key)&&
  !['toward','away','filler','near','relative'].some(list=>is(list,p))
// "Not", and an auxiliary with it in one word, "aren't", also as it is typed in haste, "arent".
export const negates=p=>{
  const bare=p.key.replaceAll("'",'').replaceAll('’',''),stem=bare.endsWith('nt')?bare.slice(0,-2):''
  return !p.literal&&(classesOf(p.key).includes('negation')||!!stem&&stem!=='be'&&!!auxiliaryOf(stem))
}
const among=(list,p)=>!!p&&!p.literal&&!!formAmong(p.key,said[list])
// "Red or blue", "red, blue and tiny": one look after the other, each a description for itself. In "aren't red or blue
// green" the second colour in a row is the change and no part of the look. What the last one says of another kind is
// said of all: "red or blue circles". Returns the looks and how many of the words they take.
const joint=p=>p.symbol?p.key===',':!p.literal&&book.listJoin.includes(p.key)
export function looksIn(c,ps,key=p=>p.key){
  const read=p=>{const f=!p||p.literal||p.symbol?undefined:descriptionFields(c,[key(p)]);return f&&(f.colour||f.shape||f.size)?f:undefined}
  const looks=[{}];let i=0
  for(;i<ps.length;i++){
    const p=ps[i],now=looks.at(-1),some=Object.keys(now).length>0
    if(book.determiner.includes(p.key)&&!some)continue
    if(some&&joint(p)&&read(ps.slice(i+1).find(q=>!book.determiner.includes(q.key)))){looks.push({});continue}
    const field=read(p)
    if(!field||Object.keys(field).some(k=>Object.hasOwn(now,k)))break
    Object.assign(now,field)
  }
  if(!Object.keys(looks[0]).length)return {looks:[],taken:0}
  const last=looks.at(-1),alike=looks.slice(0,-1).every(l=>Object.keys(l).some(k=>Object.hasOwn(last,k)))
  // "Big and red" is one look told in two words.
  return {looks:looks.length<2?looks:alike?looks.map(l=>({...last,...l})):[Object.assign({},...looks)],taken:i}
}

// On which side of a named node the described one stands. gap: the words from the start of the description to the
// name; tail: the words after the name. No list of verbs is kept: whoever does something to the name stands before
// it, whoever the name does something to stands after it, with "from" and "by" the other way round, whatever the verb.
//   what feeds X, the one sending work to X: past      what gets work from X, the one fed by X: next
//   what X feeds, where X's arrow ends: next           what X gets its work from, what X is fed by: past
// Returns the side, the words before the head (a colour, a number) and whether it was told by the order.
function besideName(kinds,gap,tail){
  // "The two that Glaze points to": the number stands for the nodes where no word for them does.
  const noun=gap.findIndex(p=>isHead(kinds,p)),h=noun>=0?noun:gap.findIndex(p=>!p.literal&&numberOf(p.key)?.kind==='cardinal')
  if(h<0||gap.some(p=>p.symbol||p.literal))return
  const between=gap.slice(h+1).filter(p=>is('relative',p)||!book.determiner.includes(p.key)),last=between.findLast(p=>p.key!=='of'),open=is('open',gap[h])
  const told=(side,order=false)=>({side,order,words:gap.slice(0,h+1).filter(p=>!is('near',p))})
  // The name does it: nothing but "that" or "which" stands before the name.
  if(between.every(p=>is('relative',p))){
    if(!open&&!between.length&&!tail.slice(0,4).some(p=>among('link',p)))return
    const words=[]
    for(const p of tail.slice(0,7)){
      if(p.symbol||p.literal||p.key==='and'||p.key==='or')break
      if(negates(p))return
      if(content(p)&&!isEdge(kinds,p)&&words.some(q=>content(q)&&!isEdge(kinds,q)))break
      if(words.length&&words.some(content)&&auxiliaryOf(p.key))break
      words.push(p)
    }
    const verb=words.find(p=>content(p)&&!isEdge(kinds,p))
    if(!verb)return
    if(among('after',verb))return told('past')
    if(among('before',verb))return told('next')
    return told(words.some(p=>is('away',p))||among('receive',verb)?'past':'next')
  }
  // The described node does it. A description goes on with "that", with "with", with a form in -ing or a participle, or
  // with the word of order itself; "what" and "whoever" with the verb. "The blue one needs an arrow to X" goes on
  // with the verb of its sentence and describes nothing.
  const first=between.find(p=>!is('near',p)),rest=between.filter(p=>!is('near',p)&&!is('relative',p)&&!is('filler',p))
  const ordered=p=>is('after',p)||is('before',p)
  // "All the boxes including Kiln", "every box barring Kiln": these take in or leave out, and describe nothing.
  if(!first||!last||between.length>7||between.some(p=>auxiliaryOf(p.key)?.modal||negates(p)||among('wanted',p)||book.withIt.includes(p.key)||book.exceptWord.includes(p.key)))return
  if(!(is('open',gap[h])&&gap[h].key!=='one'&&gap[h].key!=='ones'||is('relative',first)||first.key==='with'||ordered(first)||
    first.key.endsWith('ing')||isEdge(kinds,first)||content(first)&&baseForms(first.key).length>1&&!looksPlural(first.key)&&between.length>1))return
  if(ordered(last))return told(is('after',last)?'next':'past',true)
  const verb=rest.find(p=>content(p))
  if(!verb||!(is('toward',last)||is('away',last)||content(last)))return
  if(among('after',verb)&&last===verb)return told('next')
  if(among('before',verb)&&last===verb)return told('past')
  // "The one linked to X" does not say which way the arrow runs.
  if((verb.key.endsWith('ed')||verb.key.endsWith('t'))&&among('either',verb)&&is('toward',last))return told('either')
  return told(is('away',last)?'next':'past')
}

// span: the words of the hint in the message. Returns the nodes and the reason, or nothing.
export function describedNodes(c,scene,span,context,focus=''){
  // The hint may begin with the verb of the request, "Delete everything": the description starts after it.
  while(span.length>1&&span[0].kind==='verb'&&!span[0].literal)span=span.slice(1)
  const kinds=defaults.kind,nodes=scene.objects.filter(o=>o.kind==='node'),edges=scene.objects.filter(o=>o.kind==='edge')
  const {parts}=context,names=objectMentions(parts,scene),inName=new Set(names.flatMap(m=>m.span))
  if(!nodes.length||!span.length||span[0].literal||inName.has(span[0])&&!isPossessiveNeighbor(span))return
  // The clause from the hint on, as far as the next sign: a name in it can be what the description leans on.
  const line=parts.filter(p=>p.sentence===span[0].sentence)
  let from=line.indexOf(span[0])
  // If the hint starts at "the arrow from X" inside "where the arrow from X lands", include the leading "where"/"place".
  if(from>0&&!isHead(kinds,line[from])){
    const lead=line.slice(Math.max(0,from-4),from).findLastIndex(p=>!p.literal&&!p.symbol&&is('open',p)&&(p.key==='where'||p.key==='wherever'||p.key==='place'))
    if(lead>=0){
      const start=Math.max(0,from-4)+lead
      if(line.slice(start+1,from).every(p=>!p.symbol&&!inName.has(p)&&(book.determiner.includes(p.key)||is('relative',p)))){
        span=[...line.slice(start,from),...span];from=start
      }
    }
  }
  let end=from
  while(end<line.length&&end<from+12&&(!line[end].symbol||span.includes(line[end])))end++
  const run=line.slice(from,end)
  // The hint "one from the left" out of "the second one from the left": what stands before the word for the node in
  // the same nominal, a place in the order or a look, belongs to the description. Without it another node was changed.
  if(isHead(kinds,span[0]))for(let i=from-1;i>=0;i--){
    const p=line[i]
    if(p.symbol||p.literal||inName.has(p)||p.kind!=='nominal'||p.chunk!==span[0].chunk||
      !Object.keys(descriptionFields(c,[p.key])??{}).length)break
    span=[p,...span]
  }
  // "The one after it": what was talked about last stands for its name.
  const it=run.findIndex((p,i)=>i&&p.key==='it'&&!p.literal),leaning=focus&&it>0?[...names,{id:focus,span:[run[it]]}]:names
  const anchor=leaning.filter(m=>run.includes(m.span[0])).sort((x,y)=>run.indexOf(x.span[0])-run.indexOf(y.span[0]))[0]
  const links=p=>!p.literal&&!!formAmong(p.key,said.link)||isEdge(kinds,p)
  // "Everything that is red", "all with no arrows": the word for all stands for the nodes.
  const whole=p=>{const next=run[run.indexOf(p)+1];return !p.literal&&book.universal.includes(p.key)&&!!next&&(is('relative',next)||next.key==='with')}
  let words=span.filter(p=>!inName.has(p)),rows=nodes,reason=[]

  // Possessive neighbor and chain-end descriptions:
  // "X's target", "X's destination", "X's source", "end of (the) chain from X".
  if(!reason.length&&anchor){
    const at=run.indexOf(anchor.span[0]),gap=run.slice(0,at),tail=run.slice(at+anchor.span.length)
    // "end of (the) chain from X" -> follow outgoing edges transitively until a sink node (with cycle guard).
    const chainEnd=gap.some(p=>!p.literal&&p.key==='end')&&gap.some(p=>!p.literal&&p.key==='chain')&&gap.some(p=>is('away',p))
    if(chainEnd){
      const seen=new Set([anchor.id]);let cur=[anchor.id]
      for(;;){
        const next=[...new Set(cur.flatMap(id=>edges.filter(e=>e.start===id).map(e=>e.end)).filter(id=>!seen.has(id)))]
        if(!next.length)break
        for(const id of next)seen.add(id)
        cur=next
      }
      const sinks=cur.filter(id=>id!==anchor.id&&!edges.some(e=>e.start===id&&seen.has(e.end)))
      if(sinks.length){
        rows=nodes.filter(o=>sinks.includes(o.id));reason.push('beside a named node');words=[]
      }
    }
    // "X's target" / "X's source" (possessive 's right after anchor).
    if(!reason.length&&tail.length>=2&&book.possessive.includes(tail[0].key)){
      const noun=tail[1].key
      const side=possOut.has(noun)?'next':possIn.has(noun)?'past':undefined
      if(side){
        const ids=side==='next'?edges.filter(e=>e.start===anchor.id).map(e=>e.end):edges.filter(e=>e.end===anchor.id).map(e=>e.start)
        rows=nodes.filter(o=>ids.includes(o.id));reason.push('beside a named node')
        if(!rows.length)return {objects:[],reason:'no node stands there'}
        words=[]
      }
    }
  }
  // Beside a named node, along the arrows: "the one after Kiln", "what feeds Kiln", "the one Kiln points to".
  if(!reason.length&&anchor){
    const at=run.indexOf(anchor.span[0]),told=besideName(kinds,run.slice(0,at),run.slice(at+anchor.span.length))
    if(told){
      const next=edges.filter(e=>e.start===anchor.id).map(e=>e.end),past=edges.filter(e=>e.end===anchor.id).map(e=>e.start)
      // "The nodes linked to Kiln": several are meant, and the words do not say which way.
      const both=[...new Set([...next,...past])],many=told.words.some(p=>book.universal.includes(p.key)||looksPlural(p.key))
      let side=told.side==='next'?next:told.side==='past'?past:many||both.length===1?both:past
      // On a drawing without any arrow "after" and "before" can only mean the order in which the nodes stand.
      if(told.order&&!edges.length)side=[nodes[nodes.findIndex(o=>o.id===anchor.id)+(told.side==='next'?1:-1)]?.id]
      rows=nodes.filter(o=>side.includes(o.id));reason.push('beside a named node')
      // Told by its arrow, and there is no such arrow: nothing is meant, least of all the named node itself.
      if(!rows.length)return {objects:[],reason:'no node stands there'}
      words=told.words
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
    if(own>=0&&run.slice(0,own).some(p=>is('head',p)||kinds[p.key]==='node'||whole(p))&&run.slice(0,own).every(p=>!inName.has(p))){
      rows=rows.filter(o=>!edges.some(e=>e.start===o.id||e.end===o.id));reason.push('without an arrow')
      words=run.slice(0,own).filter(p=>!is('filler',p))
    }
  }
  // "The ones that aren't orange": every node but those of the look that stands behind the negation. Between the
  // word for the node and the negation stand words of grammar alone: "the new one goes to Kiln, not Mill" is no such.
  const top=reason.length?-1:run.findIndex(p=>isHead(kinds,p)||whole(p)),not=top<0?-1:run.findIndex((p,i)=>i>top&&negates(p)),gap=run.slice(top,Math.max(0,not))
  if(not>0&&gap.every(p=>isHead(kinds,p)||whole(p)||is('relative',p)||is('filler',p)||auxiliaryOf(p.key))&&gap.some(p=>is('relative',p)||is('open',p)&&p.key!=='one'&&p.key!=='ones')){
    const {looks}=looksIn(c,run.slice(not+1))
    if(!looks.length)return
    const fit=new Set(looks.flatMap(look=>nodesThatFit(c,rows,look)))
    rows=rows.filter(o=>!fit.has(o));reason.push('not of that look')
    words=run.slice(0,not).filter(p=>!is('relative',p)&&!is('filler',p)&&!auxiliaryOf(p.key))
  }
  // "All nodes that are blue", "the ones which are red or tiny": the same without a negation.
  const link=reason.length||top<0?-1:run.findIndex((p,i)=>i>top&&book.copula.includes(p.key))
  if(link>0&&run.slice(top+1,link).some(p=>is('relative',p))&&run.slice(top+1,link).every(p=>is('relative',p)||is('filler',p)||auxiliaryOf(p.key))){
    const {looks}=looksIn(c,run.slice(link+1))
    if(looks.length){
      const fit=new Set(looks.flatMap(look=>nodesThatFit(c,rows,look)))
      rows=rows.filter(o=>fit.has(o));reason.push('of that look')
      words=run.slice(0,link).filter(p=>!is('relative',p)&&!is('filler',p)&&!auxiliaryOf(p.key))
    }
  }
  if(words.some(p=>p.symbol||p.literal))return
  const has=list=>words.some(p=>is(list,p))
  // "The other two get blue" with the hint "the other": the number and the noun after it belong to the description.
  if(has('rest'))for(let i=line.indexOf(span.at(-1))+1;i&&i<line.length&&!line[i].symbol&&!inName.has(line[i])&&
    (isHead(kinds,line[i])||numberOf(line[i].key)?.kind==='cardinal');i++)words=[...words,line[i]]
  fresh||=has('fresh')
  if(has('rest')){
    // All that the message neither names nor has looked up before this.
    const whole=context.completeReading?requestScope(context.completeReading).parts:parts
    const spoken=new Set([...objectMentions(whole,scene).map(m=>m.id),...context.references.map(r=>r.id),...context.spoken??[]])
    if(!spoken.size)return
    rows=rows.filter(o=>!spoken.has(o.id));reason.push('the rest')
  }
  // "Both diamonds" are two of them, and "the reds" are the red ones.
  const tint=p=>looksPlural(p.key)?baseForms(p.key).slice(1).find(k=>c.ink?.[k]):undefined
  const number=p=>{if(register.group[p.key]>1)return register.group[p.key];const n=p.key==='one'?undefined:numberOf(p.key);return n&&n.kind!=='ordinal'&&n.value>1&&n.value<=nodes.length?n.value:undefined}
  const count=words.map(number).find(Boolean)
  // "Everything else", "every red node that feeds Kiln": the word for all, said of what the description leaves.
  const every=p=>reason.length>0&&book.universal.includes(p.key)
  const plural=!!count||has('many')||words.some(every)||words.some(tint)||words.some(p=>looksPlural(p.key)&&(kinds[p.key]==='node'||baseForms(p.key).some(k=>c.book.shape[k])))
  const rest=words.filter(p=>!is('head',p)&&!is('rest',p)&&!is('fresh',p)&&!is('filler',p)&&!number(p)&&!every(p)&&!book.determiner.includes(p.key))
  // "The red or blue ones": those of either look.
  const either=rest.some(joint)?looksIn(c,rest,p=>tint(p)??p.key):undefined
  if(either&&(either.taken<rest.length||!either.looks.length))return
  const fields=either?.looks.length>1?{}:either?either.looks[0]:rest.length?descriptionFields(c,rest.map(p=>tint(p)??p.key)):{}
  if(!fields||fields.kind&&fields.kind!=='node'||fields.rank==='middle')return
  const looks=!!(fields.colour||fields.shape||fields.size||fields.extremum),placed=!!(fields.rank||fields.ordinal!==undefined||fields.side)
  if(looks){rows=nodesThatFit(c,rows,fields);reason.push('by the look')}
  if(either?.looks.length>1){const fit=new Set(either.looks.flatMap(l=>nodesThatFit(c,rows,l)));rows=rows.filter(o=>fit.has(o));reason.push('by either look')}
  const barred=c.parameterRules?.negation&&plural?outOfReach(context,scene,true):new Map()
  if(barred.size)rows=rows.filter(o=>!barred.has(o.id))
  if(placed||fresh){
    // The order on the drawing where the nodes stand in a line, else the order in which they were drawn.
    const list=fresh&&!placed?rows:inOrder(rows,fields.side),n=count??1
    if(n>list.length||plural&&!count)return
    // "The last one on the right" stands at that end; "the last one from the right" is counted from it.
    const outermost=fields.side&&!words.some(p=>is('away',p))
    if(fresh&&!placed||fields.rank==='last'&&!outermost)rows=list.slice(-n)
    else if(fields.reverse)rows=[list[list.length-fields.ordinal]].filter(Boolean)
    else if(fields.ordinal!==undefined)rows=n>1?[]:[list[fields.ordinal-1]].filter(Boolean)
    else rows=list.slice(0,n)
    reason.push(placed?'by the order':'the last drawn')
  }
  // "the cards", "the boxes": nothing but the word for the kind, in the plural, means all of them.
  // In the singular, the only node of the drawing: "the box should be violet".
  if(!reason.length){
    if(count||!words.some(p=>kinds[p.key]==='node'||book.nodeNoun.includes(p.key))||!plural&&nodes.length>1)return
    // "All nodes except the red ones": what is left out is read where all of a kind are looked up.
    if(!barred.size&&run.slice(span.length).some((p,i)=>book.exceptWord.includes(p.key)&&(!i||p.key!=='but')))return
    reason.push(plural?'all of the kind':'the only one')
  }
  // The arrows lead to several nodes and the words mean one: which of them is a question for the person.
  if(rows.length>1&&!plural&&!count&&reason[0]==='beside a named node')return {objects:rows.map(o=>o.id),several:true,reason:'several nodes stand there'}
  if(!rows.length||count&&rows.length!==count||rows.length>1&&!plural)return
  return {objects:rows.map(o=>o.id),reason:reason.join(', ')}
}
