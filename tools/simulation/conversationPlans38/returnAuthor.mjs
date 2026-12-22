// R38.2. Each visitor has an actual, reviewed-by-execution opening question and two real follow-ups.
import {contract,folder} from './run.mjs'
import {dispatch} from './author.mjs'
import {read,join} from '../profile31/common.mjs'
import {rng,shuffled} from '../backward31/core.mjs'
const balanced=process.argv.includes('--balanced')
const {cases}=await read(join(folder,balanced?'balanced.json':'return.json'))
const random=rng('returnauthor38')
const openings=['warm greeting only','short hello while arriving','brief casual greeting','introduce yourself without a name',
  'direct request for a first profile question','ask for a short interview','want to fill in an empty profile','invite a self-discovery conversation']
const items=cases.map(row=>{
  const {id,axis,first,second,third,say,i,nextAxis}=row
  const original=contract.bank.find(b=>b.id===axis),next=contract.bank.find(b=>b.id===nextAxis)
  const rating=[null,4,1,3,null,5,2,null][i]
  const direction=rating===null?'Answer it but give insufficient information to rate either side.':
    {a:next.low,b:next.name,lean:rating}
  const input={opening:openings[i],firstQuestion:first,alreadySaid:say,ratingToWithdraw:original.name,
    skipThisQuestion:second,returnToThisQuestion:third,returnMeaning:direction}
  return {id,parent:'return',axis,source:row.source,rating,input}
})
const system='Write the missing visitor lines in independent English chats. In each, the interviewer and the old visitor reply are already fixed and you never write those lines. For EVERY assigned key supply these five fields. say = a brief first greeting or interview request according to opening, before any question. withdraw = after alreadySaid and the following question, explicitly ask to REMOVE the earlier rating entirely and ALSO pass on the following question and change subjects, all in a single concise visitor message. Then the interviewer asks returnToThisQuestion. label = choose a concrete single English word connected with the story for a diagram box. draw = briefly interrupt to request just that labelled box, writing the label exactly, with no other drawing features. resume = now naturally return to and answer returnToThisQuestion. If returnMeaning is a contrast, lean 1 means a strongly, 2 mildly a, 3 mixed evidence for both sides, 4 mildly b, 5 b strongly. Show it in behaviour. No numbers or personality terms in resume. Aim for ordinary, varied chat, fewer than sixty words total per case. Never include the interviewer, the input question or original reply in the output. Return a SINGLE JSON object with a messages array. Each item must have integer key and strings say, withdraw, label, draw, resume. Keep all keys in order with no partial examples or extra output.'
dispatch(balanced?'returnbalanced38':'returnauthor38',shuffled(items,random),system,12)
