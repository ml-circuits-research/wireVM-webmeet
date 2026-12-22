import {join} from 'node:path'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {read,lines,save,writeRows,scenes,data,ledger,hash,digest} from './plans.mjs'

const tag=process.argv[2]
assert(/^[a-z]$/.test(tag))
const campaign='facts'+tag+'38'
const out=join(data,'../backward31/subscription',campaign)
mkdirSync(out,{recursive:true})
const proofs=lines(join(data,'proof-a.jsonl')).slice(0,scenes.length)
const summary=read(join(ledger,'proof-a.json'))
assert.equal(summary.successful,scenes.length)
assert.equal(summary.records,hash(join(data,'proof-a.jsonl')))
assert.equal(summary.plans,hash(join(data,'plans.jsonl')))

const style=[
  'short informal phone chat, a few natural fragments',
  'thoughtful, clear speaker, use a little context and precise wording',
  'warm and conversational, give it the rhythm of a spoken conversation',
  'concise and matter-of-fact, little small talk, avoid textbook constructions',
  'slightly hesitant speaker who sometimes starts again mid-sentence',
  'polite, curious adult, vary direct and indirect questions',
  'relaxed storyteller with a dry sense of humour, no extra claims',
  'someone tidying up notes after a busy day, mix short and longer lines'
]
const system='Write only the visitor side of a natural English conversation for each independent scenario. Each scenario starts with an empty memory and the replies are already fixed. Respect every intent, respond to the preceding reply, and make the exchange feel connected. For each visitor turn include every item in required exactly as printed, including case and spelling, as a separate word in ordinary prose. A lowercase pronoun can come after an opening word. Use the values naturally. Never label or quote the list. Include no unrequested personal facts or additional requests. Do not leak answers into questions. The assistant speaks to the visitor as you. Keep a clarification or an answer to a pending question as brief as a real human might. Vary sentence structure and length. Do not make every change into a command to store something. Return one JSON object {"messages":[{"key":0,"say":"..."},...]} with one message for each numbered turn across ALL scenarios, no assistant messages.'
const records=scenes.map((s,i)=>{
  const proof=proofs[i]
  assert.equal(proof.id,s.id)
  assert(!proof.failed)
  return {s,proof}
})
const jobs=[]
function emit(parts){
  const ids=[]
  const body=parts.map(({s,proof})=>({
    voice:style[(s.variant+tag.charCodeAt(0)-97)%8],
    turns:s.turns.map((t,i)=>{
      const key=ids.length
      ids.push(s.id+'.'+(i+1))
      return {key,intent:t.intent,
        required:[...new Set(t.calls.flatMap(c=>Object.values(c.args).flatMap(v=>v.text?[v.text]:[])))],
        assistantReply:proof.steps[i].reply}
    })
  }))
  assert(ids.length>=10&&ids.length<=20)
  assert(new Set(parts.map(t=>t.s.split)).size===1)
  const reminder=tag==='a'?'':' Keep each lowercase required word inside a sentence and lowercase, even when the word is a short answer. Include its exact spelling on every turn where required, including corrections. Never put an apostrophe or a hyphen on a required term. Use compact uncomplicated language and return a SINGLE JSON object for the entire packet.'
  jobs.push({i:jobs.length,ids,body:{system:system+reminder,messages:[{role:'user',content:JSON.stringify(body)}]}})
}
if(tag==='a'){
  // Keep development writers separate and never interleave train and development worlds.
  const train=records.filter(t=>t.s.split==='train')
  const dev=records.filter(t=>t.s.split==='development')
  train.sort((a,b)=>((a.s.variant+scenes.indexOf(a.s)/8)%8)-((b.s.variant+scenes.indexOf(b.s)/8)%8))
  while(train.length)emit(train.splice(0,train.length>4?3:2))
  while(dev.length)emit(dev.splice(0,2))
}else{
  const targets=read(join(data,'retry-'+tag+'.json'))
  const selected=targets.map(id=>records.find(t=>t.s.id===id))
  for(const split of ['train','development']){
    const queue=selected.filter(t=>t.s.split===split)
    while(queue.length)emit(queue.splice(0,queue.length>4?3:2))
  }
}
writeRows(join(out,'inputs.jsonl'),jobs)
const protocol={campaign,jobCount:jobs.length,turns:jobs.flatMap(r=>r.ids).length,
  runner:'wireVM-webmeet/tools/simulation/backward31/claude.mjs',inputs:hash(join(out,'inputs.jsonl')),
  proof:summary.records,provider:'subscription-only Claude Code, Opus',splitAt:'whole conversation plan',
  reader:'none',writerView:'purpose, mandatory values and committed replies only',
  modelPredictions:0}
save(join(out,'protocol.json'),JSON.stringify(protocol,null,2)+'\n')
console.log(protocol)
