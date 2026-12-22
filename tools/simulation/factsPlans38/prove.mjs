import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open,apply,fresh,readerHash} from './executor.mjs'
import {data,menuPath,menu,ledger,hash,digest,save,writeRows,read,scenes,probes,lines} from './plans.mjs'

const round=process.argv[2]
assert(/^[a-z0-9]+$/.test(round))
assert.deepEqual(lines(join(data,'plans.jsonl')),scenes)
assert.deepEqual(lines(join(data,'probes.jsonl')),probes)
const setup=await open()
const records=[]
try{
  for(const plan of [...scenes,...probes]){
    let state=fresh()
    const row={id:plan.id??plan.name,steps:[]}
    records.push(row)
    for(const t of plan.turns??[plan]){
      const item={}
      row.steps.push(item)
      try{
        state=await apply(setup,state,t,null,item)
      }catch(e){
        item.error=e.message
        row.failed=true
        console.error(row.id,row.steps.length,e.message.slice(0,180))
        break
      }
    }
  }
}finally{await setup.close()}
const path=join(data,'proof-'+round+'.jsonl')
writeRows(path,records)
const info={round,readerHash,menu:hash(menuPath),plans:hash(join(data,'plans.jsonl')),records:hash(path),
  successful:records.filter(r=>!r.failed).length,failed:records.filter(r=>r.failed).map(r=>({id:r.id,error:r.steps.at(-1).error})),
  setConsumers:menu.operations.flatMap(t=>t.slots.some(s=>s.types.includes('frames.set'))?[t.op]:[])}
save(join(ledger,'proof-'+round+'.json'),JSON.stringify(info,null,2)+'\n')
console.log(info.successful,info.failed.length)
