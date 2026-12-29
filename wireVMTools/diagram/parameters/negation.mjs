// What a message puts out of reach, read from its clauses alone. Review of 24 December, 21:08: of 72 hidden
// messages with a negation the change that the message rules out was made in 15, and in 8 a node the message
// protects was deleted ("Do not remove Parser." deleted Parser).
// The policy selects the tool and the node. Before the node is changed the tool looks whether the message puts
// that node under a negation, and then leaves it and says why. A node is out of reach when it is
//   negated   what a negated clause acts on: "Do not remove Parser", "Delete Cache but not Parser",
//             "Make Parser red, not Cache";
//   excepted  the far end of a relation of exception, or what stands after "instead of": "all nodes except
//             Parser", "everything apart from Cache and Queue", "Remove Cache instead of Parser";
//   kept      what a verb of leaving acts on: "Leave Parser as it is", "Keep Cache";
// The lists are words of grammar in the book: markers of exception, "instead of", verbs of leaving, verbs of
// wanting. No word of drawing: which change is meant is not asked. A node that the message also names outside the
// negation is in reach again: "Do not remove Parser. Make Parser red." A new name is never refused for it: in
// talk about names the negated thing is the wrong name, "the name should be pot bunker, not practice green".
// Each exception here was read from taught rows that the first form of the rule refused: 54 of 19,400.
import book from './book.mjs'
import {objectMentions,occurrences,requestScope} from './scope.mjs'
import {negates} from './described.mjs'
import register from '../register-book.mjs'
import said from '../described-book.mjs'
import {formAmong,numberOf} from '../../common/words/index.mjs'

const fold=s=>String(s??'').trim().normalize('NFKC').toLowerCase()
const bits=g=>g.key.split(' ')
const modifiers=g=>g.under.filter(c=>c.kind==='modifier').map(c=>c.key)
const argument=(g,role)=>g.under.some(c=>c.role===role)
// A verb of action, "do not remove Parser". Not a verb of wanting or a form of "be": "I do not need Porters" asks for
// Porters to go, and "it's not root chips" says a name is wrong. "Do not leave Kiln behind", "don't forget Kiln" take it in.
const acts=v=>(k=>!book.wantVerb.includes(k)&&!book.copula.includes(k)&&!formAmong(k,book.leaveWord)&&!formAmong(k,book.forgetWord))(v.key)
// The verb left out, "inspection goes purple; Work Order doesn't": its subject is left out of what was said.
const elided=g=>g.role==='subject'&&g.verb?.negated&&book.elided.includes(g.verb.key)&&!argument(g.verb,'complement')

