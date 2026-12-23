// Export predicted boundaries independently of any tool choices. No gold
// segment or reference board is passed to the projection.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {sentences} from '../../../models/common/training/translate.mjs'
import {boundaryStudy} from './study.mjs'

const root=new URL('../../../../nlu-demo/benchmarks/webmeet/results/context/decomposition90/reader/',import.meta.url)
const dest=new URL('../../../tests/lineage/simulation/span99/cuts/',import.meta.url)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const save=(file,bytes)=>{
  const path=new URL(file,dest)
  if(existsSync(path))assert.equal(sha(readFileSync(path)),sha(bytes))
  else writeFileSync(path,bytes,{flag:'wx'})
  return sha(bytes)
}
const study={}
for(const features of ['full','structural'])for(const mode of ['tight','shared']){
  study[features+'-'+mode]=boundaryStudy({mode,features})
}
const sources={},log=[],stats={}
for(const suite of ['independent','dependent','controls']){
  const h=JSON.parse(readFileSync(new URL(suite+'.json',root)))
  const bytes=gunzipSync(readFileSync(new URL(suite+'.jsonl.gz',root)))
  assert.equal(h.raw,sha(bytes))
  sources[suite]={reader:h.reader,source:h.raw}
  const rows=bytes.toString().trimEnd().split('\n').map(s=>JSON.parse(s))
  assert.equal(rows.length,h.messages)
  for(const {id,whole:{syntax,sourceOrder}} of rows){
    const results={}
    for(const [arm,{project}] of Object.entries(study)){
      const {boundary,cuts,accepted,spans,decisions,effectiveCuts,reason}=project(sentences(syntax,sourceOrder))
      results[arm]={boundary,cuts,accepted,spans,decisions,effectiveCuts,reason}
      assert.deepEqual(cuts,results[arm.split('-')[0]+'-tight'].cuts)
      const all=stats[arm]??={}
      const t=all[suite]??={n:0,ran:0,proposed:0,blocked:0,split:0,parts:0,copied:0,reasons:{}}
      t.n++
      if(boundary.ran)t.ran++
      if(cuts.length)t.proposed++
      if(!accepted){
        t.blocked++
        t.reasons[reason]=(t.reasons[reason]??0)+1
      }
      if(effectiveCuts.length)t.split++
      t.parts+=1+effectiveCuts.length
      t.copied+=spans.reduce((n,s)=>n+s.support.length,0)
    }
    log.push({suite,id,results})
  }
}
mkdirSync(dest,{recursive:true})
const raw=log.map(row=>JSON.stringify(row)+'\n').join('')
const summary={sources,method:sha(readFileSync(import.meta.filename)),
  pins:Object.fromEntries(Object.entries(study).map(([arm,{pins}])=>[arm,pins])),
  messages:log.length,stats,raw:sha(raw),compressed:save('readings.jsonl.gz',gzipSync(raw,{level:9}))}
save('summary.json',JSON.stringify(summary,null,2)+'\n')
console.log(JSON.stringify(stats,null,2))
