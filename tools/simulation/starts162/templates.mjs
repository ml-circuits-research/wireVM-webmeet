// templates.mjs ROWS.jsonl [ROWS.jsonl ...]
// A count, no model: how far the form of a request decides the calls it is taught, under three ways of putting
// placeholders. The form is the request with its placeholders in; the calls are the tools of the taught steps in
// order, with the property of a set. For each way: the number of different forms, and the share of rows whose
// calls are the most frequent calls of their form, which is the most any policy can reach from the form alone.
//   list    a word outside the list of structure words of version 2 is a placeholder (as today)
//   group   every word the reading puts only in nominals is a placeholder, one nominal one placeholder
//   name    as group, but the small words of the grammar and the words of the editor's own books stay visible
import {readFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {createReadStream} from 'node:fs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/index.mjs'
import book from '../../../wireVMTools/diagram/parameters/book.mjs'
import lookup from '../../../wireVMTools/diagram/lookup-book.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {execution} from '../execution.mjs'
const {runtime}=await openModel('wireVSS',{weights:false})
const host=runtime.host
const list=execution(2).words
// What the editor and the grammar already name: the books of the parameter rules, of the lookup and of the host.
const own=new Set([...book.nameBoundary,...book.listJoin,...book.nameOrder,...book.nodeWord,...book.negative,
  ...Object.keys(lookup.kind),...Object.keys(lookup.shape),...Object.keys(lookup.colour),...Object.keys(lookup.size??{}),
  ...Object.keys(host.ink),...Object.keys(host.book.shape),...Object.keys(host.book.scale)].flatMap(k=>k.split(' ')))
await runtime.lib.close()
const ways={
  list:(p)=>!list.has(p.key)&&!p.symbol,
  group:(p)=>p.types.every(t=>t==='syntax.nominal'),
  name:(p)=>p.types.every(t=>t==='syntax.nominal')&&!own.has(p.key)&&!own.has(p.key.replace(/s$/,''))
}
const forms=Object.fromEntries(Object.keys(ways).map(k=>[k,new Map()]))
let rows=0
const seen=new Set()
for(const file of process.argv.slice(2)){
  for await(const line of createInterface({input:createReadStream(file)})){
    const r=JSON.parse(line),key=r.parent??r.id
    if(seen.has(key)||!r.sourceOrder?.length)continue
    seen.add(key)
    let parts
    try{parts=requestScope(sentences(r.syntax,r.sourceOrder)).parts}catch{continue}
    rows++
    const calls=r.calls.map(c=>c.type.slice(5)+(c.args.property?':'+c.args.property:'')).join(' ')
    for(const [way,hidden] of Object.entries(ways)){
      // One placeholder for a run of hidden words; the same words again get the same number.
      const number=new Map(),out=[]
      let run=null
      for(const p of parts){
        if(!hidden(p)){run=null;out.push(p.key);continue}
        if(run&&way!=='list'&&!p.wires.some(w=>run.wires.includes(w))){run=null}
        if(!run){run={words:[],wires:p.wires};out.push(run)}
        run.words.push(p.key)
      }
      const form=out.map(x=>typeof x==='string'?x:'P'+(number.get(x.words.join(' '))??(number.set(x.words.join(' '),number.size+1),number.size))).join(' ')
      const m=forms[way]
      if(!m.has(form))m.set(form,new Map())
      m.get(form).set(calls,(m.get(form).get(calls)??0)+1)
    }
  }
}
console.log('rows',rows)
for(const [way,m] of Object.entries(forms)){
  let best=0,alone=0
  for(const c of m.values()){best+=Math.max(...c.values());if([...c.values()].reduce((a,b)=>a+b)===1)alone++}
  console.log(way.padEnd(6),'forms',String(m.size).padStart(6),'| forms met once',String(alone).padStart(6),'| rows whose calls are the usual calls of their form',(100*best/rows).toFixed(1)+'%','| among forms met more than once',(100*(best-alone)/(rows-alone)).toFixed(1)+'%')
}
