// Count only pre-existing developer-visible outcomes and training errata. No inference.
import {gunzipSync} from 'node:zlib'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {file,digest} from '../backward31/core.mjs'
import {repair} from './repair.mjs'
const root=new URL('../../../tests/lineage/simulation/',import.meta.url)
const json=p=>JSON.parse(readFileSync(p))
const rows=(file,sha)=>{
  const body=gunzipSync(readFileSync(file)).toString()
  assert.equal(digest(body),sha)
  return body.trimEnd().split('\n').map(JSON.parse)
}
const plans=new Set(rows(file('../mixed72/plans.jsonl.gz'),json(file('../mixed72/allocation.json')).sha256)
  .filter(p=>p.split==='train'&&p.profile.method==='infer').map(p=>p.id))
const writers={},add=(c,k)=>c[k]=(c[k]??0)+1
for(const writer of ['haiku','luna','opus','sol','sonnet','terra']){
  const path='../mixed72/train/'+writer
  const meta=json(file(path+'.json'))
  const data=rows(file(path+'.jsonl.gz'),meta.raw)
  const record=writers[writer]={raw:meta.raw,total:data.length,prefixes:{},infer:0,changed:0,all:0}
  for(const r of data){
    const say=repair(r.say)
    if(say!==r.say)record.all++
    if(!plans.has(r.parent))continue
    record.infer++
    if(say!==r.say){
      add(record.prefixes,r.say.slice(0,r.say.length-say.length))
      record.changed++
    }
  }
  assert.equal(record.infer,meta.counts.infer.n)
  console.log(writer,record.total,record.all,record.infer,record.changed)
}
const path=s=>new URL('lookup41/'+s,root)
const raw=readFileSync(path('transfer.jsonl'),'utf8')
assert.equal(digest(raw),'e4f28023454bf5f6435527a10807325562549fa71e97ec7e54d66d4026b5c170')
const cases=raw.trimEnd().split('\n').map(JSON.parse)
const triples={}
for(const name of ['plain72','prefix73']){
  const prefix='wireVSS-'+name+'-transfer'
  const check=json(path(prefix+'-binding.json'))
  const data=rows(path(prefix+'.jsonl.gz'),check.raw)
  const stats={wantedByPosition:[0,0,0],count:{},setButSwapped:0,unsatisfied:0,exact:0,matched:0}
  const selected=[]
  for(const [i,r] of cases.entries()){
    const run=data[i]
    assert.equal(run.id,r.id)
    if(r.goals.length!==3||r.goals.some(g=>g.action!=='colour'))continue
    const desired=r.goals.map(g=>['obj'+(g.target+1),'literal.'+g.value])
    const actual=run.base.calls.filter(c=>c.type==='tool.draw-set'&&c.args.property==='p.colour')
      .map(c=>[c.args.target,c.args.value])
    const hits=desired.map(([t,v])=>actual.some(([a,b])=>a===t&&b===v))
    assert.equal(new Set(desired.map(p=>p.join('/'))).size,3)
    add(stats.count,actual.length)
    for(const [j,h] of hits.entries())if(h){stats.wantedByPosition[j]++;stats.matched++}
    const complete=desired.every((_,j)=>j>1||digest(actual.map(p=>p[j]).sort())===digest(desired.map(p=>p[j]).sort()))
    if(complete&&!hits.every(Boolean))stats.setButSwapped++
    if(run.base.flags.pass)stats.exact++
    if(!hits.every(Boolean))stats.unsatisfied++
    selected.push({id:r.id,desired,actual,hits,complete,pass:run.base.flags.pass})
  }
  assert.equal(stats.matched,check.groups[3].matchedPairs)
  assert.equal(stats.setButSwapped,check.groups[3].permutedOnly)
  triples[name]={raw:check.raw,stats,selected}
  console.log(name,stats)
}
const out=new URL('coverage74/labels.json',root)
const result={writers,probe:digest(raw),triples}
if(!existsSync(out))writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'})
assert.deepEqual(json(out),result)
