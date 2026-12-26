// How many nodes, and of what kind, where a request names none: "7 new random nodes", "a few boxes", "3 red
// squares", "a couple of nodes", "another node".
//
// A word for a thing that the editor draws is no name. In the noun group that it heads, the number or the quantifier
// says how many; a colour, a shape or a size says how they look; a word of grammar, or one that sets no node apart
// ("new", "random", "empty"), says nothing more. Any other word is what the nodes are, and their names begin with it:
// "3 payment nodes" are payment 1, payment 2 and payment 3. Otherwise they are L and the next free numbers, and the
// visitor can rename them. The policy has chosen to add a node and points at the group or at a piece of it; the
// choice to add is its own. Owner, 26 December: "add 7 new random nodes" drew two nodes with these words as names.
import book from './book.mjs'
import {classify} from './property.mjs'
import {folded,occurrences} from './scope.mjs'
import {classesOf,numberOf} from '../../common/words/index.mjs'

export const countOf=key=>{
  const n=numberOf(key)
  return n&&['cardinal','numeral','group'].includes(n.kind)&&Number.isInteger(n.value)?n.value:Object.hasOwn(book.vagueCount,key)?book.vagueCount[key]:undefined
}
// "a couple of", "a bunch of", "a dozen of": the quantity is a noun of its own before the group.
const amount=p=>p&&!p.literal&&p.roles.includes('head')&&countOf(p.key)!==undefined
export function quantityOf(c,context,hint){
  const line=context.parts.filter(p=>!p.symbol)
  const group=p=>line.filter(q=>q.sentence===p.sentence&&q.wires[0]===p.wires[0])
  for(const span of occurrences(line,hint)){
    let parts=group(span.at(-1)),before
    const at=line.indexOf(parts[0]),end=line.indexOf(parts.at(-1))
    if(amount(parts.at(-1))&&line[end+1]?.key==='of'&&line[end+2])[before,parts]=[parts,group(line[end+2])]
    else if(line[at-1]?.key==='of'&&amount(line[at-2]))before=group(line[at-2])
    const head=parts.at(-1),all=[...before??[],...parts]
    if(!head.roles.includes('head')||all.some(p=>p.literal&&p.literal!=='compound')||span.some(p=>p.key!=='of'&&!all.includes(p)))continue
    // "Seven Circles", written so inside a sentence, is a name.
    if(head.value!==head.key&&head.index)continue
    const node=book.nodeNoun.includes(head.key)||head.key==='ones',kind=node?undefined:classify(c,{kind:'node'},head.key)
    if(!node&&kind?.property!=='shape')continue
    const stated=all.filter(p=>p!==head&&countOf(p.key)!==undefined),several=head.key.endsWith('s')
    // A shape alone, "add a circle", keeps the words that the visitor gave it; "add a node" has none to keep.
    if(!stated.length&&(several||!node))continue
    const look=kind?{shape:kind.value}:{},own=[]
    for(const p of parts)if(p!==head&&!stated.includes(p)){
      const said=classify(c,{kind:'node'},p.key)
      if(said)look[said.property]??=said.value
      else if(!classesOf(p.key).length&&!book.anyNode.includes(p.key))own.push(p.value)
    }
    const count=stated.length?countOf(stated[0].key):1
    if(count===1&&own.length)continue
    return {count,look,stem:own.length?own.join(' ')+' ':book.seriesStem,head,parts:all}
  }
}