// True when a bare negated nominal immediately leads into an endRole target nominal
// with no pause boundary ("but not Harbor to Intake"), so it names a negated arrow endpoint.
function pairedEndTarget(at,groups,sentParts){
  const g=groups[at],next=groups[at+1]
  if(!g||!next)return false
  let target=null
  if(next.kind==='nominal'&&Object.hasOwn(book.endRole,fold(next.marker)))target=next
  else if(next.kind==='marker'&&Object.hasOwn(book.endRole,fold(next.key))&&groups[at+2]?.kind==='nominal')target=groups[at+2]
  if(!target)return false
  const fromIdx=g.parts?.at(-1),toIdx=target.parts?.[0]
  const hasPause=sentParts&&fromIdx!==undefined&&toIdx!==undefined&&
    sentParts.slice(fromIdx+1,toIdx+1).some(x=>x.boundary)
  return !hasPause
}
// The way in which the message puts a nominal out of reach, or nothing. groups: those of its sentence.
function reach(g,groups,sentParts){
  const at=groups.indexOf(g),sign=c=>!!c&&bits(c).some(k=>Object.hasOwn(book.arrowSymbol,k))
  // What stands beside an arrow sign is a typed drawing, "Requests <- Staff Rota <- Absences", and nothing in it is
  // left alone.
  if(g.kind!=='nominal'||sign(g)||sign(groups[at-1])||sign(groups[at+1]))return
  const above=g.verb,verb=above?.kind==='verb'?above.key:undefined,marker=fold(g.marker),object=g.role==='complement'
  // The sentence speaks of all of something.
  const all=groups.some(c=>c.kind==='nominal'&&bits(c).some(k=>book.universal.includes(k)))
  // "Remove Cache instead of Parser", "all of them but Kiln": the list after such a word is the one left alone. The
  // reading joins the two, as names or as two pieces without a verb.
  const alike=c=>c.kind==='nominal'&&c.verb===above&&c.role===g.role&&c.marker===g.marker
  let j=at-1
  while(j>=0&&(alike(groups[j])||groups[j].verb&&alike(groups[j].verb)||groups[j].kind==='conjunction'&&book.listJoin.includes(groups[j].key)))j--
  if(groups[j]?.kind==='conjunction'){
    const word=groups[j].key,joined=groups.slice(0,j).some(alike)
    if(joined&&book.insteadWord.includes(word)||all&&(joined||!above)&&book.exceptWord.includes(word))return 'excepted'
  }
  // Fronted negated object: "Please, regulation you must not erase" — the complement stands at the front with no
  // verb attached, before the subject and its negated transitive verb that has no complement of its own.
  if(!above&&object&&!g.negated){
    const next=groups.slice(at+1).find(c=>c.kind==='verb')
    if(next&&next.negated&&acts(next)&&!argument(next,'complement'))return 'negated'
  }
  // Trailing discourse negation at the end of a clause/message: "Hexagon for chutes; for city vans, no."
  if(!g.negated&&groups[at+1]?.kind==='discourse'&&groups[at+1].key==='no'&&at+1===groups.length-1)return 'excepted'
  // As a fragment that leans on a clause before it, "but not Parser", "not Cache". "Why not, Cache too" leans on nothing.
  // "Not only Kiln", "not just Kiln" takes Kiln in and more beside it.
  if(g.negated&&object)return above&&!book.onlyWord.includes(groups[at-1]?.key)?(pairedEndTarget(at,groups,sentParts)?'end':'excepted'):undefined
  if(g.role&&verb!==undefined){
    if(elided(g))return 'excepted'
    if(object&&above.negated&&acts(above))return 'negated'
    // "Don't make Arboretum go away": the one that would do it stands in a clause under the verb.
    const upper=above.verb
    if(!object&&!above.marker&&upper?.negated&&upper.form==='imperative'&&acts(upper))return 'negated'
    if(!object)return
    // An order to leave a thing alone: "Leave Parser as it is", "Keep Cache". "Keep Cache tiny" asks for a
    // change, and "that leaves Cache without a purpose" is no order.
    // "Excluding Kiln", "leaving Kiln out", "leaving Kiln and Mill alone": said beside the order, in -ing.
    // "An arrow leaving Kiln" leaves nothing out.
    const more=modifiers(above).length>0
    if(!above.negated&&verb.endsWith('ing')&&!argument(above,'subject')&&(book.exceptWord.includes(verb)||more&&formAmong(verb,book.leaveWord)))return 'excepted'
    if(!above.negated&&book.leaveWord.includes(verb)&&above.form==='imperative'&&!more)return 'kept'
    // "Every node that isn't Kiln".
    if(all&&upper?.kind==='nominal'&&above.negated&&book.copula.includes(verb))return 'excepted'
    // "Everything in circles, without touching Kiln."
    // "Rather than scrapping Rail, scrap Desk": what the clause after it acts on.
    if(all&&book.negative.includes(fold(above.marker))||book.insteadWord.includes(fold(above.marker)))return 'excepted'
    return
  }
  if(g.role)return
  // "Other than", "aside from": of a marker of two words the reading may give the first as a modifier of the clause.
  const other=groups.slice(0,at).some(c=>c.kind==='modifier'&&c.verb===above&&book.exceptWord.includes(c.key+' '+marker))
  // "We're finished, except that Hill Barn should be a document": what follows is a clause of its own, and
  // its subject is not left out of anything. The reading may give "that Hill Barn" as one nominal.
  // "Nothing except Parser", "no text besides Parser": an exception to nothing is the thing that is wanted.
  const none=above?.kind==='nominal'&&(book.negativePronoun.includes(bits(above).at(-1))||bits(above)[0]==='no')
  if(!none&&bits(g)[0]!=='that'&&(book.exceptWord.includes(marker)||book.insteadWord.includes(marker)||other))return 'excepted'
  // "Connect Parser to Cache but not to Queue", "never to Translators": the end of an arrow that is not
  // wanted. The node itself may be made, coloured or named.
  // "Orange for all of them, not Kiln": no marker, and it hangs from the word for all.
  // "Gold goes on pantry, and not on Canned Goods": a non-arrow marker ("on", "for") rules out the node itself.
  // "start at A, not at B": "at" names an arrow endpoint, like "to"/"from".
  if(g.negated)return (!marker&&pairedEndTarget(at,groups,sentParts))?'end':(!marker&&all&&above?.kind==='nominal')||(marker&&marker!=='at'&&!Object.hasOwn(book.endRole,marker))?'excepted':'end'
  // Paired negated endpoint phrase: "not from Harbor to Intake" or "not Harbor to Intake" where the reader only marks
  // negation on the first endpoint chunk. Walk back across bare markers (no verb/conjunction/pause boundary).
  if(marker&&Object.hasOwn(book.endRole,marker)){
    let k=at-1
    while(k>=0&&groups[k].kind==='marker')k--
    const prev=groups[k],pm=fold(prev?.marker)
    const fromIdx=prev?.parts?.at(-1),toIdx=g.parts?.[0]
    const hasPause=sentParts&&fromIdx!==undefined&&toIdx!==undefined&&
      sentParts.slice(fromIdx+1,toIdx+1).some(x=>x.boundary)
    if(!hasPause&&prev?.kind==='nominal'&&prev.negated&&(!pm||(Object.hasOwn(book.endRole,pm)&&pm!==marker)))return 'end'
  }
  // A name of several words may be read as a nominal with others hanging from it without a marker: "Silo 3 92",
  // "Grain Cart 88". They share its fate. Only a number hangs so from a name.
  if(!marker&&above?.kind==='nominal'&&/^\p{N}/u.test(g.key))return reach(above,groups)
}

