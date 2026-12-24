// Complete or trim a name hint by the other mentions of the same name in the whole message.
// People repeat a node name when they connect it. A word that stands next to the hint every time belongs
// to the name; a word that is missing from the other mentions does not. Falls back to the single-mention rule.
import book from './book.mjs'
import {folded,note,targetScope,words,occurrences,requestScope,objectMentions} from './scope.mjs'
import {completeLabel} from './label.mjs'
import lookup from '../lookup-book.mjs'

const outer=new Set([...book.nameBoundary,...book.listJoin,...book.nameLead,...book.nameOrder])
const title=p=>/^[\p{Lu}\p{N}]/u.test(p.value)
const spoken=p=>p&&!p.symbol&&!p.roles.some(r=>['verb','auxiliary','marker','discourse','conjunction'].includes(r))
// Verbs of connection that the reader sometimes attaches to the name before them.
const linking=new Set([book.endDependency,book.endSubject,book.directSubject].flatMap(t=>Object.keys(t??{})))
const edge=p=>spoken(p)&&!outer.has(p.key)&&!(linking.has(p.key)&&p.value===p.key)

export function wholeName(c,scene,a,context){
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
  // A word that can stand at the edge of a name. A capitalised word inside a sentence is written as part of a name
  // even when it is a numeral or a small word: Guest Three, In Progress. "Now" after a full stop is not.
  // Inside a sentence: after a word or a comma of the same sentence, not at a cut and not after another sign.
  const inside=p=>(q=>!!q&&q.sentence===p.sentence&&!p.boundary&&(!q.symbol||q.key===','))(all[p.index-1])
  const proper=p=>p.value!==p.key&&p.value.length>1&&inside(p)
  const edgeOf=p=>edge(p)||spoken(p)&&proper(p)
  const literal=all.some(p=>p.literal&&p.literal!=='compound'&&(' '+p.key+' ').includes(' '+folded(hint)+' '))
  const spans=literal?[]:occurrences(all,hint)
  // A new node needs a name. Words that the sentence uses for something else are none: a lower-case verb with its
  // subject or a small word of the grammar ("supplies", "there"), and the plural of what the drawing itself calls a node, a colour,
  // a shape or a size ("boxes", "diamonds"). The call is refused with a statement and the rest of the request
  // goes on. A word in quotes, a capitalised word inside a sentence and a word that follows "called" are always
  // names, and so is the singular, as in "add a rectangle".
  if(!a.target&&a.name!==undefined&&spans.length){
    const kinds=p=>p.key.endsWith('s')&&(book.nodeWord.includes(p.key)||Object.hasOwn((c.lookupBook??lookup).kind,p.key)||
      (k=>Object.hasOwn(c.ink,k)||Object.hasOwn(c.book.shape,k)||Object.hasOwn(c.book.scale,k))(p.key.slice(0,-1)))
    const small=p=>outer.has(p.key)||book.negative.includes(p.key)||kinds(p)
    // The reader takes a lower-case name in a list for an imperative verb: "cart, then checkout". A verb with a
    // subject or an auxiliary is a real one: "We hired", "is delivered".
    const stated=p=>p.links.some(l=>l.role==='subject')||
      all.some(q=>q!==p&&q.roles.includes('auxiliary')&&q.wires.some(w=>p.wires.includes(w)))
    // The discourse role is left out: the reader gives it to a word it cannot place, a name at a line end too.
    const grammar=p=>p.roles.some(r=>r==='auxiliary'||r==='marker'||r==='conjunction')||
      p.roles.includes('verb')&&stated(p)
    const none=p=>!p.literal&&(p.value===p.key?grammar(p)||small(p):!inside(p)&&small(p))
    const called=span=>book.nameOpen.includes(all[span[0].index-1]?.key)
    if(spans.every(span=>span.every(none)&&!called(span)))
      throw Object.assign(Error('“'+hint+'” is not written as a name, so no node was added for it.'),
        {resolution:{...note('name',a,scope,'refuse',undefined,spans[0],'no word of the hint is written as a name'),overrode:false}})
  }
  if(spans.length>1){
    // Grow while at least two mentions, and most of them, agree on the neighbouring word.
    let group=spans.map(s=>[s[0].index,s.at(-1).index]),grown=false
    for(let again=true;again;){
      again=false
      for(const side of [-1,1]){
        const votes=new Map()
        for(const [i,j] of group){
          const p=side<0?all[i-1]:all[j+1]
          if(!p||!(side<0?near(p,all[i]):near(all[j],p))||!edgeOf(p))continue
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
    const [i,j]=group[0],r=accept(all.slice(i,j+1),grown?'same words at every mention':'whole name at every mention')
    if(r)return r
  }
  if(spans.length===1&&spans[0].length>1){
    // The hint as a whole is said once. Is it a repeated name with a stray word at one end?
    const s=spans[0],shorter=[]
    for(let i=0;i<s.length;i++)for(let j=s.length;j>i;j--){
      if(j-i===s.length||i&&j<s.length)continue
      const kept=s.slice(i,j),cut=[...s.slice(0,i),...s.slice(j)]
      if(occurrences(all,words(kept)).length>1&&cut.some(p=>!edgeOf(p)))shorter.push(kept)
    }
    shorter.sort((x,y)=>y.length-x.length)
    const r=shorter[0]&&accept(shorter[0],'the name said elsewhere, without the stray word')
    if(r)return r
  }
  if(spans.length){
    const first=p=>!all[p.index-1]||p.sentence!==all[p.index-1].sentence
    const starts=p=>!all[p.index-1]||p.sentence!==all[p.index-1].sentence||p.boundary
    // What the drawing itself can say about a node, such as its kind, colour or shape, is not its name.
    const generic=p=>(p.value===p.key||starts(p))&&(book.nodeWord.includes(p.key)||
      Object.hasOwn(c.ink,p.key)||Object.hasOwn(c.book.shape,p.key)||Object.hasOwn(c.book.scale,p.key))
    // Function words at either end are not part of a name, unless written as one inside the sentence.
    const stray=p=>!p.literal&&(p.value===p.key||starts(p))&&
      (outer.has(p.key)||book.nodeWord.includes(p.key)&&!all[p.index-1]?.symbol&&(p.value===p.key||first(p))||p.roles.some(r=>r==='marker'||r==='auxiliary'))
    let [i,j]=[spans[0][0].index,spans[0].at(-1).index]
    const [a0,b0]=[i,j]
    while(i<j&&stray(all[i]))i++
    while(i<j&&stray(all[j])&&book.nameBoundary.includes(all[j].key))j--
    // A hint can run on past its name, into what the sentence says about the node. Three ends are plain in the
    // reading. A lower-case word that the reader gives the verb role, or a verb of connection: "Cat points",
    // "Commit triggers Unit Tests".
    // The word for a node after a capitalised name: "a Production box". A single letter or figure that numbers
    // the next item of a list: "coil yard b) scale house".
    const plain=p=>!p.literal&&p.value===p.key
    // The reader sometimes takes a verb of connection for the head of the name before it: "Cat points to Mouse".
    // Such a verb says something of the node when the sentence goes on after it.
    const goesOn=p=>(q=>q&&q.sentence===p.sentence&&!q.symbol&&!book.listJoin.includes(q.key))(all[p.index+1])
    const verb=all.slice(i+1,j+1).find(p=>plain(p)&&(p.roles.includes('verb')||linking.has(p.key)&&goesOn(p)))
    if(verb)j=verb.index-1
    if(i<j&&plain(all[j])&&book.nodeNoun.includes(all[j].key)&&title(all[j-1]))j--
    if(i<j&&/^[\p{L}\p{N}]$/u.test(all[j].value)&&all[j+1]?.symbol&&all[j+1].key===')')j--
    const cut=i!==a0||j!==b0
    // Then the rest of the one nominal that the syntax reader gave these words.
    const joined=(p,q)=>near(p,q)&&p.wires.some((w,k)=>p.types[k]==='syntax.nominal'&&q.wires.includes(w))
    // A name keeps its style: no lower-case word after a capitalised one, nothing after its number.
    const follows=(p,q)=>!(title(p)&&!title(q))&&!/^\d+$/.test(p.value)
    // A nominal that runs into the label of another node of the drawing holds more than this name, as in
    // "call White Shell Rain Rail", where the reader gives one nominal to the old label and the new name.
    // On that side the nominal says nothing about where the name ends.
    const labels=objectMentions(all,scene).map(m=>new Set(m.span.map(p=>p.index)))
    if(edgeOf(all[i])&&edgeOf(all[j])){
      const [a,b]=[i,j]
      const other=k=>labels.some(l=>l.has(k)&&![...l].some(x=>x>=a&&x<=b))
      while(i&&joined(all[i-1],all[i])&&edgeOf(all[i-1])&&!generic(all[i-1])){
        if(other(i-1)){i=a;break}
        i--
      }
      while(all[j+1]&&joined(all[j],all[j+1])&&edgeOf(all[j+1])&&follows(all[j],all[j+1])&&!generic(all[j+1])&&
        (spans[0].length===1||/^\d+$/.test(all[j+1].value))){
        if(other(j+1)){j=b;break}
        j++
      }
    }
    if((cut||i!==a0||j!==b0)&&j-i<5){
      const r=accept(all.slice(i,j+1),cut?'without the words after the name':'the whole nominal')
      if(r)return r
    }
  }
  const r=completeLabel(c,scene,a,context)
  if(r?.decision!=='rule'||!spans.length)return r
  // The earlier rule may not put back a word that cannot begin or end a name.
  const old=new Set(folded(hint).split(' ')),added=folded(r.resolved.name).split(' ').filter(w=>!old.has(w))
  const ends=[folded(r.resolved.name).split(' ')[0],folded(r.resolved.name).split(' ').at(-1)]
  return ends.some(w=>added.includes(w)&&(outer.has(w)||book.nodeWord.includes(w)))?
    note('name',a,scope,'hint',{name:hint},[],'the added word is not part of a name','weak'):r
}
