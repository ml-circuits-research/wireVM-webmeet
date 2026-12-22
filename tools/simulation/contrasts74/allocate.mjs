// Partition once before dispatch. The only human-readable material here is the author brief.
import {readFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {file,load,mk,put,digest,shuffled,rng} from '../backward31/core.mjs'
import {validateAssignments} from './dispatch.mjs'

const folder='../contrasts74/'
const [info]=[JSON.parse(readFileSync(file(folder+'allocation.json')))]
const body=gunzipSync(readFileSync(file(folder+'plans.jsonl.gz'))).toString()
assert.equal(digest(body),info.sha256)
const rows=shuffled(body.trimEnd().split('\n').map(JSON.parse),rng('contrast74-mix'))
assert.equal(rows.length,info.count)
const system=`Write authentic English user messages to a chat assistant that edits a diagram. Each key is a separate visitor. Each turn is ONE user message and lists all its goals in order. Write the turns of a conversation in a single say field separated by |||. Never write the assistant's part. Do not join conversations. Give every key exactly one entry, in order, in JSON {"messages":[{"key":0,"say":"..."}]}.
Use the exact spellings of the object references and values. They are the user's way of identifying things. Never replace a position, colour description or pronoun with a name. A node goal creates a new node named by the value. Changes apply to the targets shown. An arrow goes FROM the first listed reference TO the second. A remark mentions the node without asking or implying a change. Inspect is a question only about the specified node, on the topic in first. Count asks about the whole board, use the supplied singular noun literally (for instance ask for a count or total). Follow-ups name a different item if explicitly given. For pronouns, keep the exact pronoun as supplied. For an empty board, make one coherent description that implies all the listed changes, avoiding needless repetitions of names. For independent tasks keep their order. The writing hint concerns only the phrasing. It never adds an action.
Make the wording reflect a real situation. Vary register, vocabulary, punctuation, length and sentence structure substantially across keys. Mix concise commands, requests, hesitations, informal messages, notes to colleagues and occasional specific everyday background. Avoid repeated introductions, a machine-like list of imperatives, decorative padding, commentary on your work or jargon about tools. Let the visitor be economical. Aim for 3 to 38 words per message. Only the supplied changes, no other actions. Preserve case in all names, including new names. Return just the JSON object.`
function brief(p,key){
  assert.equal(p.key,digest([p.scene,p.trail.map(r=>r.calls)]))
  const turns=p.trail.map(t=>t.intents.map(({intent,hints})=>[intent.action,...hints.map(h=>h.phrase),...intent.value?[intent.value]:[]]))
  return {key,turns,hint:p.guide}
}
const campaign='opuscontrast74'
const packets=[]
const index=[]
for(let i=0;i<rows.length;i+=100){
  const section=rows.slice(i,i+100)
  const messages=[{role:'user',content:JSON.stringify(section.map(brief))}]
  const ids=section.map(r=>r.id)
  for(const p of section)index.push({campaign,id:p.id,key:p.key})
  packets.push({i:packets.length,ids,body:{system,messages}})
}
assert.equal(validateAssignments({[campaign]:packets},index),info.count)
const write=(key,list)=>{
  if(!existsSync(file(key)))put(key,list)
  assert.deepEqual(load(key),list)
}
const dest='subscription/'+campaign+'/'
mk(dest)
write(folder+'assignments.jsonl',index)
write(dest+'inputs.jsonl',packets)
write(dest+'allocation.json',[{campaign,writer:'opus',split:'train',inputs:digest(packets),plans:info.sha256,index:digest(index),n:rows.length}])
console.log(campaign,packets.length,packets.at(-1).ids.length,rows.length,digest(index))
