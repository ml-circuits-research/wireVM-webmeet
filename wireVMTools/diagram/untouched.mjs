// A node of the drawing that a message names and that nothing in the message acted on. The reply then says so:
// a visitor who asks for two things and gets one is told which one was left.
// Read from the message, the drawing before and after, and the calls. No list of words.
//   Named: the whole label stands in the message, outside the longer label of another node.
//   Acted on: the node or one of its arrows differs after the message, or a call other than a lookup has the node
//   as an argument, done or refused; the reply of that call speaks for itself.
//   A landmark does not count: the label stands inside what a lookup searched for, "the star above Parser".
//   Talk does not count. The node counts where it is an argument of an order or of a question, or stands in a
//   sentence without a clause that holds more than labels, such as a typed note "Cache: red". It does not count
//   in a statement ("Parser is the oldest part"), beside the clauses of its sentence without being an argument of
//   one ("Tap Water and Filtered Water: get rid of Filtered Water"), or as a sentence of its own ("Dashboard.").
import {requestScope,objectMentions,occurrences} from './parameters/scope.mjs'

const lookups=new Set(['tool.draw-find','tool.draw-inspect','tool.draw-count','tool.draw-list'])

// receipts: what the tools reported of each call; a lookup reports the words it searched for.
export function untouchedNodes(before,after,calls,reading,receipts=[]){
  const nodes=before.objects.filter(o=>o.kind==='node')
  if(!nodes.length)return []
  const parts=requestScope(reading).parts
  const mentions=objectMentions(parts,before)
  if(!mentions.length)return []
  const acted=new Set(),ids=new Set(nodes.map(o=>o.id))
  // What differs on the drawing: the node itself, or an arrow that starts or ends at it.
  const now=new Map(after.objects.map(o=>[o.id,o]))
  for(const o of nodes){
    const n=now.get(o.id)
    if(!n||['label','colour','shape','size','width','height'].some(k=>n[k]!==o[k]))acted.add(o.id)
  }
  const edges=scene=>new Map(scene.objects.filter(o=>o.kind==='edge').map(e=>[e.start+'>'+e.end,e]))
  const was=edges(before),is=edges(after)
  for(const [key,e] of [...was,...is])if(was.has(key)!==is.has(key)){acted.add(e.start);acted.add(e.end)}
  // What a call other than a lookup took as an argument.
  for(const call of calls)if(!lookups.has(call.type))for(const value of Object.values(call.args??{}))if(ids.has(value))acted.add(value)
  // The words that the lookups of the message searched for, where they are longer than a label inside them.
  const landmark=new Set(),queries=receipts.filter(r=>r.resolution?.rule==='lookup')
    .flatMap(r=>[r.resolution.hint?.query,r.resolution.resolved?.query]).filter(Boolean).map(String)
  for(const query of queries)for(const span of occurrences(parts,query))for(const p of span)landmark.add(p)
  // The clauses of each sentence and the wires each one reaches through its arguments.
  const asked=span=>{
    const rows=reading[span[0].sentence]??[],byId=new Map(rows.map(w=>[w.id,w]))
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
      if(!span.some(p=>p.wires.some(id=>seen.has(id))))continue
      const form=clause.slots.find(([k])=>k==='form')?.[2]
      if(form!=='declarative')return true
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
