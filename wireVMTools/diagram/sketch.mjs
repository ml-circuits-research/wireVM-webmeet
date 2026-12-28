// What a message tells about one subject, read from the clauses of the reading alone: the subject and the things
// its clauses relate it to, each verb a relation. Owner, 24 December: the page draws what it understands of a
// story, with relations. The policy selects the tool and the subject; this file reads the clauses of that subject.
// Its word lists are in the book and hold words of grammar only: pronouns, determiners, forms of "be",
// subordinators. No noun, no adjective, no name.
import book from './parameters/book.mjs'

const fold=s=>String(s??'').trim().normalize('NFKC').toLowerCase()
const has=(list,word)=>list.includes(fold(word))

// chunks: the groups of the message, a list for each sentence. value: the subject the policy
// pointed at, as it stands in the message: "I", "my son", "son", "Ines".
// Returns named, the name the speaker gave for himself, and relations {from,to,label}. An end is
// {speaker:true}, {back:true} for "he", "she", "it", "they", or {label}.
export function told(chunks,value){
  const wanted=fold(value),relations=[]
  let named,subjects=0
  const capital=v=>/^\p{Lu}/u.test(v)
  // The name of a node: the words of the nominal without its determiners. Where the nominal ends in a name,
  // "my neighbour Ines", "her daughter Mila", the node is the name with the capitalised words before it,
  // "Ines", "Old Pell": the same person is then one node however she is introduced.
  const label=value=>{
    const all=value.split(' '),words=all.filter((v,i)=>i===all.length-1||!has(book.determiner,v))
    let from=0
    if(words.length>1&&capital(words.at(-1))){
      from=words.length-1
      while(from>0&&capital(words[from-1]))from--
    }
    const name=words.slice(from).join(' ')
    return name.charAt(0).toUpperCase()+name.slice(1)
  }
  // "My helper Sam" may come as two nominals, the name right after the one it names and hanging from it with nothing
  // between them. The two are one person.
  const whole=g=>{
    const name=g.under.find(c=>c.kind==='nominal'&&!c.marker&&!c.negated&&c.role!=='complement'&&c.parts[0]===g.parts.at(-1)+1&&capital(c.value))
    return name?g.value+' '+name.value:g.value
  }
  const called=g=>label(whole(g))
  // The noun of a nominal: its last word, before a number, "Depot 6".
  const number=v=>/^\p{N}/u.test(v),headOf=g=>g.value.split(' ').findLast((v,i)=>!i||!number(v))
  // acted: the nominal is what the subject acts on. "He" as a subject is the one told about before; "it" or
  // "them" as the thing acted on could be anything said before, so it gives no node.
  function end(g,acted){
    const head=headOf(g)
    if(has(book.firstPerson,head))return {speaker:true}
    if(has(book.thirdPerson,head))return acted?undefined:{back:true}
    if(has(book.emptyHead,head)||number(head))return
    return {label:called(g)}
  }
  // "I" and "we" are the same speaker: a sketch of either reads every clause the speaker tells of himself.
  // The policy may point at the whole nominal, at its head, or at its last words: "my neighbour Ines",
  // "Ines", "neighbour Ines".
  // Pointed at as "her daughter Mila", she is also the "Mila" of the next sentence.
  const pointed=String(value??'').trim(),person=pointed.includes(' ')&&capital(pointed.split(' ').at(-1))?fold(label(pointed)):undefined
  const matches=g=>{
    if(has(book.firstPerson,wanted))return has(book.firstPerson,headOf(g))
    const words=fold(whole(g)).split(' '),name=fold(called(g))
    return name===wanted||name===person||g.key===wanted||words.some((_,i)=>words.slice(i).join(' ')===wanted)
  }
  const same=(a,b)=>a.speaker&&b.speaker||a.back&&b.back||a.label&&fold(a.label)===fold(b.label)
  const relate=(from,groups,verb)=>{
    for(const a of from)for(const b of groups.map(g=>end(g,true)).filter(Boolean))if(!same(a,b)&&!relations.some(r=>same(r.from,a)&&same(r.to,b)&&r.label===verb))
      relations.push({from:a,to:b,label:verb})
  }
  for(const groups of chunks)for(const clause of groups){
    if(clause.kind!=='verb'||!['declarative','nonfinite'].includes(clause.form)||clause.negated)continue
    const under=clause.under.filter(g=>!g.negated),argument=(c,role)=>c.under.filter(g=>g.kind==='nominal'&&g.role===role&&!g.negated)
    const about=argument(clause,'subject')
    if(!about.some(matches))continue
    subjects++
    const from=about.filter(matches).map(g=>end(g)).filter(Boolean)
    if(!from.length)continue
    const said=clause.key
    if(has(book.copula,said)){
      // "I'm Sam": the name of the speaker. "Sam is Leo's dad": Sam, dad, Leo.
      for(const part of argument(clause,'complement')){
        const owners=part.under.filter(g=>g.kind==='nominal'&&has(book.possessive,g.marker)),head=headOf(part)
        if(owners.length)relate(from,owners,fold(head))
        else if(from[0].speaker&&!named&&/^\p{Lu}/u.test(head)&&!part.value.includes(' ')&&!has(book.emptyHead,head))named=head
      }
      continue
    }
    relate(from,argument(clause,'complement'),said)
    for(const g of under)if(!g.role&&(g.kind==='verb'||g.kind==='nominal')){
      // "saw my son waiting": the one who waits. A clause joined by "while" or "because" tells its own.
      if(g.kind==='verb'){if(!g.marker)relate(from,argument(g,'subject'),said)}
      // A phrase put before the subject sets the scene, when or where: "In August a seal found the ropes".
      else if(g.marker&&!has(book.subordinator,g.marker)&&!has(book.possessive,g.marker)&&!about.some(a=>groups.indexOf(g)<groups.indexOf(a)))
        relate(from,[g],said+' '+fold(g.marker))
    }
  }
  return {named,relations,subjects}
}

// The layout that fits what is drawn: a hub when one node holds most of the arrows, a flow when the arrows run
// one way, a ring when they come back on themselves. first is the node to put first.
export function fitting(nodes,edges){
  if(nodes.length<3||!edges.length)return
  const degree=new Map(nodes.map(o=>[o.id,0]))
  for(const e of edges)for(const k of [e.start,e.end])degree.set(k,degree.get(k)+1)
  const [first,most]=[...degree].reduce((a,b)=>b[1]>a[1]?b:a)
  if(most>=3&&most*5>=edges.length*3)return {axis:'hub',first}
  // One way: no arrow leads back to a node that an earlier arrow left.
  const next=new Map(nodes.map(o=>[o.id,[]]))
  for(const e of edges)next.get(e.start).push(e.end)
  const state=new Map()
  const loops=k=>{
    if(state.get(k)===1)return true
    if(state.get(k)===2)return false
    state.set(k,1)
    const found=next.get(k).some(loops)
    state.set(k,2)
    return found
  }
  return {axis:nodes.some(o=>loops(o.id))?'ring':'flow'}
}
