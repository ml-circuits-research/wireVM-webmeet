// The final ledger contains training admissions only. Every discarded attempt
// remains in the original author and reader receipt, variant and replay files.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {load,file,digest} from '../backward31/core.mjs'
import {plans,planHash,byPlan,first,folder,save,receipts,styles} from './common.mjs'

const count=(table,key,n=1)=>table[key]=(table[key]??0)+n
const all=[],admitted=[],cost=[],intents={},roles={},modes={},errors={}
const firstFailed=load(first+'verification.jsonl').filter(r=>!r.accepted)
const rounds=firstFailed.length?[36,37]:[36]
for(const round of rounds){
  const root=folder('writer',round)
  for(const stage of ['writer','reader']){
    const path=folder(stage,round)
    const [lock]=load(path+'freeze.json')
    assert.equal(lock.planHash,planHash)
    const items=load(path+'inputs.jsonl')
    assert.equal(lock.packets,digest(items))
    const outputs=receipts(stage,round)
    assert.equal(outputs.size,items.reduce((s,q)=>s+q.ids.length,0))
    const models={},tokens={}
    let ok=0
    for(const {i} of items){
      const [record]=load(path+'part-'+i+'.jsonl')
      count(models,record.model??'unreported')
      if(!record.error)ok++
      for(const k of ['input_tokens','output_tokens','cache_read_input_tokens','cache_creation_input_tokens'])
        if(Number.isInteger(record.usage?.[k]))count(tokens,k,record.usage[k])
    }
    cost.push({round,stage,models,tokens,packets:items.length,ok,items:outputs.size})
  }
  const variants=load(root+'variants.jsonl')
  const reports=load(root+'verification.jsonl')
  const approved=existsSync(file(root+'admitted.jsonl'))?load(root+'admitted.jsonl'):[]
  const index=new Map(approved.map(t=>[t.id,t]))
  assert.equal(reports.length,variants.length)
  assert.equal(index.size,approved.length)
  for(const [j,r] of reports.entries()){
    const v=variants[j]
    assert.equal(v.id,r.id)
    assert.equal(v.parent,r.parent)
    assert.equal(v.requestedStyle,r.requestedStyle)
    assert.equal(r.accepted,index.has(r.id))
    if(round===37)assert(firstFailed.some(f=>f.parent===r.parent&&f.requestedStyle===r.requestedStyle))
    all.push(r)
    if(!r.accepted){
      count(errors,r.stage)
      continue
    }
    const q=index.get(r.id),plan=byPlan.get(q.parent)
    assert.equal(digest(q),r.record)
    assert.equal(q.split,'train')
    assert.equal(q.say,v.say)
    assert.equal(r.normalized,digest(q.say.trim().replace(/\s+/gu,' ').toLowerCase()))
    assert.equal(r.syntax,digest(q.syntax))
    assert.deepEqual(q.scene,plan.scene)
    assert.deepEqual(q.after,plan.goal)
    assert.deepEqual(q.calls,plan.calls)
    assert.equal(q.targets.length,plan.calls.length+1)
    assert(q.reply&&q.replySyntax&&q.targets.at(-1)[1]===0)
    assert(r.sameEdits&&r.visible&&(!r.ordered||r.identicalOrder))
    const refs=q.readerReferences.flat()
    const manner=[...new Set(refs)].sort().join('+')
    count(intents[q.requestedStyle]??={},manner)
    for(const [i,c] of r.blindCalls.entries()){
      const key=[c.type,c.args.property??c.args.direction??''].join('/').replace(/\/$/,'')
      for(const [k,how] of r.references[i].entries()){
        count(roles[key+'#'+k]??={},how)
      }
    }
    count(modes,plan.calls.length===1?'single':'pair')
    admitted.push(q)
  }
}
assert.equal(new Set(all.map(q=>q.id)).size,all.length)
const fingerprints=all.filter(q=>q.accepted).map(q=>q.normalized)
assert.equal(new Set(fingerprints).size,admitted.length)
const grouped=plans.map(p=>{
  const attempts=all.filter(r=>r.parent===p.id),success=attempts.filter(r=>r.accepted)
  assert.equal(attempts.filter(r=>r.id.includes('-r36-')).length,5)
  assert.equal(new Set(success.map(q=>q.requestedStyle)).size,success.length)
  assert(attempts.length<=10&&success.length<=5)
  return {parent:p.id,split:'train',steps:p.indexes,attempts:attempts.map(q=>q.id),accepted:success.map(q=>q.id),
    missing:styles.filter(s=>!success.some(q=>q.requestedStyle===s))}
})
const lengths={}
for(const q of grouped)count(lengths,q.accepted.length)
const byId=new Map(admitted.map(r=>[r.id,r]))
const ordered=grouped.flatMap(p=>p.accepted.map(id=>byId.get(id)))
assert.equal(ordered.length,admitted.length)
const result={planHash,groups:grouped.length,attempted:all.length,accepted:ordered.length,
  rejected:all.length-ordered.length,errors,admissionsByPlan:lengths,admittedOperations:modes,
  alternativeOrders:ordered.filter(r=>!r.readerOrderMatches).length,byRequestedStyle:intents,
  readerCuesByOperationAndArgument:roles,usage:cost,orderedRecords:digest(ordered)}
save(first+'groups.jsonl',grouped)
save(first+'accepted.jsonl',ordered)
save(first+'report.json',[result])
console.log(result)
