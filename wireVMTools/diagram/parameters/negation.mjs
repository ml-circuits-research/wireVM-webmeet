// What a message puts out of reach, read from its clauses alone. Review of 24 December, 21:08: of 72 hidden
// messages with a negation the change that the message rules out was made in 15, and in 8 a node the message
// protects was deleted ("Do not remove Parser." deleted Parser).
// The policy selects the tool and the node. Before the node is changed the tool looks whether the message puts
// that node under a negation, and then leaves it and says why. A node is out of reach when it is
//   negated   what a negated clause acts on: "Do not remove Parser", "Delete Cache but not Parser",
//             "Make Parser red, not Cache";
//   excepted  the far end of a relation of exception, or what stands after "instead of": "all nodes except
//             Parser", "everything apart from Cache and Queue", "Remove Cache instead of Parser";
//   kept      what a verb of leaving acts on: "Leave Parser as it is", "Keep Cache".
// The lists are words of grammar in the book: markers of exception, "instead of", verbs of leaving, verbs of
// wanting. No word of drawing: which change is meant is not asked. A node that the message also names outside the
// negation is in reach again: "Do not remove Parser. Make Parser red." A new name is never refused for it: in
// talk about names the negated thing is the wrong name, "the name should be pot bunker, not practice green".
// Each exception here was read from taught rows that the first form of the rule refused: 54 of 19,400.
import book from './book.mjs'
import {objectMentions,occurrences} from './scope.mjs'

const fold=s=>String(s??'').trim().normalize('NFKC').toLowerCase()
const slots=(w,key)=>w.slots.filter(([k])=>k===key).map(([,,v])=>v)

// The nominals out of reach in each sentence: wire id -> the way it is put out of reach.
function reach(rows){
  const wires=new Map(rows.map(w=>[w.id,w])),out=new Map()
  const nominals=id=>{
    const w=wires.get(id)
    if(w?.type==='syntax.coordination'&&!book.insteadWord.includes(fold(slots(w,'conjunction').join(' '))))return slots(w,'conjunct').flatMap(nominals)
    return w?.type==='syntax.nominal'?[w.id]:[]
  }
  // A nominal that holds an arrow sign is a typed drawing, "Requests <- Staff Rota <- Absences", and nothing in
  // it is left alone.
  const typed=id=>wires.get(id).slots.some(([k,t,v])=>t==='str'&&String(v).split(' ').some(part=>Object.hasOwn(book.arrowSymbol,part)))
  const put=(ids,how)=>{for(const id of ids)if(!out.has(id)&&!typed(id))out.set(id,how)}
  const subjects=new Set(rows.filter(w=>w.type==='syntax.clause').flatMap(w=>slots(w,'subject')))
  for(const w of rows){
    if(w.type==='syntax.clause'){
      const verb=fold(slots(w,'verb').join(' '))
      if(slots(w,'negation').length){
        // With a verb of action, "do not remove Parser". Not with a verb of wanting or a form of "be": "I do not
        // need Porters" asks for Porters to go, and "it's not root chips" says a name is wrong.
        if(verb){if(!book.wantVerb.includes(verb)&&!book.copula.includes(verb))put(slots(w,'complement').flatMap(nominals),'negated')}
        // As a fragment that leans on a clause before it, "but not Parser", "not Cache". "Why not, Cache too"
        // leans on nothing.
        else if(slots(w,'ellipsis').length)put(slots(w,'complement').flatMap(nominals),'excepted')
      // An order to leave a thing alone: "Leave Parser as it is", "Keep Cache". "Keep Cache tiny" asks for a
      // change, and "that leaves Cache without a purpose" is no order.
      }else if(book.leaveWord.includes(verb)&&slots(w,'form')[0]==='imperative'&&!slots(w,'modifier').length)
        put(slots(w,'complement').flatMap(nominals),'kept')
    }else if(w.type==='syntax.relation'){
      const marker=fold(slots(w,'marker').join(' ')),from=wires.get(slots(w,'from')[0])
      // "other than": the reading gives "than" with "other" as a modifier of the clause.
      const other=marker==='than'&&from?.type==='syntax.clause'&&slots(from,'modifier').some(m=>fold(m)==='other')
      // "We're finished, except that Hill Barn should be a document": what follows is a clause of its own, and
      // its subject is not left out of anything. The reading may give "that Hill Barn" as one nominal.
      if(book.exceptWord.includes(marker)||book.insteadWord.includes(marker)||other||slots(w,'negation').length)
        put(nominals(slots(w,'to')[0]).filter(id=>!subjects.has(id)&&fold(slots(wires.get(id),'dependent')[0])!=='that'),'excepted')
    }else if(w.type==='syntax.coordination'&&book.insteadWord.includes(fold(slots(w,'conjunction').join(' ')))){
      // "Remove Cache instead of Parser": the second is the one left alone.
      put(slots(w,'conjunct').slice(1).flatMap(nominals),'excepted')
    }
  }
  // A name of several words may be read as a nominal with others hanging from it by a relation without a
  // marker: "Silo 3 92", "Grain Cart 88". They share its fate.
  for(let grown=true;grown;){
    grown=false
    for(const w of rows)if(w.type==='syntax.relation'&&!slots(w,'marker').length&&!slots(w,'negation').length){
      const from=slots(w,'from')[0],to=slots(w,'to')[0]
      // Only a number hangs so from a name: "Requests <- Staff Rota" is two names and an arrow sign.
      if(out.has(from)&&wires.get(to)?.type==='syntax.nominal'&&!out.has(to)&&/^\p{N}/u.test(slots(wires.get(to),'head').join(''))){out.set(to,out.get(from));grown=true}
    }
  }
  return out
}

