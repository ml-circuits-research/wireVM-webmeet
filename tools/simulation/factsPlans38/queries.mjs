// Reachability tests only. Never append a dummy response to an unusable typed result.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open,fresh,apply} from './executor.mjs'
import {scenes,probes,ledger,writeRows,menu} from './plans.mjs'

const setup=await open()
const log=[]
const group=scenes.find(t=>t.id==='nested-0')
const [first,second]=group.turns
const person=second.calls[0]
const name=person.args.value
try{
  let state=fresh()
  for(const t of [first,second]){
    const row={}
    state=await apply(setup,state,t,null,row)
    log.push({role:'prepare',...row})
  }
  for(const [index,q] of probes.slice(0,3).entries()){
    const calls=index===0?[{type:'tool.frame-inverse',args:{field:'field.name',value:name}}]:
      [person,{type:'tool.frame-related',args:{...q.calls[0].args,subject:{from:0,type:'dialog.subject'}}}]
    const row={role:q.name}
    try{await apply(setup,state,{calls},null,row)}
    catch(e){row.error=e.message}
    log.push(row)
  }
}finally{await setup.close()}
writeRows(join(ledger,'query-probes.jsonl'),log)
assert(!menu.operations.some(c=>c.slots.some(s=>s.types.includes('frames.set'))))
for(const row of log.slice(2)){
  console.log(row.role,row.observations.at(-1),row.error)
  assert.equal(row.observations.at(-1).type,'frames.set')
  assert.equal(row.error,'Use the query result before committing')
}
