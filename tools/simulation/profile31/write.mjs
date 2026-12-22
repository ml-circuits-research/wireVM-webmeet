import {root,assert,read,join,branches,categories,writers} from './common.mjs'
import {batch} from './jobs.mjs'
const instructions=`Write fictional visitor messages in natural, everyday English for a private training experiment. Never describe a diagnosis. Use the assigned life situation and voice throughout. Imagine separate plausible versions of the same speaker, one per answer. Use a different small event, physical detail or conversation for each version. Catch the preference or experience by showing an action or a choice. Both directions are equally ordinary. Avoid canned replies, slogans, motivational advice, repeating the question, copying pole names, and numbered scales. Let length vary from short fragments to several sentences. Make the unsure version just as concrete and engaging as the clear ones. It should genuinely reveal neither side of the asked preference. An amusing detour, asking for a detail, talking about someone else, or a related memory that never settles the choice can do that. Do not systematically shorten this version or rely on hedging. Do not invent messages from the interviewer.
For each item, write the three alternative answers in its specified order. A "high" answer clearly shows the preference labelled high, "low" clearly shows the alternative labelled low and "unknown" gives no evidence either way. Return a single JSON object with an "answers" array. Each element has "axis" and exactly three named strings "high","low","unknown".
If the input asks for openings, include "openings" as a separate object with four unrelated possible first messages. "greeting" starts a new chat without personal details. "interview" asks the assistant to interview the visitor. "story" spontaneously shares a specific event involving a personal choice, no question. "drawing" asks to add one node to a blank diagram, using exactly the provided name. Use varied wording; no framing in the messages. Omit openings altogether when the input does not request them. Output strict JSON only.`
const voice={
  opus:'Write like the visitor typing on a phone between tasks. Use concrete memories and occasional autocorrection.',
  sol:'Use the rhythm of a real person discovering a conversation. Some replies should wander and some should be quick.',
  qwen:'Use spoken English as the visitor would actually say it, with ordinary local details. Avoid symmetrical answers.'
}
const names=['Float','Booth','Night','Tuner','Lining','Parcel','Galley','Bench','Pipe','Radio','Train','Route','Yard','Stand','Pantry','Stage','Desk','Seed','Frame','Lamp']
export function prompts(v){
  const width=v.writer==='qwen'?4:8
  const requests=[]
  for(let i=0;i<8;i+=width){
    const input={life:v.life,voice:v.voice,
      items:v.questions.slice(i,i+width).map(({axis,question,high,low,order})=>({axis,question,high,low,order}))}
    if(!i)input.openings={nodeName:names[Number(v.id.slice(-2))-1]}
    requests.push({key:v.id+'-'+i,system:instructions+'\n'+voice[v.writer],input,max:width===8?5500:3000})
  }
  return requests
}
export function validate(answer,input){
  const {answers,openings}=answer
  const valid=text=>typeof text==='string'&&text.trim().length>0
  assert(Array.isArray(answers)&&answers.length===input.items.length,'Missing answers')
  const all=[]
  for(const q of input.items){
    const rows=answers.filter(r=>r.axis===q.axis)
    assert.equal(rows.length,1,'Missing or repeated dimension')
    for(const b of branches){
      assert(valid(rows[0][b]),'Empty branch')
      all.push(rows[0][b])
    }
  }
  assert.equal(new Set(all).size,all.length,'Duplicate answer')
  if(input.openings)assert(categories.every(c=>valid(openings?.[c])),'Missing opening')
}
if(import.meta.main){
  const [split,family,...retry]=process.argv.slice(2)
  assert(writers(split).includes(family))
  const folder=root(split)
  const {visitors}=await read(join(folder,'manifest.json'))
  const items=visitors.filter(v=>v.writer===family).flatMap(prompts).filter(r=>!retry.length||retry.includes(r.key))
  await batch({folder:join(folder,'writers'),family,role:'writer',items,
    decodeAnswer:(reply,key)=>validate(reply,items.find(x=>x.key===key).input)})
}
