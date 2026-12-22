import assert from 'node:assert/strict'
import {readFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {data,ledger,read,hash,digest,save} from './plans.mjs'

const folder=join(ledger,'../../../../runs/factsPlans38')
mkdirSync(folder,{recursive:true})
const source=join(data,'accepted.jsonl.gz')
const manifest=read(join(data,'manifest.json'))
assert.equal(hash(source),manifest.files['accepted.jsonl.gz'])
const bytes=gunzipSync(readFileSync(source))
const rows=bytes.toString().trimEnd().split('\n').map(JSON.parse)
assert.equal(rows.length,manifest.splits.train.turns)
assert.equal(rows.length,new Set(rows.map(r=>r.id)).size)
const known=new Map()
for(const row of rows){
  assert.equal(row.split,'train')
  assert.notEqual(row.plan,manifest.developmentPlan)
  assert(row.writer&&row.parent&&row.calls.length&&row.say&&row.syntax&&row.reply&&row.replySyntax)
  assert.equal(row.history.length,row.turn)
  assert.equal(row.context.condition,'input4')
  for(const [i,past] of row.history.entries()){
    const prior=known.get(past.id)
    assert(prior&&prior.parent===row.parent&&prior.turn===i)
    for(const [k,v] of Object.entries(past))assert.deepEqual(prior[k],v)
  }
  known.set(row.id,row)
}
save(join(folder,'scene.jsonl'),bytes)
console.log('train only',rows.length,new Set(rows.map(r=>r.parent)).size,digest(bytes))
