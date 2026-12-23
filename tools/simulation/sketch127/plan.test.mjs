import assert from 'node:assert/strict'
import test from 'node:test'
import {graphs,schedule,packets,campaigns} from './design.mjs'
import {signature} from './inventory.mjs'
import {allocate} from './assign.mjs'

test('every graph mentions every new item and has a directed relation exactly once',()=>{
  for(let n=2;n<=6;n++)for(const graph of Object.values(graphs(n))){
    assert.deepEqual([...new Set(graph.flat())].sort(),Array.from({length:n},(_,i)=>i))
    assert.equal(new Set(graph.map(edge=>edge.join(','))).size,graph.length)
    assert(graph.every(([from,to])=>from!==to))
  }
})
test('complete writer packets vary introductions without assigning a text twice',()=>{
  const genres=new Map(),sizes=new Map(),formats=new Map()
  for(let i=0;i<packets;i++){
    const rows=schedule(i)
    assert.deepEqual(rows,schedule(i))
    assert.equal(new Set(rows.map(r=>[r.voice,r.n,r.receiver,r.lower].join('/'))).size,100)
    for(const r of rows){
      const name=campaigns[i%3]
      for(const [m,k] of [[genres,r.voice],[sizes,r.n],[formats,r.style]])m.set(name+'/'+k,(m.get(name+'/'+k)??0)+1)
      assert(graphs(r.n)[r.topology])
      assert(!(r.lower&&r.suffix))
    }
  }
  assert.deepEqual(new Set(sizes.values()),new Set([640]))
  assert.deepEqual(new Set(genres.values()),new Set([640]))
  assert.deepEqual(new Set(formats.values()),new Set([200,2400]))
  assert.throws(()=>allocate([],new Set()))
})
test('a change of case or mention order cannot create a novel graph',()=>{
  const goal=(names,from,to)=>[{kind:'relation',create:names,styles:[],from,to}]
  const main=signature(goal(['Isle','Pier'],'Isle','Pier'))
  assert.equal(main,signature(goal(['pier','isle'],'isle','pier')))
  assert.notEqual(main,signature(goal(['pier','isle'],'Pier','Isle')))
})
