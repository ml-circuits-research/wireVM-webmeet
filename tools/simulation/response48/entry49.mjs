// Empty session. Assign the first question by the bank tie order only.
// No axis, tool, expected reply or evaluation wording goes to the writer.
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {put,mk,file,digest,rng,shuffled,load} from '../backward31/core.mjs'
const contract=JSON.parse(readFileSync(new URL('../../../tests/lineage/simulation/conversationPlans38/contract.json',import.meta.url)))
const campaign='entryauthor49',path='subscription/'+campaign+'/'
const plans=[]
const voices=['typing while commuting','curious and a little skeptical','popping in during a work break','a bit shy','very direct','relaxed spoken English','warm and chatty','typing quickly on a phone','trying a new app','unsure how to start']
for(const {id:axis,question} of contract.bank)for(const intent of ['greet','interview']){
  for(const [index,voice] of voices.entries()){
    const parent='entry49.'+axis+'.'+intent
    plans.push({id:parent+'.'+index,parent,axis,question,voice,intent,split:'train'})
  }
}
const system=`Write realistic FIRST messages to a chat app that helps a visitor discover their interests and preferences. No prior conversation. For greet, just arrive and greet the assistant in your own words, with no task. For interview, ask the assistant to begin asking you questions to get to know you, from a casual hint to a clear invitation. No answers yet. Vary sharply across messages. Some are extremely short or fragmentary, some longer with a motivation, some have natural typos, hesitations or self-corrections. A voice is a writing direction, not something to name. No claims about specific personal traits, drawing requests, factual questions, or answering for the assistant. Avoid stock lines, avoid repeating the same construction with small changes, no prose outside JSON. Return {"messages":[{"key":0,"say":"..."},...]} for every key in order.`
const mix=shuffled(plans,rng(campaign)),packets=[]
for(let i=0;i<mix.length;i+=100){
  const group=mix.slice(i,i+100)
  const content=JSON.stringify(group.map(({intent,voice},key)=>({key,intent,voice})))
  packets.push({i:packets.length,ids:group.map(r=>r.id),body:{system,messages:[{role:'user',content}]}})
}
mk(path)
for(const [name,value] of [['plans.jsonl',plans],['inputs.jsonl',packets],['allocation.json',[{campaign,plans:digest(plans),inputs:digest(packets),n:plans.length,contract:digest(contract)}]]]){
  const key=path+name
  if(existsSync(file(key)))assert.deepEqual(load(key),value)
  else put(key,value)
}
console.log(campaign,plans.length,packets.length)
