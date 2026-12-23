import test from 'node:test'
import assert from 'node:assert/strict'
import {encodeCircuit,seed} from '../../../models/common/encoder.mjs'
import {space} from '../../../models/common/space.mjs'
import {counts,progressLogits,version} from './runtime.mjs'

const row=(id,type,...slots)=>({id,type,slots})
const ref=(key,id)=>[key,'ref',id]
const config={bins:2048,positions:512,classes:[],public:[]}
const links=space(config)
const features=rep=>counts(rep.features.map(links),rep.features,0)
function fixture(a,b){
  return encodeCircuit(config,[row('old','draw.node',['label','str',a])],[
    row('former','channel.turn',ref('member','p')),
    row('p','syntax.relation',['word','str',a]),
    row('turn','channel.turn',ref('member','s'),ref('member','n')),
    row('s','syntax.clause',['form','atom',1],ref('subject','n')),
    row('n','syntax.nominal',['word','str',b]),
    row('e','vm.evidence',ref('turn','turn'),ref('source','s'),ref('source','n')),
    row('u','vm.value',['text','str',a],ref('source','e')),
    row('v','vm.value',['text','str',b],ref('source','n'))
  ])
}
const call=i=>row('c'+i,'tool.draw-find',ref('hint','u'))
const done=i=>row('r'+i,'draw.outcome',ref('call','c'+i),['status','atom',1],ref('target','old'))

test('Turn membership, source coverage, equality and reuse are counts',()=>{
  const a=fixture('910','311'),b=fixture('23','94')
  const first=features(a)
  assert.equal(first.members,2)
  assert.equal(first.addresses,2)
  assert.equal(first.onBoard,1)
  assert.equal(first.onBoardMentions,2)
  assert.equal(first.uncovered,2)
  assert.equal(first['kind/'+seed('vsyntax.relation')],undefined)
  assert.deepEqual(features(b),first)
  a.add([call(0),done(0)])
  b.add([call(0),done(0)])
  const second=features(a)
  assert.equal(second.steps,1)
  assert.equal(second.covered,2)
  assert.equal(second.usedOnBoard,1)
  assert.equal(second['reference/existing'],1)
  assert.equal(second['event/'+seed('vdraw.outcome')],1)
  assert.deepEqual(features(b),second)
  a.add([call(1),done(1)])
  const third=features(a)
  assert.equal(third.steps,2)
  assert.equal(third.reused,1)
  assert.equal(third.distinctUsed,1)
  assert.equal(third.unused,1)
  assert.equal(third['last/'+seed('vdraw.outcome')],1)
  assert.deepEqual(features(b),second)
  const limit=b.features.length
  assert.deepEqual(features({features:a.features.slice(0,limit)}),second)
})

test('A failed block grants no new handle, and an empty block has no last outcome',()=>{
  const a=fixture('102','84')
  a.add([row('failure','host.rejection',['message','str','106'])])
  const second=features(a)
  assert.equal(second.steps,1)
  assert.equal(second['last/'+seed('vhost.rejection')],1)
  assert.equal(second.unused,2)
  a.add([])
  const third=features(a)
  assert.equal(third.steps,2)
  assert.equal(third['last/'+seed('vhost.rejection')],undefined)
  assert.equal(third['event/'+seed('vhost.rejection')],1)
})

test('A returned label is observable only after its publication',()=>{
  const a=fixture('91','32')
  assert.equal(features(a).publishedMatch,undefined)
  a.add([row('q','tool.draw-node',ref('name','v')),row('new','draw.node',['label','str','32'])])
  assert.equal(features(a).publishedMatch,1)
  assert.equal(features(a).onBoard,1)
  a.add([row('k','tool.draw-arrow',ref('from','new'),ref('to','old'))])
  assert.equal(features(a)['reference/published'],1)
  assert.equal(features(a)['reference/existing'],1)
})

test('Invalid model dimensions fail closed',()=>{
  const desc={version,features:['steps'],hidden:24,width:8}
  assert.throws(()=>progressLogits(desc,{},0,72,{}),/Incompatible/)
  assert.throws(()=>progressLogits({...desc,width:16},{},0,72,{}),/Incompatible/)
})
