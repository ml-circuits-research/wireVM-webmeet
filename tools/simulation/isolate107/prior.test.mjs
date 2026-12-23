// Synthetic typed fixtures. These do not load a model or language reader.
import test from 'node:test'
import assert from 'node:assert/strict'
import {priorEncoding,logOwner} from './prior-values.mjs'

const scores=[[Math.log(3),0],[0,Math.log(3)]]
function make(){
  const config={public:[{}],classes:[null,'vm.value','state','history']}
  const enc={worldCount:1,handles:['public','world','past','a','b','shared','unbound',null],
    types:[2,2,3,1,1,1,1,0],features:[1,2,3,4,5,6,7],context:{condition:'input4',history:1,world:1},
    add(){
      enc.types.push(1,0)
      enc.handles.push('later',null)
      enc.features.push(8,9)
    }}
  const ownership=new Map([['a',0],['b',1],['shared',null],['unbound',null]])
  return {enc,config,ownership}
}

test('log owner probability is finite on strongly unequal and tied logits',()=>{
  assert.equal(logOwner([0,0]),-Math.LN2)
  assert.equal(logOwner([1000,-1000]),-2000)
  assert.equal(logOwner([-1000,1000]),-0)
  for(const malformed of [[NaN,0],[1,Infinity],[0],[-Infinity,NaN],[1,2,3]])assert.throws(()=>logOwner(malformed))
})

test('the prior uses every eligible clause without a classification threshold',()=>{
  const {enc,config,ownership}=make()
  const {view,entries}=priorEncoding(enc,config,ownership,scores)
  assert.deepEqual(entries.map(e=>e.slice(0,3)),[[3,'a',0],[4,'b',1],[5,'shared',null],[6,'unbound',null]])
  const q=Array.from(view.literalLogPrior)
  assert.deepEqual(q.map(x=>Math.round(4*Math.exp(x))),[4,4,4,1,3,4,4,4])
  const tied=priorEncoding(enc,config,ownership,[[2,2],[3,3]])
  assert.equal(tied.view.literalLogPrior[3],-Math.LN2)
  assert.equal(tied.view.literalLogPrior[4],-Math.LN2)
  // A stronger policy logit can win even on the less likely clause.
  assert(2+q[3]>q[4])
  assert(1+q[3]<q[4])
})

test('history, values, domains and later result types remain identical',()=>{
  const {enc,config,ownership}=make()
  const {view}=priorEncoding(enc,config,ownership,scores)
  assert.strictEqual(view.handles,enc.handles)
  assert.strictEqual(view.types,enc.types)
  assert.strictEqual(view.features,enc.features)
  assert.strictEqual(view.context,enc.context)
  assert.equal(enc.literalLogPrior,undefined)
  const length=view.handles.length
  view.add()
  assert.equal(view.handles[length],'later')
  assert.equal(view.types[length],1)
  assert.equal(view.literalLogPrior.length,length)
  assert.equal(view.literalLogPrior[length],undefined)
})

test('all-zero placebo and invalid locations',()=>{
  const {enc,config,ownership}=make()
  const {view}=priorEncoding(enc,config,ownership,scores,{zero:true})
  assert(view.literalLogPrior.every(v=>v===0))
  for(const [id,owner] of [['public',0],['world',1],['past',1],['missing',1],['a',2],['b',-1]])
    assert.throws(()=>priorEncoding(enc,config,new Map([[id,owner]]),scores))
  enc.context.condition='input1'
  assert.throws(()=>priorEncoding(enc,config,ownership,scores))
})
