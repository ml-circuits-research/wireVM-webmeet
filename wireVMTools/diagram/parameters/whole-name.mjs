// Complete or trim a name hint by the other mentions of the same name in the whole message.
// People repeat a node name when they connect it. A word that stands next to the hint every time belongs
// to the name; a word that is missing from the other mentions does not. Falls back to the single-mention rule.
import book from './book.mjs'
import {folded,note,targetScope,words,occurrences,requestScope,objectMentions} from './scope.mjs'
import {completeLabel} from './label.mjs'
import {CONJUNCTIONS,ORDINAL_DISCOURSE} from '../../common/knowledge-base/grammar.mjs'
import lookup from '../lookup-book.mjs'

const outer=new Set([...book.nameBoundary,...book.listJoin,...book.nameLead,...book.nameOrder,...ORDINAL_DISCOURSE])
const discourseLead=p=>ORDINAL_DISCOURSE.has(p.key)||(p.key==='then'&&CONJUNCTIONS.has(p.key))
const isLetter=q=>q&&!q.literal&&!q.symbol&&q.value.length===1&&q.key>='a'&&q.key<='z'
const title=p=>/^[\p{Lu}\p{N}]/u.test(p.value)
const spoken=p=>p&&!p.symbol&&!['verb','auxiliary','marker','discourse','conjunction'].includes(p.kind)
// Verbs of connection that the reader sometimes attaches to the name before them.
const linking=new Set([book.endDependency,book.endSubject,book.directSubject].flatMap(t=>Object.keys(t??{})))
const edge=p=>spoken(p)&&!outer.has(p.key)&&!(linking.has(p.key)&&p.value===p.key)

// The plural of what the drawing itself calls a node, a colour, a shape or a size: "boxes", "diamonds".
const kindPlural=(c,key)=>key.endsWith('s')&&(book.nodeWord.includes(key)||Object.hasOwn(lookup.kind,key)||
  (k=>Object.hasOwn(c.ink,k)||Object.hasOwn(c.book.shape,k)||Object.hasOwn(c.book.scale,k))(key.slice(0,-1)))

// The reader gives the word for the nodes and the first name of a longer list as one word: "Make nodes Alder,
// Birch, Cedar and Damson." read "nodes Alder". A lower-case word for a node before a capitalised name is no part
// of it, unless the message writes both inside quotes.
export function wholeName(c,scene,a,context,isGroup=false){
  const hint=a.name??a.value,r=resolvedName(c,scene,a,context,isGroup),[first,...rest]=(r?.resolved?.name??'').trim().split(' ')
  const groupKind=isGroup&&first==='group'
  if(!rest.length||first!==folded(first)||!groupKind&&(rest[0]===folded(rest[0])||!(book.nodeWord.includes(first)||kindPlural(c,first))))return r
  if(context.parts.some(p=>p.literal&&p.literal!=='compound'&&p.key.includes(folded(r.resolved.name))))return r
  return note('name',a,targetScope(context,scene,a.target,[hint]),'rule',{name:rest.join(' ')},
    context.parts.filter(p=>p.key===folded(r.resolved.name)),'without the word for the nodes before the name')
}

