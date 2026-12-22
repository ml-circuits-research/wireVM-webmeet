// Author packets see the desired operations and referring expressions only.
// Keep the status, world, target IDs, distractors and split out of the prompt.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {mk,put,digest,shuffled,rng} from '../backward31/core.mjs'
const [name,campaign]=process.argv.slice(2)
const data=new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/lookup41/',import.meta.url)
const input=gunzipSync(readFileSync(new URL(name+'.jsonl.gz',data))).toString()
const rows=shuffled(input.trimEnd().split('\n').map(JSON.parse),rng(campaign))
const path='subscription/'+campaign+'/'
mk(path)
const system=`Write varied English chat requests for a human editing a diagram. Each assignment lists one or several independent actions in the required order. Write ONE message doing all of them in order. Each action gives its verb, the description(s) identifying the target(s), and an optional new value. Arrow means connect source to destination in order. Use the supplied descriptions intact, with their exact spelling and spaces, even if they are codes. Preserve every requested value. Do not invent context that changes an action. No answers, clarification, IDs, explanations or tool names. Use different phrasings, different sentence rhythms, casual voices, occasional realistic reasons, fragments, polite requests, short commands and longer messages. Use periods or conjunctions between instructions. Return {"messages":[{"key":0,"say":"..."},...]} for every key once.`
const packets=[]
for(let i=0;i<rows.length;i+=100){
  const group=rows.slice(i,i+100)
  const ids=group.map(r=>r.id)
  const tasks=group.map((r,key)=>({key,actions:(r.intents??[r]).map(t=>({...t.intent,descriptions:t.hints.map(h=>h.phrase)}))}))
  packets.push({i:packets.length,ids,body:{system,messages:[{role:'user',content:JSON.stringify(tasks)}]}})
}
put(path+'inputs.jsonl',packets)
put(path+'allocation.json',[{campaign,name,source:digest(input),inputs:digest(packets),n:rows.length}])
console.log(campaign,rows.length,packets.length)