// What the readers of loose words below share: the nodes named, the words that are no part of a name, and those that
// go on with a list, "Kiln, the Oven and Press".
const any=(words,...lists)=>words.some(p=>p.key.split(' ').some(k=>lists.some(list=>formAmong(k,book[list]))))
function named(parts,scene){
  const names=objectMentions(parts,scene),inName=new Set(names.flatMap(m=>m.span))
  return {names,inName,loose:p=>!p.literal&&!p.symbol&&!inName.has(p),
    joins:p=>p.symbol?p.key===',':!inName.has(p)&&(book.listJoin.includes(p.key)||book.determiner.includes(p.key))}
}

// "Keep only Kiln", "only Kiln and Oven stay", "nothing but Kiln should remain": what is said is what stays, and the
// hint, which holds the word that shuts the others out, means those others. Undefined where nothing is kept so.
export function keptAlone(context,scene,hint){
  const {parts}=context,{names,inName,loose,joins}=named(parts,scene)
  const shuts=hint.find(p=>loose(p)&&(book.onlyWord.includes(p.key)||
    book.negativePronoun.includes(p.key)&&book.exceptWord.includes(parts[parts.indexOf(p)+1]?.key)))
  if(!shuts||!any(parts.filter(p=>p.sentence===shuts.sentence&&loose(p)),'keepWord','leaveWord','stayWord'))return
  const inside=i=>parts[i]?.sentence===shuts.sentence
  let i=parts.indexOf(shuts)+1
  while(inside(i)&&!inName.has(parts[i]))i++
  const kept=new Set()
  for(;inside(i)&&(inName.has(parts[i])||joins(parts[i]));i++)for(const m of names)if(m.span.includes(parts[i]))kept.add(m.id)
  const others=scene.objects.filter(o=>o.kind==='node'&&!kept.has(o.id)).map(o=>o.id)
  return kept.size&&others.length?others:undefined
}

