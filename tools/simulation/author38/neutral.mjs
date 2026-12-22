// Instantiate each preassigned outcome without consulting the wording of a reply.
import {load} from '../backward31/core.mjs'
import {writeFileSync,readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const folder='subscription/neutralauthor39/'
const plans=new Map(load(folder+'plans.jsonl').map(t=>[t.id,t]))
const groups={neutral:[],refusal:[]}
for(const row of load(folder+'messages.jsonl')){
  if(row.error)continue
  const spec=plans.get(row.id)
  assert(spec&&spec.parent===row.parent)
  const kind=spec.intent==='refusal'?'refusal':'neutral'
  groups[kind].push({id:row.id,axis:spec.parent.split('-')[1],question:spec.question,say:row.say,origin:row.receipt})
}
for(const [k,rows] of Object.entries(groups)){
  const name=new URL('../../../runs/neutral39/'+k+'.jsonl',import.meta.url)
  const text=rows.map(t=>JSON.stringify(t)).join('\n')+'\n'
  if(existsSync(name))assert.equal(readFileSync(name,'utf8'),text)
  else writeFileSync(name,text,{flag:'wx'})
  console.log(k,rows.length,new Set(rows.map(t=>t.axis)).size)
}
