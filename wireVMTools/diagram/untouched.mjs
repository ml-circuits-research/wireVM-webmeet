// A node of the drawing that a message names and that nothing in the message acted on. The reply then says so:
// a visitor who asks for two things and gets one is told which one was left.
// Read from the message, the drawing before and after, and the calls. No list of words.
//   Named: the whole label stands in the message, outside the longer label of another node.
//   Acted on: the node or one of its arrows differs after the message, or a call other than a lookup has the node
//   as an argument, done or refused; the reply of that call speaks for itself.
//   A landmark does not count: the label stands inside what a lookup searched for, "the star above Parser".
//   Talk does not count. The node counts where it is an argument of an order, of a question put to the editor
//   ("Can you make Parser red?", "Can we get Cache in green?") or of a typed note ("Cache: red", "Cheese too."),
//   or stands in a sentence without a clause that holds more than labels. It does not count
//     in a statement ("Parser is the oldest part"), or in a clause without a finite verb that hangs on a statement
//     ("I keep forgetting to mention Parser to the team");
//     in a question about the drawing, whose subject is not a speaker ("Does Parser have any arrows?");
//     where its words are the clause's own and not an argument of it ("Parser, what a mess.");
//     beside the clauses of its sentence without being an argument of one ("Tap Water and Filtered Water: get
//     rid of Filtered Water"), or as a sentence of its own ("Dashboard.").
//   Review of 24 December, 12:20: 12 of 30 notes on the hidden sets stood after a remark or a question.
import book from './parameters/book.mjs'
import {requestScope,objectMentions,occurrences} from './parameters/scope.mjs'
import {outOfReach} from './parameters/negation.mjs'

const lookups=new Set(['tool.draw-find','tool.draw-inspect','tool.draw-count','tool.draw-list'])

// receipts: what the tools reported of each call; a lookup reports the words it searched for.
export function untouchedNodes(before,after,calls,reading,receipts=[]){
  const nodes=before.objects.filter(o=>o.kind==='node')
  if(!nodes.length)return []
  const scope=requestScope(reading),parts=scope.parts
  const mentions=objectMentions(parts,before)
  if(!mentions.length)return []
  const acted=new Set(),ids=new Set(nodes.map(o=>o.id))
  // A node that the message itself leaves out or forbids to touch was not forgotten: "Remove Cache instead of
  // Parser", "Don't touch Lexer". Nothing is said of it (review of 24 December, 21:08).
  for(const id of outOfReach(scope,before).keys())acted.add(id)
  // What differs on the drawing: the node itself, or an arrow that starts or ends at it.
  const now=new Map(after.objects.map(o=>[o.id,o]))
  for(const o of nodes){
    const n=now.get(o.id)
    if(!n||['label','colour','shape','size','width','height'].some(k=>n[k]!==o[k]))acted.add(o.id)
  }
  const edges=scene=>new Map(scene.objects.filter(o=>o.kind==='edge').map(e=>[e.start+'>'+e.end,e]))
  const was=edges(before),is=edges(after)
  for(const [key,e] of [...was,...is])if(was.has(key)!==is.has(key)){acted.add(e.start);acted.add(e.end)}
  // An arrow that stays and is changed, a label written on it, counts for both its ends too.
  const arrows=new Map(before.objects.filter(o=>o.kind==='edge').map(e=>[e.id,e]))
  for(const [id,e] of arrows){
    const n=now.get(id)
    if(n&&['label','colour','style','startcap','endcap','routing','start','end'].some(k=>n[k]!==e[k])){acted.add(e.start);acted.add(e.end)}
  }
  // What a call other than a lookup took as an argument.
  for(const call of calls)if(!lookups.has(call.type))for(const value of Object.values(call.args??{})){
    if(ids.has(value))acted.add(value)
    if(arrows.has(value)){acted.add(arrows.get(value).start);acted.add(arrows.get(value).end)}
  }
  // The words that the lookups of the message searched for, where they are longer than a label inside them.
  const landmark=new Set(),queries=receipts.filter(r=>r.resolution?.rule==='lookup')
    .flatMap(r=>[r.resolution.hint?.query,r.resolution.resolved?.query]).filter(Boolean).map(String)
  for(const query of queries)for(const span of occurrences(parts,query))for(const p of span)landmark.add(p)
  // The clauses of each sentence and the wires each one reaches through its arguments.
  const slot=(w,key)=>w?.slots.find(([k])=>k===key)?.[2]
  const asked=span=>{
    const rows=reading[span[0].sentence]??[],byId=new Map(rows.map(w=>[w.id,w]))
    // A clause without a finite verb says what the clause it hangs on says.
    const holder=clause=>{
      let at=clause
      for(const passed=new Set();slot(at,'form')==='nonfinite'&&!passed.has(at.id);){
        passed.add(at.id)
        const relation=rows.find(w=>w.type==='syntax.relation'&&w.slots.some(([k,kind,to])=>k==='to'&&kind==='ref'&&to===at.id))
        const from=byId.get(slot(relation,'from'))
        const up=from?.type==='syntax.clause'?from:
          rows.find(w=>w.type==='syntax.clause'&&w.id!==at.id&&w.slots.some(([,kind,to])=>kind==='ref'&&to===at.id))
        if(!up)break
        at=up
      }
      return at
    }
    let stated=false
    for(const clause of rows){
      if(clause.type!=='syntax.clause')continue
      const seen=new Set(),queue=[clause.id]
      while(queue.length){
        const w=byId.get(queue.pop())
        if(!w||seen.has(w.id))continue
        seen.add(w.id)
        for(const [,kind,to] of w.slots)if(kind==='ref'&&(byId.get(to)?.type!=='syntax.clause'))queue.push(to)
      }
      // A relation hangs on what it starts from: follow it from there to its end.
      for(let grown=true;grown;){
        grown=false
        for(const w of rows)if(w.type==='syntax.relation'&&!seen.has(w.id)&&w.slots.some(([k,kind,to])=>k==='from'&&kind==='ref'&&seen.has(to))){
          seen.add(w.id)
          for(const [,kind,to] of w.slots)if(kind==='ref')seen.add(to)
          grown=true
        }
      }
      // Reached as an argument: a word of the clause itself, its verb or an address before it, is no argument.
      if(!span.some(p=>p.wires.some(id=>id!==clause.id&&seen.has(id)))){
        if(span.some(p=>p.wires.includes(clause.id)))stated=true
        continue
      }
      const top=holder(clause),form=slot(top,'form')
      // A question is put to the editor when its subject is a speaker: "Can you ...", "Could we ...".
      const request=form==='interrogative'?book.speaker.includes(String(slot(byId.get(slot(top,'subject')),'head')??'').toLowerCase()):
        form!=='declarative'
      if(request)return true
      stated=true
    }
    if(stated||rows.some(w=>w.type==='syntax.clause'))return false
    // No clause in the sentence: a note, if it says more than the labels of the drawing.
    const named=new Set(mentions.flatMap(m=>m.span))
    return parts.some(p=>p.sentence===span[0].sentence&&!named.has(p)&&!p.symbol&&!p.types.includes('syntax.coordination'))
  }
  const left=new Map()
  for(const {id,span} of mentions){
    if(acted.has(id)||left.has(id))continue
    const node=nodes.find(o=>o.id===id)
    if(span.every(p=>landmark.has(p))&&queries.some(query=>query.split(' ').length>span.length))continue
    if(!asked(span))continue
    left.set(id,node)
  }
  return [...left.values()]
}
