import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'

const bytes=path=>readFileSync(new URL(path,import.meta.url))
const read=path=>JSON.parse(bytes(path))
const sha=data=>createHash('sha256').update(data).digest('hex')
const original=read('before.json')
const verified=read('receipts.json')
const schedule=read('schedule.json')

test('all original training packs have one disposition and every installed drawing and profiling operation still occurs',()=>{
  assert.deepEqual(Object.keys(schedule.ledger),Object.keys(original))
  const stages=new Set()
  let retained=0,omitted=0,added=0
  for(const [key,r] of Object.entries(schedule.ledger)){
    const rejected=Object.values(r.omitted??{}).reduce((x,y)=>x+y,0)
    assert.equal(r.retained+rejected,original[key].rows,key)
    retained+=r.retained
    omitted+=rejected
    added+=r.added
    if(!r.retained)continue
    assert(!stages.has(r.selected))
    stages.add(r.selected)
    assert.equal(schedule.sources[r.selected].rows,r.retained)
    if(r.selected===key){
      assert.equal(original[key].trace,schedule.sources[key].trace)
      if(original[key].references)assert.equal(verified[key].arguments,r.bound)
    }else assert(!schedule.sources[key])
  }
  assert.equal(stages.size,Object.keys(schedule.sources).length)
  assert.equal(schedule.rows,retained)
  assert.equal(schedule.counts.omitted,omitted)
  assert.equal(schedule.counts.added,added)
  const menu=read('../product38/menu.json')
  for(const {op} of menu.operations)if(/^tool\.(draw|profile)-/.test(op))assert(schedule.operations[op]>0,op)
})

test('all retained pre-existing object slots have a distinct earlier search receipt',()=>{
  let count=0
  for(const [key,item] of Object.entries(schedule.ledger)){
    if(verified[key]){count+=verified[key].arguments??0;continue}
    if(!original[key].references)continue
    const [section,name]=item.selected.split('/')
    const data=gunzipSync(bytes((section==='bound54'?'bound/':'nominal/')+name+'.jsonl.gz'))
    assert.equal(sha(data),item.audit)
    const rows=data.toString().trimEnd().split('\n').map(JSON.parse)
    assert.equal(rows.length,item.rows)
    let kept=0,bound=0
    for(const [i,r] of rows.entries()){
      assert.equal(r.i,i)
      if(r.reason){assert(r.refs>0);continue}
      kept++
      if(!r.refs)continue
      assert.equal(sha(JSON.stringify(r.plan)),r.labels)
      assert.equal(r.refs,r.bindings.length)
      assert.equal(new Set(r.bindings.map(b=>b.lookup)).size,r.refs)
      for(const b of r.bindings){
        const f=r.plan[b.lookup]
        assert.equal(f.type,'tool.draw-find')
        assert.equal(f.args.query,b.query)
        assert(r.plan.slice(b.lookup+1).some(c=>c.args[b.role]===b.id))
        bound++
      }
    }
    assert.equal(kept,item.retained,key)
    assert.equal(bound,item.bound,key)
    count+=bound
  }
  assert.equal(count,schedule.counts.bound)
})