// The nodes of the drawing that the message puts out of reach: node id -> {how, span}. A node named again
// outside every negation is not among them.
export function outOfReach(context,scene){
  const result=new Map(),sentences=context.sentences??[]
  if(!sentences.length)return result
  const all=context.parts,barred=sentences.map(reach)
  const how=p=>p.wires.map(id=>barred[p.sentence]?.get(id)).find(Boolean)
  const free=new Set()
  for(const m of objectMentions(all,scene)){
    // Every word of the name stands in what is put out of reach: "Leave requests", a node, is not what "leave"
    // acts on.
    const ways=m.span.map(how),way=ways.every(Boolean)?ways[0]:undefined
    if(way&&!result.has(m.id))result.set(m.id,{how:way,span:m.span})
    if(!way)free.add(m.id)
  }
  for(const id of free)result.delete(id)
  return result
}
// "Don't delete Parser, rename it to Lexer": a clause without a negation that acts on a word pointing back. The
// negated verb then rules out its own action and no other; which action that is, is not asked: only a deletion
// stays refused.
export function pointsBack(context,back){
  return (context.sentences??[]).some(rows=>{
    const wires=new Map(rows.map(w=>[w.id,w]))
    return rows.some(w=>w.type==='syntax.clause'&&!slots(w,'negation').length&&slots(w,'verb').length&&
      slots(w,'complement').some(id=>wires.get(id)?.type==='syntax.nominal'&&back.includes(fold(slots(wires.get(id),'head').join(' ')))))
  })
}
// The same for a name that is not on the drawing yet: "Add Parser and Cache but not Queue".
export function nameOutOfReach(context,name){
  const sentences=context.sentences??[]
  if(!sentences.length)return
  const barred=sentences.map(reach),spans=occurrences(context.parts,name)
  const ways=spans.map(span=>{
    const each=span.map(p=>p.wires.map(id=>barred[p.sentence]?.get(id)).find(Boolean))
    return each.every(Boolean)?each[0]:undefined
  })
  return spans.length&&ways.every(Boolean)?{how:ways[0],span:spans[0]}:undefined
}
// The reply and the record of a refusal.
export function leftAlone(label,{how,span},hint){
  const said=how==='excepted'?'The message leaves “'+label+'” out, so I did not change it.':
    how==='kept'?'The message says to leave “'+label+'” as it is, so I did not change it.':
    'The message says not to do that to “'+label+'”, so I left it as it is.'
  return Object.assign(Error(said),{resolution:{rule:'negation',decision:'refuse',confidence:'strong',overrode:false,hint:{...hint},
    reason:'the message puts the node under a negation: '+how,segment:null,consumed:span.map(p=>p.index),used:span.map(p=>p.value),skipped:[]}})
}