// All of them but one, however the exception is said. The clauses above read the forms that the reading ties to the
// name; "just not Kiln", "leave Kiln alone", "with the exception of Kiln", "I still need Kiln" hang loose from it, and of
// sixteen such messages eight deleted Kiln with the others (27 December). One principle for them: where something is
// asked of all the nodes, a node named apart beside a sign of exception stays out of that, and of nothing else: "all of
// them green except Kiln, and delete Kiln". The words beside a name are those between it and the next sign of the text
// or word of joining, across a list of names. The signs: a negation, a marker of exception, a verb of keeping, staying
// or leaving, and where all are to be removed also one of needing.
//   No exception: "not only Kiln", "not even Kiln", which take it in; "we do not need Kiln", which denies the need; "Kiln goes too".
//   The last word on a name decides, "keep Kiln? No, delete everything, Kiln included": {taken: true}.
// Returns the mentions, each with removes: whether what was asked of all is that they go.
export function spared(context,scene){
  const {parts}=context.completeReading?requestScope(context.completeReading):context
  const every=parts.map((p,i)=>!p.literal&&!p.symbol&&book.universal.includes(p.key)?i:-1).filter(i=>i>=0)
  if(!every.length)return []
  const {names,inName,loose,joins}=named(parts,scene)
  // From one end of the name outwards: over a list of names, then the words as far as the next sign or joining word.
  const beside=(i,step,list=true)=>{
    let k=i+step
    const inside=j=>parts[j]&&parts[j].sentence===parts[i].sentence&&!every.includes(j)
    if(list)for(let j=k;inside(j)&&(inName.has(parts[j])||joins(parts[j]));j+=step)if(inName.has(parts[j])||step<0&&!parts[j].symbol&&!book.listJoin.includes(parts[j].key))k=j+step
    const words=[]
    for(;inside(k)&&loose(parts[k])&&!book.listJoin.includes(parts[k].key)&&!(step>0&&parts[k].boundary);k+=step){
      words.push(parts[k])
      if(step<0&&parts[k].boundary)break
    }
    return step<0?words.reverse():words
  }
  // "Everything goes", "take them all away"; "all coming out of the engine" is no removal.
  const removes=every.some(i=>{
    const before=beside(i,-1),after=beside(i,1)
    return any([...before,...after],'removeWord')||any([...before,...after.slice(-1),...after.filter(p=>p.kind==='verb')],'goingWord')
  })
  const verbs=words=>words.filter(p=>p.kind==='verb')
  const text=words=>' '+words.map(p=>p.key).join(' ')+' '
  // What the words on one side of a name say of it.
  const sign=(words,after)=>{
    const no=words.findIndex(negates)
    if(no>=0&&!book.exceptWord.includes(words[no].key)){
      if(book.takesIn.includes(words[no+1]?.key))return false
      // With a verb of its own the negation is said of that verb. "Do not forget the arrow from Kiln", "do not leave Kiln
      // behind", "we do not need Kiln" leave nothing out; where all are to go, any other verb does, "don't throw Kiln
      // out", "Kiln must not be deleted", and beside another change one of touching, "without touching Kiln".
      const own=verbs(words)
      // "Kiln isn't connected" only tells; "bigger, but Kiln not" leaves it out.
      return !own.length&&(!after||no===words.length-1)||any(own,'touchWord')||removes&&!any(own,'leaveWord','wantVerb','denialWord','forgetWord')&&(after||any(own,'removeWord','goingWord'))
    }
    if(any(words,'asItWas'))return true
    if(any(words,'removeWord'))return false
    // "But" may only join two sentences; it leaves out what stands right after it.
    if(!after&&book.exceptWord.some(term=>term==='but'?text(words).endsWith(' but '):text(words).includes(' '+term+' ')))return true
    const near=after?words:words.slice(-3)
    // "The left side", "in use": these two are signs only as verbs, and "all the arrows leaving Kiln" is a direction.
    return any(near,'keepWord','stayWord')||verbs(near).some(p=>book.leaveWord.includes(p.key))||removes&&any(verbs(near),'wantVerb')
  }
  const taken=(before,after)=>book.withIt.some(term=>text(before).endsWith(' '+term+' ')||text(after).startsWith(' '+term+' '))||
    before.some((p,i)=>negates(p)&&book.takesIn.includes(before[i+1]?.key))
  const result=new Map()
  for(const m of names){
    if(every.some(i=>m.span.includes(parts[i])))continue
    const first=parts.indexOf(m.span[0]),last=parts.indexOf(m.span.at(-1)),before=beside(first,-1),after=beside(last,1),next=beside(last,1,false)
    // "Leaving Kiln as it is", "let Kiln be".
    const untouched=before.at(-1)&&(formAmong(before.at(-1).key,book.leaveWord)||before.at(-1).key==='let')&&book.leftAs.includes(after[0]?.key)
    const lead=untouched||sign(before,false),spare=lead||sign(after,true)
    // "Bin all but Glaze, Kiln is going too"; "Kiln goes purple" and "leaving Kiln out" say nothing of the kind.
    const goes=any(next,'removeWord','goingWord')&&!next.some(negates)&&book.withIt.some(term=>text(next).includes(' '+term+' '))
    if(!spare&&taken(before,after)||goes&&!sign(beside(first,-1,false),false))result.set(m.id,{...m,removes,taken:true})
    else if(spare)result.set(m.id,{...m,removes})
  }
  return [...result.values()]
}

