// A new campaign for missing transport keys. No accepted answer is rewritten.
import {dispatch} from './author.mjs'
import {load,rng,shuffled,file} from '../backward31/core.mjs'
import {assert,read} from '../profile31/common.mjs'
const plans=load('subscription/observe38/plans.jsonl')
const {parts}=await read(file('../conversationPlans38/observe/transport.json'))
const missing=parts.flatMap(r=>r.missing)
const attempts=new Map(),extra=[]
for(const id of missing){
  const p=plans.find(p=>p.id===id)
  const i=attempts.get(p.parent)??0
  if(i===2)continue
  const voice=i===0?'During a break, short answer with a precise recent incident.':
    'A small memory from before you started working. Vary how you bring up the rating.'
  extra.push({...p,id:p.parent+'.'+(8+i),replacesMissing:id,input:{...p.input,voice}})
  attempts.set(p.parent,i+1)
}
assert([...attempts.values()].every(n=>n<=2))
const system='English chat writing task. I give you 20 independent people (possibly fewer in the last batch), each answering a profile question. Output a SINGLE valid JSON object {"messages":[{"key":0,"say":"..."}]} containing a response for every supplied key, in order. Do not restate questions, include examples outside the array, or output an interviewer reply. Each visitor volunteers a personal numerical rating of the given quality, where one leans strongly toward the alternative and five strongly toward the named quality. Include the exact requested numeral ONCE as a separate word with spaces before and after it. Never use any other numbers, slash or denominator. Also answer the actual question with a concrete detail that fits. Sound like real people and vary sentence structure, subject and register. Aim for two short sentences, about twenty words total, per person.'
dispatch('observeplus38',shuffled(extra,rng('observeplus38')),system)
