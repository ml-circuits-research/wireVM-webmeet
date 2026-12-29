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
import {classesOf,looksPlural,numberOf} from '../../common/words/index.mjs'

export const countOf=key=>{
  const n=numberOf(key)
  return n&&['cardinal','numeral','group'].includes(n.kind)&&Number.isInteger(n.value)?n.value:Object.hasOwn(book.vagueCount,key)?book.vagueCount[key]:undefined
}
// "a couple of", "a bunch of", "a dozen of": the quantity is a noun of its own before the group.
const amount=p=>p&&!p.literal&&p.head&&countOf(p.key)!==undefined
export function quantityOf(c,context,hint){
  const line=context.parts.filter(p=>!p.symbol)
  const group=p=>line.filter(q=>q.chunk===p.chunk)
  // A word of grammar, of look, or one that sets no node apart.
  const says=p=>classesOf(p.key).length||book.anyNode.includes(p.key)||classify(c,{kind:'node'},p.key)
  for(const span of occurrences(line,hint)){
    let parts=group(span.at(-1)),before
    const at=line.indexOf(parts[0]),end=line.indexOf(parts.at(-1))
    if(amount(parts.at(-1))&&line[end+1]?.key==='of'&&line[end+2])[before,parts]=[parts,group(line[end+2])]
    else if(line[at-1]?.key==='of'&&amount(line[at-2]))before=group(line[at-2])
    const head=parts.at(-1),all=[...before??[],...parts]
    if(!head.head||all.some(p=>p.literal&&p.literal!=='compound')||span.some(p=>p.key!=='of'&&!all.includes(p)))continue
    // "Seven Circles", written so inside a sentence, is a name; "SEVEN CIRCLES PLEASE" is not.
    if(head.value!==head.key&&head.value!==head.value.toUpperCase()&&head.index)continue
    const node=book.nodeNoun.includes(head.key)||head.key==='ones',kind=node?undefined:classify(c,{kind:'node'},head.key)
    if(!node&&kind?.property!=='shape')continue
    const stated=all.filter(p=>p!==head&&countOf(p.key)!==undefined),several=head.key.endsWith('s')
    // "Sensor nodes, 4 of them": the number stands after the group and points back at it.
    if(!stated.length&&several){
      const after=line.filter((p,k)=>k>line.indexOf(head)&&p.sentence===head.sentence&&countOf(p.key)!==undefined&&
        line[k+1]?.key==='of'&&classesOf(line[k+2]?.key).some(x=>x==='pronoun'||x==='demonstrative'))
      if(after.length===1){stated.push(after[0]);all.push(after[0])}
    }
    // A shape alone, "add a circle", keeps the words that the visitor gave it; "add a node" has none to keep.
    if(!stated.length&&(several||!node))continue
    // "Draw a node \"me\"": a singular node noun followed by an explicitly quoted label in the same sentence is NOT an unnamed node ("L1").
    if(!stated.length&&node&&context.parts.slice(context.parts.indexOf(head)+1).some(q=>q.sentence===head.sentence&&q.literal&&q.literal!=='compound'))continue
    // What the nodes are stands right before the word for them. A word further off, "just 3 nodes", "maybe two red
    // boxes", "bright pink ones", says nothing of their names.
    const look=kind?{shape:kind.value}:{},own=[];let beside=true
    for(const p of parts.slice(0,-1).reverse()){
      const said=stated.includes(p)?undefined:classify(c,{kind:'node'},p.key)
      if(said)look[said.property]??=said.value
      if(stated.includes(p)||says(p))beside=false
      else if(beside)own.unshift(p.value)
    }
    // "Two boxes, both blue", "3 circles in red", "eight circles, tiny and teal": a look right after the group is theirs.
    // "And" may join two looks, not begin them, "3 circles and red squares"; one property told twice, "red and blue
    // ones", or another shape is not said of all of them.
    // The reading marks a full stop like a comma: "3 nodes. Arrow from Kiln", "3 nodes. Red for Kiln" say it of another.
    if(stated.length){
      const after={};let clear=true,apart=false
      for(const p of context.parts.slice(context.parts.indexOf(head)+1)){
        if(p.symbol&&p.key===',')continue
        const said=p.sentence!==head.sentence||p.literal||p.symbol?undefined:classify(c,{kind:'node'},p.key)
        apart||=!!p.boundary
        if(said){clear&&=!Object.hasOwn(after,said.property)&&!(said.property==='shape'&&(kind||!looksPlural(p.key)));after[said.property]=said.value}
        else if(p.sentence===head.sentence&&!p.literal&&!p.symbol&&(p.key==='in'||p.key==='both'||p.key==='they'||book.universal.includes(p.key)||book.copula.includes(p.key)||
          book.listJoin.includes(p.key)&&Object.keys(after).length))continue
        else{if(apart&&p.sentence===head.sentence&&(p.key==='one'||p.kind==='marker'))clear=false;break}
      }
      if(clear)for(const [property,value] of Object.entries(after))look[property]??=value
    }
    // "Color Sorter 63 node", "Wren Bay 29, two boxes": a word that the hint points at and that says nothing of the
    // group, before its number, belongs to a name. A word of degree there, "exactly 5 nodes", is no noun.
    if(stated.length&&span.some(p=>parts.includes(p)&&parts.indexOf(p)<parts.indexOf(stated[0])&&!says(p)))continue
    const count=stated.length?countOf(stated[0].key):1
    if(count===1&&own.length)continue
    return {count,look,stem:own.length?own.join(' ')+' ':book.seriesStem,head,parts:all}
  }
}
