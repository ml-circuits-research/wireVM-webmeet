// One rule for deletions: a node goes only where the message holds a sign that something is to go. A deletion cannot be
// put right by drawing again, so the choice of the policy alone is not enough for it (review of 26 December, 14:40).
// The signs, any one of them, anywhere in the message:
//   a word of removing: "delete", "drop", "lose", "axe" (book.removeWord), or of going: "every star should go",
//     "take Kiln off", "out with Kiln" (book.goingWord). Not "off" or "out of" that leads to a node: "Ward
//     hangs off Kiln", "comes out of Kiln" ask for a link, hundreds of times in the written requests (27 December).
//     "Take off Kiln", with nothing before the word that could hang there, still asks for Kiln to go;
//   a denial of needing, wanting or staying: "no more Kiln", "we can do without Kiln", "we do not need Kiln", "nothing
//     should remain" (book.denialWord). A denial of something else is no sign: "Kiln is not blue", "I did not mean Kiln".
//     No taught deletion rests on one, and 208 of 3,393 taught messages that ask for no deletion hold one (26 December);
//   a word of keeping or staying with "only" or "just": "keep only Kiln", "only Kiln stays" ask for the others to go.
// It took the place of three rules, each of which began at the same absence: a layout beside which no node is named, a
// told sentence that only mentions the node, and all of a kind without a word of removing. "Every star should go." was
// refused by the third. What it does not read is a request that leans on the message before, "Kiln too": the policy is
// not shown that message and cannot know that a deletion was meant, so the node stays and the reply says how to ask.
import book from './book.mjs'
import {objectMentions,requestScope} from './scope.mjs'
import {classesOf,formAmong} from '../../common/words/index.mjs'

export const repeatSingleCues=['same','too','also','ditto','likewise','repeat']
export const repeatPairCues=['as well','do that','same deal','same thing','same treatment','same for','same again']

export function hasRepeatCue(parts){
  const words=(parts??[]).filter(p=>!p.literal&&!p.symbol)
  for(let i=0;i<words.length;i++){
    const p=words[i],q=words[i+1]
    if(q&&q.sentence===p.sentence&&q.index===p.index+1&&repeatPairCues.includes(p.key+' '+q.key))return true
    if(repeatSingleCues.includes(p.key))return true
  }
  return false
}

export function asksRemoval(context,scene){
  const whole=context.completeReading?requestScope(context.completeReading):context
  const parts=whole.parts.filter(p=>!p.literal&&!p.symbol)
  // "Kiln you must not erase": the verb of a denied clause is no sign. In a question it is, "why don't you delete Kiln?"
  const denied=p=>p.kind==='verb'&&p.chunk.negated&&p.chunk.form!=='interrogative'
  // A verb read with its particle is one part: "take away".
  const holds=(list,from=parts)=>from.some(p=>p.key.split(' ').some(word=>formAmong(word,list)))
  const stated=parts.filter(p=>!denied(p))
  const named=new Set(scene?objectMentions(whole.parts,scene).map(m=>m.span[0]):[])
  if(context.lastEdit?.op==='delete'&&named.size>0&&hasRepeatCue(parts))return true
  const leads=p=>{
    const near=whole.parts.filter(q=>q.segment===p.segment),at=near.indexOf(p),before=near[at-1]
    // "goes off Kiln": the verb leads where its particle leads.
    if(p.kind==='verb')return !!near[at+1]&&formAmong(near[at+1].key.split(' ')[0],book.goingWord)&&leads(near[at+1])
    const to=near[at+1],verb=before?.kind==='verb'
    if(!to||to.boundary||!formAmong(p.key.split(' ')[0],book.goingWord))return false
    // "Take off Kiln": a verb with nobody before it, or with the one who is asked.
    const asked=near.slice(0,at).filter(q=>q.kind==='nominal'&&!book.speaker.includes(q.key))
    if(verb&&!before.chunk.under.some(c=>c.role==='subject')||!asked.length)return false
    return named.has(to)||verb&&book.thirdPerson.includes(to.key)
  }
  return holds(book.removeWord,stated)||holds(book.goingWord,stated.filter(p=>!leads(p)))||
    holds(book.denialWord)&&parts.some(p=>p.kind==='negation'||classesOf(p.key).includes('negation')||book.negativePronoun.includes(p.key))||
    holds([...book.keepWord,...book.leaveWord,...book.stayWord])&&parts.some(p=>book.onlyWord.includes(p.key))
}
