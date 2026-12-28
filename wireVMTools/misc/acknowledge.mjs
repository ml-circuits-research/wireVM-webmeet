// The wording of an acknowledgement, from version 10 of execution (owner, 24 December, 23:05: the four replies of
// the catalogue came round at every remark). Three shapes: a plain wording out of some hundreds; the visitor's own
// sentence said back in the second person, with a word before it or after it; a wording that leaves room to go on.
// Nothing here chooses to reply: the policy calls the reply tool, and the tool words the reply. The lists hold
// wordings and words of grammar (worlds/misc/editor/acknowledgements.json of sop-llm-dataset).
import book from './acknowledgement-book.mjs'

const fold=s=>String(s).toLowerCase().replace(/’/g,"'")
const all=(w,k)=>w.slots.filter(([key])=>key===k).map(([, ,v])=>v)
const first=(w,k)=>all(w,k)[0]
const refs=w=>w.slots.filter(([, t])=>t==='ref')
// A number from the words of a message: the same message gives the same number.
export function hash(line){
  let h=2166136261
  for(const ch of line)h=Math.imul(h^ch.codePointAt(0),16777619)>>>0
  return h
}
const gcd=(a,b)=>b?gcd(b,a%b):a
// The n-th of a list, starting at a place the conversation fixes and stepping so that no entry comes twice before
// all have come once.
export function place(length,seed,n){
  const step=[131,137,139,149,151,157,163].find(p=>gcd(p,length)===1)??1
  return (seed+n*step)%length
}
const nth=(list,seed,n)=>list[place(list.length,seed,n)]

// The last sentence of the message that states something: a declarative clause with a subject that hangs from no
// other clause, with what it governs, standing in one run of 3 to 14 words, none of them addressed to the
// listener. Returned with its words changed to the second person, or nothing.
function reflected(sentences){
  for(const rows of [...sentences].reverse()){
    const order=rows.sourceOrder??[]
    const wires=new Map(rows.map(w=>[w.id,w]))
    const below=new Set(rows.flatMap(w=>w.type==='syntax.coordination'?[]:
      refs(w).filter(([k])=>w.type!=='syntax.relation'||k==='to').map(([, ,v])=>v)))
    const roots=rows.filter(w=>w.type==='syntax.clause'&&!below.has(w.id)&&first(w,'form')==='declarative'&&all(w,'subject').length)
    for(const root of roots.reverse()){
      const inside=new Set([root.id])
      for(let grown=true;grown;){
        grown=false
        const take=id=>{if(wires.has(id)&&!inside.has(id)){inside.add(id);grown=true}}
        for(const w of rows){
          if(w.type==='syntax.relation'){if(inside.has(first(w,'from'))){take(w.id);take(first(w,'to'))}}
          else if(w.type==='syntax.coordination'){
            // A list of things inside the sentence; another clause joined by "and" stays outside.
            const members=all(w,'conjunct')
            if(members.some(id=>inside.has(id))&&members.every(id=>wires.get(id)?.type==='syntax.nominal')){take(w.id);members.forEach(take)}
          }else if(inside.has(w.id))for(const [, ,v] of refs(w))take(v)
        }
      }
      const clauses=[...inside].map(id=>wires.get(id)).filter(w=>w.type==='syntax.clause')
      if(clauses.some(w=>!['declarative','nonfinite'].includes(first(w,'form'))))continue
      const at=order.map((o,i)=>o.wires.some(id=>inside.has(id))?i:-1).filter(i=>i>=0)
      if(!at.length||at.at(-1)-at[0]+1!==at.length)continue
      // A word of address or of feeling before the sentence, "Nice, that looks right", is not said back.
      const aside=new Set(all(root,'discourse').flatMap(v=>fold(v).split(' ')))
      const words=at.flatMap(i=>String(order[i].value).split(' ').map(word=>({word,wires:order[i].wires})))
        .filter(w=>!(w.wires.includes(root.id)&&aside.has(fold(w.word))))
      if(words.length<3||words.length>14||words.some(w=>book.second.includes(fold(w.word))))continue
      // "I am" is "you are": a form of "be" changes with a subject that changes.
      const ofSpeaker=id=>{
        const w=wires.get(id)
        return w?.type==='syntax.clause'&&all(w,'subject').some(k=>fold(first(wires.get(k),'head'))==='i')
      }
      const turned=(word,ids)=>{
        const k=fold(word)
        if(Object.hasOwn(book.reflect,k))return book.reflect[k]
        if(Object.hasOwn(book.agree,k)&&ids.some(ofSpeaker))return book.agree[k]
      }
      const said=words.map(w=>{const to=turned(w.word,w.wires);return {word:to??w.word,changed:to!==undefined}})
      const copies=[...inside].map(id=>wires.get(id)).map(w=>({...w,slots:w.slots.filter(([k])=>w.id!==root.id||k!=='discourse').map(([k,t,v])=>
        t==='str'?[k,t,String(v).split(' ').map(x=>turned(x,[w.id])??x).join(' ')]:[k,t,v])}))
      // After a word and a comma the sentence goes on in small letters, but for a name: a word of a nominal that
      // is no word of grammar keeps its capital.
      const named=words[0].wires.some(id=>wires.get(id)?.type==='syntax.nominal')&&!book.lower.includes(fold(words[0].word))
      return {said,copies,root:root.id,named}
    }
  }
}
const joined=said=>said.reduce((line,w)=>line+(line&&!/^(['’]|n['’]t$)/.test(w.word)?' ':'')+w.word,'')
const capital=line=>line.charAt(0).toUpperCase()+line.slice(1)
// The reading of the reply, in the form the catalogue keeps its readings.
function written(copies,root,discourse){
  const value=([k,t,v])=>k+'='+(t==='ref'?'$'+v:t==='str'?JSON.stringify(v):v)
  return copies.map(w=>'@'+w.id+' '+w.type+' '+[...w.slots,...w.id===root?[['discourse','str',discourse]]:[]].map(value).join(' ')).join(' ')
}
const statement=sentences=>sentences.some(rows=>rows.some(w=>w.type==='syntax.clause'&&first(w,'form')==='declarative'&&all(w,'subject').length))

// The reply for this message: its wording, its reading, and the register with one more reply counted. story.reply
// holds where the conversation started in the lists and how many acknowledgements it has had; out of four in a
// row, one says the sentence back with a word before it and one with a word after it, where there is a sentence
// to say back.
export function acknowledgement(story,sentences){
  const said=sentences.flatMap(rows=>(rows.sourceOrder??[]).map(o=>o.value)).join(' ')
  const {seed,count}=story.reply??{seed:hash(said)%1000003,count:0}
  const next={...story,reply:{seed,count:count+1}}
  // A shape comes round every fourth reply: its own lists are walked by rounds, the plain wordings by replies.
  const shape=(seed+count)%4,round=Math.floor(count/4),echo=shape===0||shape===2?reflected(sentences):undefined
  if(echo){
    if(shape===0){
      const lead=nth(book.lead,seed,round),[head,...rest]=echo.said
      const start=head.changed||!echo.named?head.word.toLowerCase():head.word
      return {wording:lead+', '+joined([{word:start},...rest])+'.',reading:written(echo.copies,echo.root,lead),story:next}
    }
    const tail=nth(book.tail,seed,round)
    return {wording:capital(joined(echo.said))+', '+tail+'.',reading:written(echo.copies,echo.root,tail),story:next}
  }
  const [list,k]=shape===3&&statement(sentences)?[book.more,round]:[book.plain,count],at=place(list.wording.length,seed,k)
  return {wording:list.wording[at],reading:list.reading[at],story:next}
}
