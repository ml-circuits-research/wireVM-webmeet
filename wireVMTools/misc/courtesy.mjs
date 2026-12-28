// The wording of a courtesy reply: to a greeting, thanks, praise, an apology, a complaint or a farewell. The policy
// selects the reply tool and its choice, a dialog.choice of the catalogue (greet, thanks, enjoy, patience, repair, bye);
// this words it. Alone, where every clause of the message is a fragment in the reading of soplang-nlu ("Hello hello.",
// "Thanks a lot!", "Great job, thanks!"), a short warm wording; beside any clause with a verb, a few words, said before
// the result of the request in the same reply. A request may be a statement ("Great. The first one goes to Kiln."), so
// a statement counts as beside: a short reply alone reads well, a long one before a result does not. The message is
// the whole one where the page has cut it into parts (completeReading).
// As for the acknowledgement (acknowledge.mjs), a conversation starts at a place of each list that its first words
// fix and walks it so that no wording comes twice before all have come once; story.courtesy counts the replies.
// The lists hold wordings only (worlds/misc/editor/courtesies.json of sop-llm-dataset).
import book from './courtesy-book.mjs'
import {hash,place} from './acknowledge.mjs'

export const courtesyGroups=Object.freeze(Object.keys(book))
const form=w=>w.slots.find(([k])=>k==='form')?.[2]
export const alone=sentences=>(sentences.completeReading??sentences).every(rows=>rows.every(w=>w.type!=='syntax.clause'||form(w)==='fragment'))
export function courtesy(group,story,sentences){
  const said=sentences.flatMap(rows=>(rows.sourceOrder??[]).map(o=>o.value)).join(' ')
  const {seed,count}=story.courtesy??{seed:hash(said)%1000003,count:0}
  const list=book[group][alone(sentences)?'alone':'beside'],at=place(list.wording.length,seed,count)
  return {wording:list.wording[at],reading:list.reading[at],story:{...story,courtesy:{seed,count:count+1}}}
}
