// Allocate training targets before sending any assignments to a writer.
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {put,mk,file,digest,rng,shuffled,load} from '../backward31/core.mjs'
const contract=JSON.parse(readFileSync(new URL('../../../tests/lineage/simulation/conversationPlans38/contract.json',import.meta.url)))
const campaign='responseauthor48',path='subscription/'+campaign+'/'
const levels=['no evidence','decline','strongly toward A','leaning A','both equally','leaning B','strongly toward B']
const styles=['one short answer','a personal anecdote','thinking aloud, self-correcting','a reply typed on a phone','a concrete detail from yesterday','an informal, thoughtful paragraph','a memory from years ago','plain and concise','a response in two parts','a moment shared with other people']
const plans=[]
for(const {id:axis,question,low,name} of contract.bank){
  for(const [i,direction] of levels.entries())for(const [v,style] of styles.entries()){
    const kind=i===0?'neutral':i===1?'refusal':'infer'
    const score=i>=2?i-1:undefined
    const parent=kind==='infer'?[kind,axis,score].join('.'):kind+'.'+axis
    if(score)assert(contract.profiles.some(p=>p.id===parent))
    const id='answer48-'+parent+'-'+v
    plans.push({id,parent,axis,question,kind,score,direction,style,A:low,B:name,split:'train'})
  }
}
assert.equal(plans.length,54*7*10)
const system=`Write replies in English from different fictional visitors to a real question from a chat about self-discovery. Each assignment gives the exact last question, two ends A and B of an axis, a direction, and a style. Write one natural first-person response. Use specific experiences, not personality labels. Change the settings radically. Vary sentence rhythm, idioms and openings. Never refer to scores or the assignment. No need to repeat the question. For "no evidence", engage with the topic but give no usable personal information about the choice, for example recall the setting, comment on a detail or ask what the question means. For "decline" set a clear boundary or choose to move on. In neither case give evidence for A or B. For "both equally", give concrete personal behaviour showing BOTH tendencies in balance. For "leaning" give a weak preference supported by behaviour. For "strongly" illustrate a clear and consistent preference. Keep those preferences visible even in short messages. Do not rely on formulaic opening phrases, evasions, or repetition across messages. Return {"messages":[{"key":0,"say":"..."},...]} with every key once in order.`
const mixed=shuffled(plans,rng(campaign)),packets=[]
for(let i=0;i<mixed.length;i+=100){
  const group=mixed.slice(i,i+100)
  const content=JSON.stringify(group.map(({question,direction,style,A,B},key)=>({key,question,A,B,direction,style})))
  packets.push({i:packets.length,ids:group.map(r=>r.id),body:{system,messages:[{role:'user',content}]}})
}
mk(path)
for(const [fileName,value] of [['plans.jsonl',plans],['inputs.jsonl',packets],['allocation.json',[{campaign,plans:digest(plans),inputs:digest(packets),n:plans.length,contract:digest(contract)}]]]){
  const key=path+fileName
  if(existsSync(file(key)))assert.deepEqual(load(key),JSON.parse(JSON.stringify(value)))
  else put(key,value)
}
console.log(campaign,plans.length,packets.length)
