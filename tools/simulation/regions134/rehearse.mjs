// Exercise only the paired counting on a disjoint, already visible panel.
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {sha,hash,json} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/networks115/io.mjs'
import {classify} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/tolerance93/classify.mjs'
import {summarize,groupBy} from './paired.mjs'
import {paths100,bench,results,write,table,scriptHashes} from './files.mjs'

const [dest,...extra]=process.argv.slice(2)
assert(!extra.length,'Usage: node rehearse.mjs [NEW_DIRECTORY]')
const variants={B:'boundary92',I:'intact',C:'components'}
const sources={},proof={},code=scriptHashes('rehearse.mjs')
const archive=url=>{const b=gunzipSync(readFileSync(url))
  return {digest:sha(b),records:b.toString().trimEnd().split('\n').map(JSON.parse)}}
const cases=new Map(),commonHeaders={},commonSources={}
for(const [symbol,variant] of Object.entries(variants)){
  const file=s=>new URL('tolerance93/paths100/'+variant+s,results)
  const meta=json(file('.json')),saved=archive(file('.jsonl.gz'))
  assert.equal(meta.stage,'paths100')
  assert.equal(meta.variant,variant)
  assert.equal(meta.code,hash(new URL('tolerance93/classify.mjs',bench)))
  assert.equal(meta.raw,saved.digest)
  assert.equal(saved.records.length,300)
  sources[symbol]={variant,header:hash(file('.json')),raw:saved.digest,rules:meta.rules,classifier:meta.code}
  const panels=proof[symbol]={}
  let offset=0
  for(const panel of ['independent','dependent','controls']){
    const url=s=>new URL('decomposition90/paths100/'+variant+'/'+panel+s,results)
    const h=json(url('.json')),d=archive(url('.jsonl.gz'))
    assert.equal(h.variant,variant)
    assert.equal(h.weights,paths100)
    assert.equal(h.readerOrRuntimeFailures,0)
    assert.equal(h.uninvoked,0)
    assert.equal(h.raw,d.digest)
    assert.equal(d.records.length,100)
    assert.deepEqual(meta.inputs[panel],{cases:h.cases,raw:h.raw,weights:h.weights})
    const {cases:fixture,reader,readings,rules,grader}=h
    assert.deepEqual(rules,['arrow','name','property','size'])
    const controls={fixture,reader,readings,rules,grader,assembly:h.assembly??h.runner}
    commonHeaders[panel]??=controls
    assert.deepEqual(commonHeaders[panel],controls)
    for(const [path,digest] of Object.entries(h.sources)){
      commonSources[path]??=digest
      assert.equal(commonSources[path],digest)
    }
    panels[panel]={header:hash(url('.json')),payload:d.digest,runner:h.runner,files:Object.keys(h.sources)}
    for(const x of d.records){
      const r=saved.records[offset++]
      assert.deepEqual(classify(x),r)
      const {id,before,expected,effects}=x
      const common={id,panel,before,expected,effects}
      if(!cases.has(id))cases.set(id,{common,row:{id,panel,edits:effects.length}})
      const target=cases.get(id)
      assert.deepEqual(target.common,common)
      assert(!target.row[symbol])
      target.row[symbol]={observed:true,execution:r.execution,exact:r.exact,
        acceptable:['exact','slip'].includes(r.outcome),unasked:r.outcome==='unasked',lost:!!r.deleted.length}
    }
  }
  assert.equal(offset,300)
}
assert.equal(cases.size,300)
const rows=[...cases.values()].map(v=>v.row)
const groups=groupBy(rows,r=>['all',r.edits?'edit':'remark',r.panel,'edits/'+r.edits])
const options={flags:['execution','exact','acceptable','unasked','lost'],key:'execution',
  harms:['unasked','lost'],otherBounds:['exact','acceptable']}
const tables=Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,summarize(v,options)]))
const report=['# Rehearsal on tolerance93','',
  'The paths100 editor used the same four parameter rules without lookup across all three choices.',
  'B uses boundary92. I and C share an earlier runner. All recorded common sources match.',
  'This exercise uses its own visible cases and grades. It is separate from networks115.','',
  table(['Group','N','B execution','I','C','Any execution','None','B to I gains / losses','B to C gains / losses',
    'B unasked','I','C','Unasked in all'],Object.entries(tables).map(([key,v])=>{
    const h=v.hindsight.execution,u=v.hindsight.unasked
    const display=p=>{const d=v.paired[p].outcome.execution
      return d.rightOnly+' / '+d.leftOnly}
    return [key,v.assigned,...Object.values(h.wins),h.any,h.none,display('BI'),display('BC'),
      ...Object.values(u.wins),u.all]
  })),'','Execution uses the original exact and clean result. Any counts entire already observed outputs in hindsight.',
  'No learned selector ran. The unasked minimum is a separate hindsight calculation.',''].join('\n')
write(dest,{study:'regions134-rehearsal',weights:paths100,code,sources,proof,commonHeaders,commonSources,tables},rows,report)
