import assert from 'node:assert/strict'
import test from 'node:test'
import {capture,coordinates,domain,identity,occurrences} from './alignment.mjs'

const order=(...values)=>values.map((value,i)=>({value,first:i,last:i,wires:['w'+i]}))

test('coordinates require an exact independent suffix and immutable literals',()=>{
  const bare=order('A','B'),full=order('C','A','B')
  assert.deepEqual(coordinates(full,bare),{cut:1,delta:1})
  assert.equal(coordinates(full,order('A','C')),null)
  assert.equal(coordinates(full,full),null)
  full[2].literal='quoted'
  assert.equal(coordinates(full,bare),null)
})

test('ambiguous surfaces keep the shared span evidence without using shared gold',()=>{
  const full=order('A','A','B')
  full[1].boundary=true
  const x=occurrences(full,1)
  assert.deepEqual(x.get('A'),{body:[[0,0]],outside:[[0,0]]})
  assert.deepEqual(x.get('A B'),{body:[[0,1]],outside:[]})
  assert(!x.has('A A'))
  const identify=(value,positions)=>({origin:'literal',kind:2,key:value,...positions.get(value)})
  const y=occurrences(order('A','B'),0)
  const l=i=>identify(i===1?'A':'B',y)
  const r=i=>identify(i===3?'A':'B',x)
  const safe=domain([1,2],[3,4],l,r,2,4)
  assert.equal(safe.reason,null)
  assert.deepEqual(safe.pairs,[[1,3],[2,4]])
  assert.deepEqual(safe.shared,[{bare:1,full:3,body:[[0,0]],outside:[[0,0]]}])
  assert.equal(domain([1,2],[3,4],l,r,1,3).reason,'shared-gold')
})

test('an unmatched distractor remains in its true local domain',()=>{
  const a=i=>({key:i,kind:1,origin:'world',at:i})
  const pair=domain([1,2],[2,3],a,a,2,2)
  assert.deepEqual(pair.pairs,[[2,2]])
  assert.deepEqual(pair.fullOnly,[3])
  assert.deepEqual(pair.bareOnly,[1])
  assert(!pair.complete)
  assert.equal(domain([1,2],[2,3],a,a,2,3).reason,'different-gold')
  assert.equal(domain([1,2],[2,3],a,i=>({...a(i),kind:2}),2,2).reason,'different-gold')
})

test('a result cannot shift outside its corresponding execution prefix',()=>{
  const config={public:[{}]}
  const tx={inputWires:[],enc:{handles:['c','w','user',null,'t1'],types:[1,2,3,0,4],worldCount:1}}
  const f=identity(config,tx,[],0,2)
  assert.equal(f(0).origin,'catalog')
  assert.equal(f(1).origin,'world')
  assert.equal(f(2).origin,'speaker')
  assert.equal(f(4).origin,'result')
  const moved=identity(config,tx,[],0,3)
  assert.equal(domain([4],[4],f,moved,4,4).reason,'different-gold')
})

test('capture validates typed choices including the actual STOP',()=>{
  const config={slots:[[],['query']],ops:[null,'op'],domain:[[[false,false]],[[false,true]]]}
  const enc={features:[{},{}],handles:['a',null],types:[1,0]}
  assert.deepEqual(capture(config,enc,null),{op:0,limit:1,target:[1,0,-1],slots:[]})
  assert.deepEqual(capture(config,enc,{type:'op',args:{query:'a'}}).slots,[[0]])
  assert.throws(()=>capture(config,enc,{type:'op',args:{query:'b'}}),/Unreachable/)
})
