import assert from 'node:assert/strict'
import test from 'node:test'
import {hasher} from '../../../models/common/encoder.mjs'
import {handle} from '../../../wireVMTools/common/wires.mjs'
import {align} from '../spans132/align.mjs'
import {binary} from './binary.mjs'
import {compare} from './compare.mjs'
import {digest,line,sha} from './evidence.mjs'

test('little-endian occurrence includes ordinal, offsets, words, and float data',()=>{
  const entry={index:0,a:1,b:3,words:[256,...Array(7).fill(0)],x:[.5,...Array(39).fill(0)]}
  const d={links:[],aliases:[[700,0]],history:[Array(16).fill(1)]}
  const p=[{id:800,tokens:entry.words,x:Array(64).fill(.5)}]
  const actual=binary([entry],new Map([[800,0]]),d,p)
  const b=Buffer.alloc(188)
  b[4]=1
  b[8]=3
  b[13]=1
  b[31]=63
  assert.deepEqual(actual.occurrences,[188,sha(b)])
  assert.deepEqual(actual.addr,[2,sha(Buffer.from([32,3]))])
  assert.deepEqual(actual.edgeAddress,[4,sha(Buffer.from([32,3,0,0]))])
  assert.deepEqual(actual.alias,[8,sha(Buffer.from([188,2,0,0,0,0,0,0]))])
  assert.equal(actual.static[0],192)
  assert.equal(actual.prefix[0],64)
})

function frame(values,offset=0){
  const pair=hasher(16384)
  const order=values.map(value=>({value}))
  const offered=[...new Set(values)].map((v,i)=>[240+offset+i,...pair('value',v).slice(1)])
  const coordinates=align(16384,{order,keys:offered}).data
  return {ids:[...new Set(values)].map(v=>sha('literal.'+handle(v))),offered,complete:true,
    start:'a',context:{turns:[]},fingerprint:'b',coordinates,coordinateBytes:sha(line(coordinates)),order}
}
function record(whole,isolated){
  const base=frame(['A','B','A'])
  const s={rank:'x',features:{},pairs:[[240,241]]}
  const ref={...base,rank:'x',syntax:'s',bins:16384,priorStart:'a'}
  const l={rank:'x',prior:[],whole,syntax:sha('s'),order:whole.order,orderBytes:digest(whole.order),
    parts:isolated?.length??1,isolated}
  return compare(s,ref,l)
}

test('unchanged spelling at a different address fails physical identity',()=>{
  const r=record(frame(['A','B','A'],2))
  assert.equal(r.checks.readerWithTrainingKeys,true)
  assert.equal(r.checks.sameValueOrder,true)
  assert.equal(r.checks.offered,false)
  assert.equal(r.checks.alignedHandleIds,false)
  assert.equal(r.checks.coordinates,false)
  assert.equal(r.n.moved,2)
  assert.equal(r.n.sameIntervals,2)
})
test('a lost repeat cannot pass on the first mention alone',()=>{
  const r=record(frame(['A','B']))
  assert.equal(r.checks.offered,true)
  assert.equal(r.checks.coordinates,false)
  assert.equal(r.n.expectedRepeats,1)
  assert.equal(r.n.liveRepeats,0)
})
test('isolated circuits cannot jointly satisfy an endpoint pair',()=>{
  const r=record(frame(['A','B','A']),[frame(['A']),frame(['B'])])
  assert.equal(r.pairs[0].intact,'together')
  assert.equal(r.pairs[0].projected,'separate')
  assert.equal(r.n.lostInProjection,0)
  assert.equal(r.n.fewerMentions,1)
})
test('an unavailable partition is a failure, never a missing label',()=>{
  const r=record(frame(['A','B','A']),[frame(['A']),{error:{phase:'isolated circuit'}}])
  assert.equal(r.pairs[0].projected,'unavailable')
  assert.equal(r.checks.projected,false)
  assert.equal(r.n.lostInProjection,undefined)
})