// The nodes of the drawing that the message puts out of reach: node id -> {how, span}. A node named again
// outside every negation is not among them.
// left, from version 19: also what a later sentence names again. "Delete every node but Kiln. And give Kiln a new name" deleted Kiln
// with the others (26 December): what is left out of all of them stays out of them, whatever is said of it after.
// The same for one word, for what has no name: "Don't touch the arrow from Kiln to Mill. Remove the arrow into Kiln."
const wayOf=context=>p=>reach(p.chunk,context.chunks[p.sentence],context.parts.filter(x=>x.sentence===p.sentence))
export const barredWord=context=>p=>!!wayOf(context)(p)
export function outOfReach(context,scene,left){
  const result=new Map(),all=context.parts,how=wayOf(context)
  // In the order of the text. A negated verb rules out its own action: a node named again outside it is in reach.
  // What is left out or kept is so until the message says otherwise: the last mention decides, "Paint Cape gold.
  // No, leave Cape be."
  const free=new Set(),last=new Map(),out=new Map()
  for(const m of objectMentions(all,scene).sort((a,b)=>a.span[0].index-b.span[0].index)){
    // Every word of the name stands in what is put out of reach: "Leave requests", a node, is not what "leave"
    // acts on.
    const ways=m.span.map(how)
    // Beside a verb left out only where the subject is a name and no more: the reading may give half the sentence as the subject.
    const alone=m.span.every(p=>!elided(p.chunk)||bits(p.chunk).filter(k=>!book.determiner.includes(k)).length===m.span.length)
    const way=ways.every(Boolean)&&alone?ways[0]:undefined
    if(way==='excepted'||way==='kept')out.set(m.id,{how:way,span:m.span})
    if(way)result.set(m.id,{how:way,span:m.span})
    else free.add(m.id)
    last.set(m.id,way)
  }
  for(const id of free){
    const entry=result.get(id)
    if(!entry)continue
    if(entry.how==='negated'||!last.get(id))result.delete(id)
    else if(entry.how==='end'){
      const sent=entry.span?.[0]?.sentence
      const hasOtherBlockedEnd=[...result.entries()].some(([oid,oe])=>oid!==id&&oe.how==='end'&&!free.has(oid)&&oe.span?.[0]?.sentence===sent)
      if(hasOtherBlockedEnd)result.delete(id)
    }
  }
  if(left)for(const [id,entry] of out)result.set(id,entry)
  for(const m of spared(context,scene))if(m.taken)result.delete(m.id)
    else if(!result.has(m.id))result.set(m.id,{how:'spared',span:m.span,removes:m.removes})
  return result
}
// "Don't delete Parser, rename it to Lexer": a clause without a negation that acts on a word pointing back. The
// negated verb then rules out its own action and no other; which action that is, is not asked: only a deletion
// stays refused.
export function pointsBack(context,back){
  // "It", "them", "both"; "that one", "those two".
  const several=k=>Object.hasOwn(register.group,k)
  const pointing=g=>{
    // "Them all" is "them".
    const before=bits(g).filter((k,i)=>!i||!book.universal.includes(k)),head=before.pop()
    return back.includes(head)||several(head)||(said.head.includes(head)||!!numberOf(head))&&before.some(k=>back.includes(k)||several(k))
  }
  return context.chunks.some(groups=>groups.some(g=>g.kind==='nominal'&&g.role==='complement'&&!g.negated&&g.verb&&!g.verb.negated&&pointing(g)))
}
// The same for a name that is not on the drawing yet: "Add Parser and Cache but not Queue".
export function nameOutOfReach(context,name){
  const spans=occurrences(context.parts,name)
  const ways=spans.map(span=>{
    const each=span.map(wayOf(context))
    return each.every(Boolean)?each[0]:undefined
  })
  // A new node is not made where the message leaves the name out, "Add Parser and Cache but not Queue". What is
  // kept, forbidden to touch, or only not wanted as the end of an arrow can still be new.
  return spans.length&&ways.every(way=>way==='excepted')?{how:ways[0],span:spans[0]}:undefined
}
// The reply and the record of a refusal.
export function leftAlone(label,{how,span},hint){
  const said=how==='end'?'The message wants no arrow at “'+label+'”, so I drew none.':how==='excepted'?'The message leaves “'+label+'” out, so I did not change it.':
    how==='kept'||how==='spared'?'The message says to leave “'+label+'” as it is, so I did not change it.':
    'The message says not to do that to “'+label+'”, so I left it as it is.'
  return Object.assign(Error(said),{resolution:{rule:'negation',decision:'refuse',confidence:'strong',overrode:false,hint:{...hint},
    reason:'the message puts the node under a negation: '+how,
    segment:null,consumed:span.map(p=>p.index),used:span.map(p=>p.value),skipped:[]}})
}
