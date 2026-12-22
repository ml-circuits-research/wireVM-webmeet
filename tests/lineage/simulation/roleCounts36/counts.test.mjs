import test from 'node:test'
import assert from 'node:assert/strict'
import {argumentProjection} from '../../../../models/common/binding.mjs'

const menu={slots:[[],['a','b'],['x']],dim:1024}
const order={length:0,positions:[],spans:[]}
function model(argumentOrder){
  const binding=[[-1,-1,0,3],[1,1,0,4],[2,0,0,3],[1,1,0,1],[1,1,0,2]]
  const meta={argumentOrder,binding,tensors:{'binding.weight':{shape:[binding.length],offset:0}}}
  const files=new Map([['manifest.json',meta],['weights',Float32Array.of(2,-3,-4,5,-7).buffer]])
  return argumentProjection(files,menu)
}

test('Cumulative scores retain each index and role only inside the active request',()=>{
  const project=model('counted')
  const a=project([],order),b=project([],order)
  const score=(f,at)=>f(1,1,[],at,[],[])
  assert.equal(score(a,6),0)
  a.record([6,7])
  assert.equal(score(a,6),2)
  assert.equal(score(a,7),-3)
  assert.equal(score(a,8),0)
  assert.equal(score(b,6),0)
  a.record([6,8])
  assert.equal(score(a,6),4)
  assert.equal(score(a,8),-3)
  assert.equal(a(2,0,[],6,[],[]),-4)
  assert.equal(score(b,6),0)
  assert.equal(score(project([],order),6),0)
})

test('Scoring an alternative has no side effects and retains the two previous link channels',()=>{
  const f=model('counted')([],order)
  f.record([4,5])
  const a=()=>f(1,1,[],4,[4],[4,5])
  assert.equal(a(),0)
  f(1,1,[],7,[4],[4,5])
  assert.equal(a(),0)
  f.record([5,4])
  assert.equal(a(),-3)
})

test('Other archive modes receive no mutable count channel',()=>{
  for(const flag of ['linked','order',undefined]){
    const f=model(flag)([],order)
    assert.equal(f.record,undefined)
    assert.equal(f(1,1,[],9,[9],[9]),flag==='linked'?-2:0)
  }
})
