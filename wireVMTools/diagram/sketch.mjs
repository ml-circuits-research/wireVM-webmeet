// What a message tells about one subject, read from the clauses of the reading alone: the subject and the things
// its clauses relate it to, each verb a relation. Owner, 24 December: the page draws what it understands of a
// story, with relations. The policy selects the tool and the subject; this file reads the clauses of that subject.
// Its word lists are in the book and hold words of grammar only: pronouns, determiners, forms of "be",
// subordinators. No noun, no adjective, no name.
import book from './parameters/book.mjs'

const fold=s=>String(s??'').trim().normalize('NFKC').toLowerCase()
const has=(list,word)=>list.includes(fold(word))
const slots=(w,key)=>w.slots.filter(([k])=>k===key).map(([,,v])=>v)

// sentences: the reading of the message, a list of wires for each sentence. value: the subject the policy
// pointed at, as it stands in the message: "I", "my son", "son", "Ines".
// Returns named, the name the speaker gave for himself, and relations {from,to,label}. An end is
// {speaker:true}, {back:true} for "he", "she", "it", "they", or {label}.
export function told(sentences,value){
  const wanted=fold(value),relations=[]
  let named,subjects=0
  for(const rows of sentences){
    const wires=new Map(rows.map(w=>[w.id,w]))
    const phrase=w=>[...slots(w,'dependent'),...slots(w,'head')].join(' ')
    // The name of a node: the words of the nominal without its determiners. Where the nominal ends in a name,
    // "my neighbour Ines", "her daughter Mila", the node is the name with the capitalised words before it,
    // "Ines", "Old Pell": the same person is then one node however she is introduced.
    const label=w=>{
      const words=[...slots(w,'dependent').filter(v=>!has(book.determiner,v)),...slots(w,'head')]
      const capital=v=>/^\p{Lu}/u.test(v)
      let from=0
      if(words.length>1&&capital(words.at(-1))){
        from=words.length-1
        while(from>0&&capital(words[from-1]))from--
      }
      const name=words.slice(from).join(' ')
      return name.charAt(0).toUpperCase()+name.slice(1)
    }
    const nominals=id=>{
      const w=wires.get(id)
      if(w?.type==='syntax.coordination')return slots(w,'conjunct').flatMap(nominals)
      return w?.type==='syntax.nominal'?[w]:[]
    }
    // acted: the nominal is what the subject acts on. "He" as a subject is the one told about before; "it" or
    // "them" as the thing acted on could be anything said before, so it gives no node.
    function end(w,acted){
      const head=slots(w,'head').join(' ')
      if(has(book.firstPerson,head))return {speaker:true}
      if(has(book.thirdPerson,head))return acted?undefined:{back:true}
      if(!head||has(book.emptyHead,head)||/^\p{N}/u.test(head))return
      return {label:label(w)}
    }
    const ends=id=>nominals(id).map(w=>end(w,true)).filter(Boolean)
    // "I" and "we" are the same speaker: a sketch of either reads every clause the speaker tells of himself.
    // The policy may point at the whole nominal, at its head, or at its last words: "my neighbour Ines",
    // "Ines", "neighbour Ines".
    const matches=w=>{
      if(has(book.firstPerson,wanted))return has(book.firstPerson,slots(w,'head').join(' '))
      const words=fold(phrase(w)).split(' ')
      return fold(label(w))===wanted||words.some((_,i)=>words.slice(i).join(' ')===wanted)
    }
    const same=(a,b)=>a.speaker&&b.speaker||a.back&&b.back||a.label&&fold(a.label)===fold(b.label)
    const relate=(from,to,verb)=>{
      for(const a of from)for(const b of to)if(!same(a,b)&&!relations.some(r=>same(r.from,a)&&same(r.to,b)&&r.label===verb))
        relations.push({from:a,to:b,label:verb})
    }
    const links=rows.filter(w=>w.type==='syntax.relation')
    for(const clause of rows){
      if(clause.type!=='syntax.clause'||!['declarative','nonfinite'].includes(slots(clause,'form')[0])||slots(clause,'negation').length)continue
      const about=slots(clause,'subject').flatMap(nominals)
      if(!about.some(matches))continue
      subjects++
      const from=about.filter(matches).map(w=>end(w)).filter(Boolean)
      if(!from.length)continue
      const verb=slots(clause,'verb').join(' ')
      if(has(book.copula,verb)){
        // "I'm Sam": the name of the speaker. "Sam is Leo's dad": Sam, dad, Leo.
        for(const part of slots(clause,'complement').flatMap(nominals)){
          const owners=links.filter(r=>slots(r,'from')[0]===part.id&&has(book.possessive,slots(r,'marker')[0])).flatMap(r=>ends(slots(r,'to')[0]))
          const head=slots(part,'head').join(' ')
          if(owners.length)relate(from,owners,fold(head))
          else if(from[0].speaker&&!named&&/^\p{Lu}/u.test(head)&&!slots(part,'dependent').length&&!has(book.emptyHead,head))named=head
        }
        continue
      }
      const said=fold(verb)
      for(const id of slots(clause,'complement'))relate(from,ends(id),said)
      for(const r of links)if(slots(r,'from')[0]===clause.id){
        const to=wires.get(slots(r,'to')[0]),marker=slots(r,'marker').join(' ')
        // "saw my son waiting": the one who waits. A clause joined by "while" or "because" tells its own.
        if(to?.type==='syntax.clause'){if(!marker)relate(from,slots(to,'subject').flatMap(ends),said)}
        // A phrase put before the subject sets the scene, when or where: "In August a seal found the ropes".
        else if(marker&&!has(book.subordinator,marker)&&!has(book.possessive,marker)&&!about.some(w=>rows.indexOf(r)<rows.indexOf(w)))
          relate(from,ends(to?.id),said+' '+fold(marker))
      }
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