function resolvedName(c,scene,a,context,isGroup=false){
  const hint=a.name??a.value
  if(!hint)return
  const scope=targetScope(context,scene,a.target,[hint])
  const all=context.completeReading?requestScope(context.completeReading).parts:context.parts
  const taken=new Set(scene.objects.map(o=>folded(o.label)))
  const accept=(span,reason)=>{
    const name=words(span),key=folded(name)
    // A piece of a name that is already on the drawing: report that name, never a node called by the piece.
    if(taken.has(key)&&a.target)return
    const used=occurrences(scope.parts,name)[0]??[]
    return note('name',a,scope,key===folded(hint)?'both':'rule',{name:key===folded(hint)?hint:name},used,reason)
  }
  const near=(p,q)=>q&&p.sentence===q.sentence&&!q.boundary&&!p.literal&&!q.literal
  // Inside a sentence: after a word or a comma of the same sentence, not at a cut and not after another sign.
  const inside=p=>(q=>!!q&&q.sentence===p.sentence&&!p.boundary&&(!q.symbol||q.key===','))(all[p.index-1])
  const literal=all.some(p=>p.literal&&p.literal!=='compound'&&(' '+p.key+' ').includes(' '+folded(hint)+' '))
  const spans=literal?[]:occurrences(all,hint)
  // A piece extracted from a multi-word quoted label (e.g. "Alien" from "Alien Race") must not create a second node
  // once that quoted label is already on the drawing or consumed, when no standalone unquoted occurrence exists.
  if(!a.target&&literal&&!occurrences(all.filter(p=>!p.literal||p.literal==='compound'),hint).length){
    const containing=all.filter(p=>p.literal&&p.literal!=='compound'&&(' '+p.key+' ').includes(' '+folded(hint)+' '))
    if(containing.length&&containing.every(p=>scope.used.has(p.index)||taken.has(folded(p.value)))){
      throw Object.assign(Error('“'+containing[0].value+'” is already on the drawing.'),
        {resolution:{...note('name',a,scope,'refuse',undefined,containing,'part of a quoted label already drawn'),overrode:false}})
    }
  }
  // A new node needs a name. Words that the sentence uses for something else are none: a lower-case verb with its
  // subject or a small word of the grammar ("supplies", "there"), and the plural of what the drawing itself calls a node, a colour,
  // a shape or a size ("boxes", "diamonds"). The call is refused with a statement and the rest of the request
  // goes on. A word in quotes, a capitalised word inside a sentence and a word that follows "called" are always
  // names, and so is the singular, as in "add a rectangle".
  // The same holds for the new name of a rename, and there a word for a change of size is none either:
  // "turn Exit into the next smaller size" asks for a size, not for a name.
  if(a.name!==undefined&&spans.length){
    const kinds=p=>kindPlural(c,p.key)
    const small=p=>outer.has(p.key)||book.negative.includes(p.key)||kinds(p)||
      !!a.target&&(Object.hasOwn(book.steps,p.key)||book.measure.includes(p.key))
    // The reader takes a lower-case name in a list for an imperative verb: "cart, then checkout". A verb with a
    // subject, an auxiliary, or a complement it governs is a real clause verb: "We hired", "is delivered", "amd Alien Race".
    const stated=p=>p.chunk.under.some(c=>c.role==='subject'||c.kind==='auxiliary'||(c.role==='complement'&&c!==p.chunk))
    // The discourse role is left out: the reader gives it to a word it cannot place, a name at a line end too.
    const grammar=p=>['auxiliary','marker','conjunction'].includes(p.kind)||p.kind==='verb'&&stated(p)
    const none=p=>!p.literal&&(p.value===p.key?grammar(p)||small(p):!inside(p)&&small(p))
    const called=span=>book.nameOpen.includes(all[span[0].index-1]?.key)
    // Single lowercase letter "a" in a list of labels ("Put boxes a b c", "Add nodes a, b, c", "Put boxes b, c, a")
    // is a literal label rather than an indefinite article.
    const letterList=span=>{
      if(span.length!==1||span[0].key!=='a'||span[0].literal)return false
      const idx=span[0].index,sent=span[0].sentence
      let prevIdx=idx-1
      const directPrev=all[prevIdx]?.symbol?all[prevIdx-1]:all[prevIdx]
      const pluralHead=directPrev&&directPrev.sentence===sent&&!directPrev.literal&&kindPlural(c,directPrev.key)
      while(all[prevIdx]&&all[prevIdx].sentence===sent&&(all[prevIdx].symbol&&all[prevIdx].key===','||all[prevIdx].key==='and'||all[prevIdx].key==='or'))prevIdx--
      const prevLetter=all[prevIdx]&&all[prevIdx].sentence===sent&&isLetter(all[prevIdx])&&all[prevIdx].key!=='a'&&all[prevIdx].key!=='i'
      let nextIdx=idx+1
      while(all[nextIdx]&&all[nextIdx].sentence===sent&&(all[nextIdx].symbol&&all[nextIdx].key===','||all[nextIdx].key==='and'||all[nextIdx].key==='or'))nextIdx++
      const next=all[nextIdx]
      const nextLetter=next&&next.sentence===sent&&isLetter(next)&&next.key!=='a'&&next.key!=='i'
      return !!(nextLetter||prevLetter||(pluralHead&&(!next||next.sentence!==sent||next.symbol&&next.key===',')))
    }
    // In a rename the new name may follow the label and a form of "to be": "Soldering iron is now cementing".
    // There the role the reader gives the word says nothing; a word of the editor or of the grammar is still none.
    const be=span=>(q=>!!a.target&&!!q&&book.nameBoundary.includes(q.key)&&(q.kind==='verb'||q.kind==='auxiliary'))(
      all[span[0].index-(all[span[0].index-1]?.kind==='modifier'?2:1)])
    const unnamed=span=>!called(span)&&!letterList(span)&&(be(span)?span.every(p=>!p.literal&&p.value===p.key&&small(p)):span.every(none))
    if(spans.every(unnamed))
      throw Object.assign(Error('“'+hint+'” is not written as a name, so '+(a.target?'nothing was renamed.':'no node was added for it.')),
        {resolution:{...note('name',a,scope,'refuse',undefined,spans[0],'no word of the hint is written as a name'),overrode:false}})
  }
  // The policy is offered every piece of the message, "Flight Kitchen" beside "title Flight Kitchen" and "Kitchen".
  // Where it chose several words it chose where the name begins and ends. Only what the writing shows is corrected:
  // an article or another small word before a capital, "namely Salt Bridge", and a number or a capitalised word that
  // the reading holds in the same nominal, "Lead Wall" of "Lead Wall 44". One word may be a piece of any name, "Run"
  // of "the Ski Run". What is written on an arrow is no name.
  // Counted on 26 December: among calls known to be right, the rows of round seventeen, the wider rule changed 220
  // names, "on failure" to "failure", "cabin crew" to "title cabin crew".
  const chosen=spans.length>0&&folded(hint).includes(' '),edge0=scene.objects.find(o=>o.id===a.target)?.kind==='edge'
  const kept=()=>note('name',a,scope,'hint',{name:hint},spans[0],'the words that the policy chose')
  if(spans.length&&edge0)return kept()
  const starts=p=>!all[p.index-1]||p.sentence!==all[p.index-1].sentence||p.boundary
  if(chosen){
    const said=spans[0]
    let from=0
    const verbLead=p=>starts(p)&&p.kind==='verb'&&!p.literal&&(p.chunk.form==='imperative'||!p.chunk.form&&!p.chunk.under.some(u=>u.role==='subject'))
    while(from<said.length-1&&!said[from].literal&&(
      said[from].value===said[from].key&&(book.determiner.includes(said[from].key)||outer.has(said[from].key)&&title(said[from+1]))||
      starts(said[from])&&(discourseLead(said[from])||verbLead(said[from]))&&title(said[from+1])))from++
    if(from)return accept(said.slice(from),'without the small word before the name')
  }
  if(spans.length>1&&!chosen){
    // Grow while at least two mentions, and most of them, agree on the neighbouring word.
    let group=spans.map(s=>[s[0].index,s.at(-1).index]),grown=false
    for(let again=true;again;){
      again=false
      for(const side of [-1,1]){
        const votes=new Map()
        for(const [i,j] of group){
          const p=side<0?all[i-1]:all[j+1]
          if(!p||!(side<0?near(p,all[i]):near(all[j],p))||!edge(p))continue
          votes.set(p.key,(votes.get(p.key)??0)+1)
        }
        const [word,count]=[...votes].sort((x,y)=>y[1]-x[1])[0]??[]
        if(count>1&&count*2>group.length){
          group=group.filter(([i,j])=>(side<0?all[i-1]:all[j+1])?.key===word&&(side<0?near(all[i-1],all[i]):near(all[j],all[j+1])))
            .map(([i,j])=>side<0?[i-1,j]:[i,j+1])
          again=grown=true
        }
      }
    }
    if(grown){
      const [i,j]=group[0],r=accept(all.slice(i,j+1),'same words at every mention')
      if(r)return r
    }
    // When two capitalized multi-word names share a tail/head word (e.g. "Small Island" and "Great Island"),
    // majority voting across all 4 mentions leaves grown === false. Keep the full capitalized multi-word nominal
    // of the first unconsumed mention when that full capitalized span repeats in the message.
    const isAllDigits=v=>{
      const s=String(v??'')
      if(!s.length)return false
      for(let k=0;k<s.length;k++){const ch=s.charCodeAt(k);if(ch<48||ch>57)return false}
      return true
    }
    const joinedCap=(p,q)=>near(p,q)&&p.kind==='nominal'&&p.chunk===q.chunk
    const followsCap=(p,q)=>!(title(p)&&!title(q))&&!isAllDigits(p.value)
    const labelsCap=objectMentions(all,scene).map(m=>new Set(m.span.map(p=>p.index)))
    const scopeIdxs=new Set(scope.parts.map(p=>p.index))
    const orderedSpans=[
      ...spans.filter(s=>s.some(p=>scopeIdxs.has(p.index))&&!s.every(p=>scope.used.has(p.index))),
      ...spans.filter(s=>!s.every(p=>scope.used.has(p.index))),
      ...spans
    ]
    for(const cand of orderedSpans){
      let [ci,cj]=[cand[0].index,cand.at(-1).index]
      const [ca0,cb0]=[ci,cj]
      if(!edge(all[ci])||!edge(all[cj]))continue
      const otherCap=k=>labelsCap.some(l=>l.has(k)&&![...l].some(x=>x>=ca0&&x<=cb0))
      while(ci&&joinedCap(all[ci-1],all[ci])&&edge(all[ci-1])&&title(all[ci-1])&&!otherCap(ci-1))ci--
      while(all[cj+1]&&joinedCap(all[cj],all[cj+1])&&edge(all[cj+1])&&title(all[cj+1])&&followsCap(all[cj],all[cj+1])&&!otherCap(cj+1))cj++
      if((ci!==ca0||cj!==cb0)&&cj-ci<5){
        const fullWords=words(all.slice(ci,cj+1))
        if(!a.target&&taken.has(folded(fullWords)))continue
        if(occurrences(all,fullWords).length>1){
          const r=accept(all.slice(ci,cj+1),'same words at every mention')
          if(r)return r
        }
      }
    }
    const [i,j]=group[0],r=accept(all.slice(i,j+1),'whole name at every mention')
    if(r)return r
  }
  if(spans.length){
    // What the drawing itself can say about a node, such as its kind, colour or shape, is not its name.
    const generic=p=>(p.value===p.key||starts(p))&&(book.nodeWord.includes(p.key)||
      Object.hasOwn(c.ink,p.key)||Object.hasOwn(c.book.shape,p.key)||Object.hasOwn(c.book.scale,p.key))
    let [i,j]=[spans[0][0].index,spans[0].at(-1).index]
    const [a0,b0]=[i,j]
    // The rest of the one nominal that the syntax reader gave this word.
    const joined=(p,q)=>near(p,q)&&p.kind==='nominal'&&p.chunk===q.chunk
    // Only a word that the writing shows to be a part of a name is added. In lower case nothing but the nominal of
    // the reader says where a name ends, and "motor channels into spin test" is one nominal there up to "channels".
    // A name keeps its style: no lower-case word after a capitalised one, nothing after its number.
    const follows=(p,q)=>!(title(p)&&!title(q))&&!/^\d+$/.test(p.value)
    // A nominal that runs into the label of another node of the drawing holds more than this name, as in
    // "call White Shell Rain Rail", where the reader gives one nominal to the old label and the new name.
    // On that side the nominal says nothing about where the name ends.
    const labels=objectMentions(all,scene).map(m=>new Set(m.span.map(p=>p.index)))
    if(edge(all[i])&&edge(all[j])){
      const [a,b]=[i,j]
      const other=k=>labels.some(l=>l.has(k)&&![...l].some(x=>x>=a&&x<=b))
      while(i&&joined(all[i-1],all[i])&&edge(all[i-1])&&title(all[i-1])&&!(chosen&&starts(all[i-1]))&&!generic(all[i-1])){
        if(other(i-1)){i=a;break}
        i--
      }
      // For a group heading introduced by a name noun ("Under the heading thickness sensor"), include the full
      // lower-case nominal modifier span after that heading/title/label/name word.
      if(isGroup&&i===a0){
        const groupLead=new Set([...book.nameNoun,'heading','group'])
        const start=i
        let k=i
        while(k&&joined(all[k-1],all[k])&&!other(k-1)&&!generic(all[k-1])&&!groupLead.has(all[k-1].key)&&!book.determiner.includes(all[k-1].key)&&edge(all[k-1]))k--
        if(k<start&&k>0&&joined(all[k-1],all[k])&&groupLead.has(all[k-1].key))i=k
      }
      while(all[j+1]&&joined(all[j],all[j+1])&&edge(all[j+1])&&title(all[j+1])&&follows(all[j],all[j+1])&&!generic(all[j+1])){
        if(other(j+1)){j=b;break}
        j++
      }
    }
    if((i!==a0||j!==b0)&&j-i<5){
      const r=accept(all.slice(i,j+1),'the whole nominal')
      if(r)return r
    }
  }
  const r=completeLabel(c,scene,a,context)
  // A name that the reading holds in one nominal was offered whole, and the policy chose less of it. "Tenor sax 35"
  // read as "Tenor" and "sax 35" was not: there was nothing to point at but the piece, so the rule completes it.
  if(chosen){
    const span=r?.decision==='rule'?occurrences(all,r.resolved.name)[0]:undefined
    if(!span||span.length<=spans[0].length||span.slice(1).every((q,k)=>q.kind==='nominal'&&q.chunk===span[k].chunk))return kept()
  }
  if(r?.decision!=='rule'||!spans.length)return r
  // The earlier rule may not put back a word that cannot begin or end a name.
  const old=new Set(folded(hint).split(' ')),added=folded(r.resolved.name).split(' ').filter(w=>!old.has(w))
  const ends=[folded(r.resolved.name).split(' ')[0],folded(r.resolved.name).split(' ').at(-1)]
  return ends.some(w=>added.includes(w)&&(outer.has(w)||book.nodeWord.includes(w)))?
    note('name',a,scope,'hint',{name:hint},[],'the added word is not part of a name','weak'):r
}
