// Post hoc development breakdown. Read the frozen worker receipts only.
// No projector, model, reader, scene or grading function is run here.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'

const archive=new URL('../../../../nlu-demo/benchmarks/webmeet/results/context/decomposition90/order74/',import.meta.url)
const read=(file,base=archive)=>readFileSync(new URL(file,base))
const sha=data=>createHash('sha256').update(data).digest('hex')
function input(stem,base){
  const meta=JSON.parse(read(stem+'.json',base))
  const raw=gunzipSync(read(stem+'.jsonl.gz',base))
  assert.equal(meta.raw,sha(raw))
  const rows=raw.toString().trimEnd().split('\n').map(JSON.parse)
  assert.equal(new Set(rows.map(t=>t.id)).size,rows.length)
  return {meta,rows}
}
const structure=input('overlap-2026-12-22',import.meta.url)
const sources={structural:structure.meta.raw},observations=[]
for(const suite of ['independent','dependent','controls']){
  const a=input('components/'+suite),b=input('shared93/'+suite)
  assert.equal(a.meta.variant,'components')
  assert.equal(b.meta.variant,'shared93')
  assert.equal(b.meta.mode,'wireVSS')
  assert.deepEqual(b.meta.projector,{base:'shared'})
  assert.equal(b.meta.sources['tools/simulation/shared93/project.mjs'],structure.meta.sources.projection)
  assert.equal(a.meta.sources['models/common/circuits.mjs'],structure.meta.sources.base)
  assert.equal(a.meta.runner,b.meta.assembly)
  for(const key of ['stage','suite','weights','cases','readings','reader','rules','grader']){
    assert.deepEqual(a.meta[key],b.meta[key])
  }
  for(const key of ['cases','readings','reader','weights','rules','grader']){
    assert.deepEqual(a.meta[key],structure.meta.sources.author[suite][key])
  }
  sources[suite]={weights:a.meta.weights,components:a.meta.raw,shared93:b.meta.raw}
  const members=structure.rows.filter(t=>t.suite===suite)
  assert.equal(a.rows.length,members.length)
  assert.equal(b.rows.length,members.length)
  for(const [i,item] of members.entries()){
    const left=a.rows[i],right=b.rows[i]
    assert.equal(item.id,left.id)
    assert.equal(item.id,right.id)
    assert.equal(left.hits.length,right.hits.length)
    const n=item.recovered.length
    const group=!item.additions.length?(item.copies?'contextOnly':'unchanged'):
      n===item.additions.length?'allNewCutsMatched':n?'mixedMatches':'noNewCutMatched'
    if(group==='unchanged'){
      for(const k of ['hits','success','unexpected','invoked','clean'])assert.deepEqual(left[k],right[k])
      assert.deepEqual(left.steps.map(s=>s.calls),right.steps.map(s=>s.calls))
    }
    observations.push({id:item.id,suite,group,left,right,projected:item.units.length})
  }
}
const sum=(rows,f)=>rows.reduce((a,r)=>a+Number(f(r)),0)
function pair(rows,measure){
  const before=sum(rows,t=>measure(t.left)),after=sum(rows,t=>measure(t.right))
  return {before,after,delta:after-before}
}
function results(rows){
  return {
    messages:rows.length,requested:sum(rows,r=>r.left.hits.length),
    cleanExact:pair(rows,t=>t.success),effects:pair(rows,t=>t.hits.filter(Boolean).length),
    extra:pair(rows,t=>!!t.unexpected.length),
    gained:sum(rows,r=>r.left.hits.filter((ok,i)=>!ok&&r.right.hits[i]).length),
    lost:sum(rows,r=>r.left.hits.filter((ok,i)=>ok&&!r.right.hits[i]).length),
    cleanExactGained:rows.filter(r=>!r.left.success&&r.right.success).map(r=>r.id),
    cleanExactLost:rows.filter(r=>r.left.success&&!r.right.success).map(r=>r.id)}
}
const grouped=key=>Object.fromEntries([...new Set(observations.map(t=>t[key]))].map(value=>
  [value,results(observations.filter(t=>t[key]===value))]))
const short=observations.filter(t=>t.projected!==t.right.steps.length)
  .map(t=>({id:t.id,projected:t.projected,reported:t.right.steps.length,failure:t.right.failure}))
console.log(JSON.stringify({scope:'Visible, retrospective development analysis',sources,
  all:results(observations),suites:grouped('suite'),groups:grouped('group'),short},null,2))
