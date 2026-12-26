// Words that stand side by side, offered as one value beside those of the reading.
// The reading may divide a name of two words, "paint shed" with "paint" as a verb. The segments of the reading
// (source-segments.mjs, nominal spans) give most such names back; where they do not, the policy has nothing to point
// at that is the whole name. On the path of the page that is so in 20 of 261 development requests (25 December).
// The machine offers every run of two content words that no cut and no sign parts and that is no value yet. Which
// of them is a name is the policy's to choose. No word is named here: a word of grammar, by the word library, opens
// no run and stands inside none; a number or a capital letter by itself may close one ("Server Two", "Store A",
// "Tenor sax 35": it does not count among the two). A
// stretch between two signs that the reading keeps in one piece, "dialect atlas" in "Speakers ==> dialect atlas ==>
// phonetic notes", is offered whole, up to four words, small words among them.
// There it gives back 12 of 25 names for 0.9 values more on 24 a part. A first measure of the same evening said 103 of
// 111: it ran without the source order and the nominal spans that the page has, and was wrong.
import {classesOf,numberOf} from './words/index.mjs'

const word=/^[\p{L}\p{N}][\p{L}\p{N}'’&-]*$/u
const letter=/^\p{Lu}$/u
const joining=['marker','conjunction','auxiliary','negation']
export function adjacentValues(sentences,known,longest=2){
  const result=new Map(),fold=s=>s.toLowerCase(),seen=new Set([...known].map(fold))
  function offer(sentence,run){
    const text=run.map(p=>p.value).join(' ')
    if(seen.has(fold(text)))return
    seen.add(fold(text))
    result.set(text,new Set(run.flatMap(p=>p.wires).map(id=>'u'+sentence+'.'+id)))
  }
  for(const [sentence,rows] of sentences.entries()){
    // One entry a word. A piece of several words opens at a cut if the piece did; its words follow without one.
    // The words of a piece offered whole make no run of their own: whole is its number.
    const source=(rows.sourceOrder??[]).flatMap((p,n)=>{
      const words=String(p.value).split(/\s+/u).filter(Boolean)
      const whole=words.length>1&&words.length<=4&&!p.literal&&words.every(w=>word.test(w))
      const parts=words.map((value,k)=>({...p,value,boundary:k?false:p.boundary,whole:whole?n:undefined}))
      if(whole)offer(sentence,parts)
      return parts
    })
    // Joining words, "and", "from", stand in slots of their own in the reading: no list of them is kept here.
    const joins=new Set(rows.flatMap(w=>w.slots.filter(([key])=>joining.includes(key)).flatMap(([,,v])=>String(v).split(/\s+/u).map(k=>w.id+' '+fold(k)))))
    const content=p=>p&&!p.literal&&word.test(p.value)&&!classesOf(p.value).length&&!numberOf(p.value)&&
      !p.wires.some(id=>joins.has(id+' '+fold(p.value)))
    const closing=p=>p&&!p.literal&&(numberOf(p.value)!==null||letter.test(p.value))
    for(let first=0;first<source.length;first++){
      if(!content(source[first]))continue
      for(let last=first+1;last<source.length&&last-first<=longest;last++){
        const p=source[last]
        if(p.boundary||!content(p)&&!closing(p)||last-first===longest&&!closing(p))break
        if(p.whole===undefined||p.whole!==source[first].whole)offer(sentence,source.slice(first,last+1))
        if(!content(p))break
      }
    }
  }
  return result
}
