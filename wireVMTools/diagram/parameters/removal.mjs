// One rule for deletions: a node goes only where the message holds a sign that something is to go. A deletion cannot be
// put right by drawing again, so the choice of the policy alone is not enough for it (review of 26 December, 14:40).
// The signs, any one of them, anywhere in the message:
//   a word of removing: "delete", "drop", "lose", "axe" (book.removeWord), or of going: "every star should go",
//     "take Kiln off", "out with Kiln" (book.goingWord);
//   a denial of needing, wanting or staying: "no more Kiln", "we can do without Kiln", "we do not need Kiln", "nothing
//     should remain" (book.denialWord). A denial of something else is no sign: "Kiln is not blue", "I did not mean Kiln".
//     No taught deletion rests on one, and 208 of 3,393 taught messages that ask for no deletion hold one (26 December);
//   a word of keeping or staying with "only" or "just": "keep only Kiln", "only Kiln stays" ask for the others to go.
// It took the place of three rules, each of which began at the same absence: a layout beside which no node is named, a
// told sentence that only mentions the node, and all of a kind without a word of removing. "Every star should go." was
// refused by the third. What it does not read is a request that leans on the message before, "Kiln too": the policy is
// not shown that message and cannot know that a deletion was meant, so the node stays and the reply says how to ask.
import book from './book.mjs'
import {requestScope} from './scope.mjs'
import {classesOf,formAmong} from '../../common/words/index.mjs'

export function asksRemoval(context){
  const whole=context.completeReading?requestScope(context.completeReading):context
  const parts=whole.parts.filter(p=>!p.literal&&!p.symbol)
  // "Kiln you must not erase": the verb of a denied clause is no sign. In a question it is, "why don't you delete Kiln?"
  const asked=p=>whole.sentences?.[p.sentence]?.some(w=>p.wires.includes(w.id)&&w.slots.some(([k,,v])=>k==='form'&&v==='interrogative'))
  const denied=p=>p.roles.includes('verb')&&!asked(p)&&parts.some(q=>q.sentence===p.sentence&&q.roles.includes('negation')&&q.wires.some(w=>p.wires.includes(w)))
  // A verb read with its particle is one part: "take away".
  const holds=(list,from=parts)=>from.some(p=>p.key.split(' ').some(word=>formAmong(word,list)))
  const stated=parts.filter(p=>!denied(p))
  return holds(book.removeWord,stated)||holds(book.goingWord,stated)||
    holds(book.denialWord)&&parts.some(p=>p.roles.includes('negation')||classesOf(p.key).includes('negation')||book.negativePronoun.includes(p.key))||
    parts.some(p=>book.keepWord.includes(p.key)||book.leaveWord.includes(p.key)||book.stayWord.includes(p.key))&&parts.some(p=>book.onlyWord.includes(p.key))
}
