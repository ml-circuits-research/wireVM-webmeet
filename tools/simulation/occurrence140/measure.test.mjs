import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {capacity,scopes,lookups} from './measure.mjs'
import {summarize} from './tables.mjs'

const tokens=(...values)=>values.map(value=>({value}))

test('a repeated name can have one local counterpart in either order',()=>{
  const a=tokens('B','A'),b=tokens('B','C')
  assert.deepEqual(scopes([...a,...b],[[a],[b]],[['A','B'],['B','C']]),[
    {whole:'repeat',local:'destination'},{whole:'repeat',local:'source'}])
  assert.equal(scopes(a,[[a],[a]],[['A','B']])[0].local,'multiple')
  assert.equal(scopes(a,[],[['B','A']])[0].local,'source')
})

test('one name across a boundary is absent, nested labels overlap',()=>{
  const a=tokens('A','B','C')
  assert.equal(scopes(a,[],[['A B','B']])[0].local,'overlap')
  a[1].boundary=true
  assert.deepEqual(scopes(a,[],[['A B','C']]),[{whole:'absent',local:'separate'}])
})

test('reversals, re-pairing, identity replacements and extra edges are disjoint',()=>{
  const goals=[['A','B'],['C','D'],['E','F'],['G','H'],['I','J'],['K','L']]
  const actual=[['A','B'],['D','C'],['E','G'],['F','H'],['X','Y']]
  assert.deepEqual(capacity(goals,actual).counts,{needed:6,delivered:5,correct:1,
    flipGain:1,repairPairGain:2,replaceIdentityGain:1,additionalEdges:1})
  // One delivered pair cannot score two opposite requested arrows.
  assert.equal(capacity([['A','B'],['B','A']],[['B','A']]).counts.flipGain,0)
})

test('only two adjacent distinct successful lookups of original nodes count',()=>{
  const original=new Map([['a','A'],['b','B']])
  const find={type:'tool.draw-find'}
  const edge={type:'tool.draw-arrow',args:{from:'b',to:'a'}}
  const found=(position,id)=>({...find,position,status:'found',matches:[id]})
  const steps=[{calls:[find,find,edge,edge],interrupted:true,
    receipts:[found(1,'b'),found(2,'a'),{position:3,issue:'bad'},{position:4,status:'skipped'}]},
    {calls:[find,find,edge],receipts:[found(1,'a'),found(2,'a')]},
    {calls:[find,find],receipts:[found(1,'a'),found(2,'b')]},{calls:[edge]}]
  const {counts,events}=lookups(steps,original,[['A','B']])
  assert.deepEqual(events,[{part:0,position:3,lookup:'reverse',kept:true}])
  assert.equal(counts.reverseKept,1)
  assert.equal(counts.retries,1)
  assert.equal(counts.repeatedEnd,1)
  assert.equal(counts.arrowCalls,4)
})

test('the compact evidence reproduces all tables and main published counts',()=>{
  const read=path=>readFileSync(new URL('evidence/'+path,import.meta.url))
  const saved=JSON.parse(read('summary.json'))
  const raw=gunzipSync(read('rows.jsonl.gz'))
  assert.equal(createHash('sha256').update(raw).digest('hex'),saved.records.raw)
  const rows=raw.toString().trimEnd().split('\n').map(JSON.parse)
  assert.equal(new Set(rows.map(r=>r.id)).size,2307)
  const actual=summarize(rows)
  for(const key of Object.keys(actual))assert.deepEqual(actual[key],saved[key])
  const {existingMulti:x,newMulti:y}=actual.groups
  assert.deepEqual([x.assigned,x.observed,x.whole.repeat,x.B.counts.needed],[374,368,1200,1206])
  assert.deepEqual([x.B,x.I,x.C].map(a=>a.counts.correct),[728,471,949])
  const b=x.B.counts
  assert.deepEqual([b.afterTwo,b.orderKept,b.lookupReversed,b.reverseKept],[885,869,112,108])
  assert.deepEqual([b.flipGain,b.repairPairGain,b.replaceIdentityGain,b.additionalEdges],[71,6,78,323])
  assert.deepEqual([y.B.counts.needed,y.B.counts.blocked,y.C.counts.blocked],[1231,610,735])
  const result=p=>[p.edges,p.gained,p.lost]
  const {existingMulti:e,newMulti:n}=actual.paired
  assert.deepEqual(result(e.strata['nonunique->unique']),[564,219,18])
  assert.deepEqual(result(e.strata['unique->unique']),[484,9,5])
  assert.deepEqual(result(e.controls.equalDelivered),[203,29,4])
  assert.deepEqual(result(e.controls.equalCalls),[197,36,4])
  assert.deepEqual(result(e.controls.equalWithoutRetries),[200,25,11])
  assert.deepEqual(result(e.controls.moreCalls),[332,177,8])
  assert.deepEqual(result(e.controls.destinationFirst),[302,135,8])
  assert.deepEqual(result(n.strata['nonunique->unique']),[279,38,36])
  assert.deepEqual(result(n.controls.equalDelivered),[121,6,6])
})
