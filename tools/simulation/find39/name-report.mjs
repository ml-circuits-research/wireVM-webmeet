// Offline audit of the final matched streams. No request wording is interpreted.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {digest,literal} from '../backward31/core.mjs'
import {lines,publish} from '../drawPlans38/pool.mjs'
const out=new URL('../../../runs/find39/',import.meta.url)
const audit=new URL('../../../tests/lineage/simulation/find39/',import.meta.url)
const read=p=>JSON.parse(readFileSync(new URL(p,audit),'utf8'))
const arrow=read('arrow-replay.json'),sources={},groups={},references={},ids=new Set()
function count(k,r){
  const g=groups[k]??={rows:0,eligible:0,all:0,unchangedOnFailure:0,changedFromArrows:0,queries:0,failures:{}}
  g.rows++
  g.queries+=r.hits.length
  if(r.changed)g.changedFromArrows++
  if(!r.references.length)return
  g.eligible++
  if(r.failure){
    assert(!r.changed)
    g.unchangedOnFailure++
    g.failures[r.failure]=(g.failures[r.failure]??0)+1
  }else{
    assert.equal(r.references.length,r.hits.length)
    g.all++
  }
}
function query(k,ref,hits){
  const g=references[k]??={assigned:0,whole:0,allPartsOnly:0,somePartsOnly:0,none:0,passedWhole:0,passedPartial:0}
  g.assigned++
  if(ref.whole)g.whole++
  else if(ref.parts.every(Boolean))g.allPartsOnly++
  else if(ref.parts.some(Boolean))g.somePartsOnly++
  else g.none++
  const matches=hits.filter(h=>h.objects[0]===ref.id)
  if(matches.some(h=>h.query===ref.query))g.passedWhole++
  if(ref.parts.length>1&&matches.some(h=>ref.value.split(' ').some(word=>h.query===literal(word))))g.passedPartial++
}
for(const study of ['balanced','fresh']){
  const m=sources[study]=read('name-'+study+'.json')
  assert.equal(m.sha,arrow.sources[study].sha)
  assert.equal(m.controlSha,arrow.sources[study].output)
  const records=gunzipSync(readFileSync(new URL(m.ledger,audit))).toString()
  assert.equal(digest(records),m.raw)
  const logs=lines(records),data=readFileSync(new URL(m.path,out),'utf8')
  assert.equal(digest(data),m.output)
  const rows=lines(data)
  assert.equal(digest(rows.map(r=>[r.id,r.parent])),m.order)
  assert.equal(logs.length,m.total)
  assert.equal(rows.length,m.total)
  // Legacy boards serialize connector keys before coordinates. The executor
  // appends those keys. Require the exact two byte sequences from an
  // independent replay which also checks full object equality on every row.
  const check=read('name-check-'+study+'.json')
  const pairs=logs.map((r,i)=>[r.id,r.after,digest(rows[i].after)])
  assert.equal(check.hash,digest(pairs))
  assert.equal(check.output,m.output)
  assert.equal(check.ledger,m.raw)
  assert.equal(check.different,pairs.filter(([,a,b])=>a!==b).length)
  m.check=check
  for(const [i,r] of logs.entries()){
    const row=rows[i]
    assert.equal(row.id,r.id)
    assert.equal(row.parent,r.parent)
    assert(!ids.has(r.id))
    ids.add(r.id)
    assert.equal(row.split,'train')
    assert(r.stop!=null)
    assert.deepEqual(row.calls.filter(c=>c.type==='tool.draw-find').map(c=>c.args.query),r.hits.map(h=>h.query))
    for(const h of r.hits){
      assert.equal(h.status,'found')
      assert.equal(h.objects.length,1)
      assert(r.references.some(ref=>ref.query===h.query&&ref.id===h.objects[0]&&ref.whole))
    }
    for(const k of ['all',study,r.kind,r.kind+'/'+r.how,study+'/'+r.kind+'/'+r.how])count(k,r)
    for(const ref of r.references){
      for(const key of ['all',ref.how,ref.how+'/'+ref.parts.length,r.kind+'/'+ref.how+'/'+ref.parts.length,
        ref.slot+'/'+ref.how+'/'+ref.parts.length])query(key,ref,r.hits)
    }
  }
}
assert.equal(ids.size,5504)
assert.equal(references.all.passedWhole,groups.all.queries)
assert.equal(references.all.passedPartial,0)
const result={menu:arrow.menu,sources,groups,references}
publish('name-replay.json',JSON.stringify(result,null,2)+'\n',audit)
console.log({sources,all:groups.all,name:references.name,multiword:references['name/2']})
