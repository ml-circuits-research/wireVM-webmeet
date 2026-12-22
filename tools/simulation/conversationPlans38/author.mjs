// Training supervision. The author sees the context and intended change, never a tool or its reply.
import {digest,mk,put,load,rng,shuffled} from '../backward31/core.mjs'
import {assert,read,join,audit} from '../profile31/common.mjs'
const contract=await read(join(audit,'../conversationPlans38/contract.json'))
export function dispatch(campaign,items,system,size=20){
  const folder='subscription/'+campaign+'/'
  const tasks=[]
  for(let i=0;i<items.length;i+=size){
    const slice=items.slice(i,i+size)
    const prompt=slice.map(({input},key)=>({key,...input}))
    const body={system,messages:[{role:'user',content:JSON.stringify(prompt)}]}
    tasks.push({i:tasks.length,ids:slice.map(t=>t.id),body})
  }
  assert.equal(new Set(items.map(t=>t.id)).size,items.length)
  mk(folder)
  const metadata={contract:digest(contract),campaign,partition:'train',policyDecisions:0,totals:[items.length,tasks.length],
    provider:'claude-code',model:'opus',blindReader:false,precondition:'Use only a complete real input4 executor replay after reading through soplang-nlu.'}
  for(const [p,rows] of [['manifest.json',[metadata]],['plans.jsonl',items],['inputs.jsonl',tasks]]){
    if(process.argv.includes('--check'))assert.deepEqual(load(folder+p),rows)
    else put(folder+p,rows)
  }
  console.log(campaign,items.length,tasks.length,digest(tasks))
}
const system='Write only the English visitor reply for each independent interview. Return {"messages":[{"key":0,"say":"..."}]} with every key exactly once and no other fields. Never write an interviewer reply. Answer the actual question with a specific lived detail and an explicit personal rating of the indicated quality on a scale from one to five. The scale runs from the alternative (1) to a strong tendency towards the quality (5). Include exactly the assigned digit once as its own word, surrounded by spaces, with no other digits or numbers. Never use a slash or scale denominator. Make it clear the number rates the quality itself. Use a convincing first person voice as someone volunteering that rating. Vary where the rating comes, syntax, circumstances and vocabulary. Avoid stock openings, personality jargon and repetitious patterns. This is a quick chat, not a survey prompt. Do not write headings, markdown, keys inside the message or requests about other topics.'
const voices=[
 'Direct. One short personal example at work.',
 'Talk about something concrete you did outside work.',
 'A candid concession. Show the limits of this tendency.',
 'Casual, as if dictating on a phone from the middle of the story.',
 'Brief, understated, with one telling detail and no preamble.',
 'A little anecdote with a practical consequence. Up to thirty words.',
 'Explain how a friend or colleague would recognise your own rating.',
 'Reflective. Contrast two situations if that fits.'
]
if(process.argv[2]==='observe'){
  const deck=contract.profiles.filter(d=>d.method==='observe')
  const random=rng('observe38-c1')
  const items=voices.flatMap((_,v)=>shuffled(deck,random).map(d=>{
    const {name:quality,low:alternative,question}=contract.bank.find(b=>b.id===d.axis)
    const input={question,quality,alternative,rating:d.score,voice:voices[(v+deck.indexOf(d))%voices.length]}
    return {id:d.id+'.'+v,parent:d.id,axis:d.axis,question,score:d.score,input}
  }))
  dispatch('observe38',items,system)
}
