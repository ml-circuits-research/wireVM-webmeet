// The visitor sees only typed descriptions, with no hidden IDs, syntax, or model answer.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {put,digest,mk,rng,shuffled} from '../backward31/core.mjs'
const dir=new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/composition60/',import.meta.url)
const raw=gunzipSync(readFileSync(new URL('plans.jsonl.gz',dir))).toString()
assert.equal(digest(raw),JSON.parse(readFileSync(new URL('coverage.json',dir))).sha256)
const train=raw.trimEnd().split('\n').map(JSON.parse).filter(r=>r.split==='train')
const campaign='composeauthor60',path='subscription/'+campaign+'/'
const system='Write varied English chat messages from people editing their diagram. Write one message per key. Include every change in order. Use each exact name with its case and punctuation intact. For arrow the first name is the source. Node creates a new node named by value. Rename replaces the old name with value. Keep the assigned colours, shapes and sizes. Give short practical motivations, speak casually, use different voices and vary the way you combine directions. Avoid mechanical lists, extra edits, greetings on every message, and references to hidden IDs or tools. Return only {"messages":[{"key":0,"say":"..."},...]} with every key once.'
const rows=shuffled(train,rng(campaign)),packets=[]
for(let i=0;i<rows.length;i+=100){
  const block=rows.slice(i,i+100)
  const tasks=block.map((r,key)=>({key,changes:r.intents.map(t=>({...t.intent,names:t.hints.map(h=>h.phrase)}))}))
  packets.push({i:packets.length,ids:block.map(r=>r.id),body:{system,messages:[{role:'user',content:JSON.stringify(tasks)}]}})
}
mk(path)
put(path+'inputs.jsonl',packets)
put(path+'allocation.json',[{campaign,source:digest(raw),inputs:digest(packets),n:rows.length,writers:['claude-code-opus','gpt-6.2-sol']}])
console.log(packets.length,rows.length)
