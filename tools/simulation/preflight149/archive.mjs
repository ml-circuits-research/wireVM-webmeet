// Preserve every address, interval, flag, membership and comparison. Leave
// the text, world snapshots and prior visitor exchanges in their own packs.
import assert from 'node:assert/strict'
import {readFileSync,mkdirSync} from 'node:fs'
import {open,read,sha,digest,line,save,tape,archive,panelSha,sampleSha,here} from './evidence.mjs'

const {base,panel}=open(process.argv[2])
const folder=here+'../../../tests/lineage/simulation/preflight149/'
mkdirSync(folder,{recursive:true})
const files={}
function copy(name,hash){
  const bytes=read(base+name,hash)
  files[name]=save(folder+name,bytes)
  return bytes
}
const report=JSON.parse(copy('report.json','d23802c3d138a69dd25586cd7926de1130abac8777a84742b21bcae8f2f04940'))
assert.equal(report.panel,panelSha)
assert.equal(report.sample,sampleSha)
const sample=JSON.parse(copy('sample.json',sampleSha))
const live=JSON.parse(copy('live.json',report.live))
assert.equal(live.panel,panelSha)
copy('panel.json',panelSha)
copy('rows.jsonl.gz',report.data.compressed)
const results=tape(folder+'rows.jsonl.gz',report.data,panel.size)
const legacy=JSON.parse(copy('legacy.json',process.argv[3]))
assert.equal(legacy.panel,panelSha)
assert.equal(legacy.live,report.live)
assert.equal(legacy.sample,sampleSha)
assert.equal(legacy.all.errors,0)
copy('legacy.jsonl.gz',legacy.rows.compressed)
const reruns=tape(folder+'legacy.jsonl.gz',legacy.rows,legacy.all.rows)
assert.deepEqual(reruns.map(r=>r.rank),sample.rows.filter(r=>r.restore).map(r=>r.rank))
for(const pins of [sample.code,panel.code,live.code,report.code,legacy.scripts])
  for(const [f,h] of Object.entries(pins))read(here+f,h)
const refs=tape(base+'expected.jsonl.gz',panel.expected,panel.size)
const observations=tape(base+'live.jsonl.gz',live.rows,panel.size)
function redact(order){
  return order?.map(({value,...rest})=>{
    assert(Object.keys(rest).every(k=>['first','last','wires','symbol','literal','boundary'].includes(k)))
    return {...rest,valueSha:sha(value)}
  })??null
}
const pairs=sample.rows.map((row,i)=>{
  const train=refs[i],seen=observations[i]
  assert(row.rank===train.rank&&train.rank===seen.rank&&seen.rank===results[i].rank)
  assert.equal(train.text,seen.text)
  assert.equal(sha(train.syntax),results[i].reference.syntax)
  assert.equal(digest(seen.order),seen.orderBytes)
  return {rank:row.rank,training:{...train,syntax:sha(train.syntax),order:redact(train.order)},
    browser:{...seen,order:redact(seen.order)}}
})
const evidence=archive(folder+'evidence.jsonl.gz',pairs)
files['evidence.jsonl.gz']=evidence.compressed
for(const f of ['jobs.json','legacy.jobs.json'])files[f]=sha(readFileSync(folder+f))
const meta={files,evidence,rows:pairs.length,archiver:sha(readFileSync(here+'archive.mjs'))}
console.log(save(folder+'archive.json',line(meta)),evidence.bytes)
