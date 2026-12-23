import test from 'node:test'
import assert from 'node:assert/strict'
import {decode,subscribe} from './runtime.mjs'

function row(addresses,logits){
  let best=-1
  for(const [i,v] of logits.entries())if(best<0||v>logits[best])best=i
  return {addresses,logits,best}
}

function trial(mode,arity,score,dependent=true,op=9){
  const events=[]
  const stop=subscribe(e=>events.push(e))
  try{
    const decision=decode(mode,op,arity,dependent,score)
    assert.equal(events.length,1)
    return {decision,event:events[0]}
  }finally{stop()}
}

test('STOP, zero slots, missing domain, unary and independent distributions keep the control',()=>{
  const fail=()=>assert.fail('Unearned slot score')
  assert.equal(trial('joint',0,fail,true,0).event.status,'stop')
  assert.equal(trial('joint',0,fail).event.status,'complete')
  const choice=row([0,7],[5,5])
  const single=trial('joint',1,()=>choice)
  assert.deepEqual(single.decision.addresses,[0])
  assert.equal(single.event.slotEvaluations,1)
  const independent=trial('joint',4,()=>choice,false)
  assert.deepEqual(independent.decision.addresses,[0,0,0,0])
  assert.equal(independent.event.slotEvaluations,4)
  assert.equal(independent.event.changed,false)
  const missing=trial('joint',3,i=>i===0?choice:i===1?row([],[]):fail())
  assert.equal(missing.event.status,'missing')
  assert.deepEqual(missing.decision.addresses,[0])
  assert.equal(missing.event.joint.logP,null)
  assert.equal(missing.event.gain,null)
})

function binary(i,[earlier]){
  if(i===0)return row([4,6,8],[0.59,0.4,0.01].map(Math.log))
  if(earlier===4)return row([4,6],[1000,1000])
  if(earlier===6)return row([4,6],[Math.log(0.99),Math.log(0.01)])
  assert.fail('Prefix with mass 0.01 should be pruned')
}

test('normalize per prefix, include repeated addresses, and switch only the emitted joint arm',()=>{
  for(const mode of ['audit','joint']){
    const {event:e,decision}=trial(mode,2,binary)
    assert.deepEqual(e.greedy.addresses,[4,4])
    assert.deepEqual(e.joint.addresses,[6,4])
    assert.deepEqual(e.emitted.addresses,mode==='audit'?[4,4]:[6,4])
    assert.deepEqual(decision.addresses,e.emitted.addresses)
    assert(Math.abs(Math.exp(e.greedy.logP)-0.59*0.5)<1e-15)
    assert(Math.abs(Math.exp(e.joint.logP)-0.4*0.99)<1e-15)
    assert(e.changed&&e.gain>0)
    assert.equal(e.prunedPrefixes,1)
    assert.equal(e.slotEvaluations,3)
    assert.equal(e.candidates,7)
    assert.equal(e.leafEvaluations,2)
  }
})

test('an equal product from a less likely first argument cannot displace the control',()=>{
  const {event}=trial('joint',2,(i,[a])=>i===0?
    row([7,9],[Math.log(2),0]):row([8,20],a===7?[0,0]:[0,-1000]))
  assert.deepEqual(event.emitted.addresses,[7,8])
  assert.equal(event.gain,0)
  assert.equal(event.changed,false)
  const all=trial('joint',3,()=>row([17,26],[0,0]))
  assert.deepEqual(all.decision.addresses,[17,17,17])
  assert(!all.event.changed)
})

test('no fixed beam or rank limit, even the last of 260 prefixes can win',()=>{
  const domain=Array.from({length:260},(_,i)=>i)
  const {event}=trial('joint',2,(i,[earlier])=>row(domain,
    domain.map(j=>i===0?-0.001*j:earlier===259&&j===10?30:0)))
  assert.deepEqual(event.joint.addresses,[259,10])
  assert.equal(event.slotEvaluations,261)
})

test('an improvement can retain the first greedy argument and change a later choice',()=>{
  const {decision}=trial('joint',3,(i,[a,b])=>{
    if(i===0)return row([1,2],[10,-10])
    if(i===1)return row([3,4],[0.1,0])
    return row([5,6],a===1&&b===4?[0,10]:[0,0])
  })
  assert.deepEqual(decision.addresses,[1,4,6])
})

function exhaustive(arity,score){
  let best={logP:-Infinity}
  function visit(prefix,logP){
    if(prefix.length===arity){
      if(logP>best.logP)best={addresses:prefix,logP}
      return
    }
    const {addresses,logits}=score(prefix.length,prefix)
    const sum=logits.reduce((sum,v)=>sum+Math.exp(v),0)
    for(const [i,a] of addresses.entries()){
      visit([...prefix,a],logP+Math.log(Math.exp(logits[i])/sum))
    }
  }
  visit([],0)
  return best
}

test('matches full Cartesian enumeration for 200 fixed numeric conditional distributions',()=>{
  for(let seed=1;seed<=200;seed++){
    const arity=2+seed%3
    const score=(slot,prefix)=>{
      const domain=Array.from({length:2+(seed+slot)%4},(_,i)=>4*i+slot)
      const state=prefix.reduce((s,a)=>s*31+a+1,seed)
      return row(domain,domain.map(k=>Math.sin(state*23+11*k+slot*5.4)*3))
    }
    const expected=exhaustive(arity,score)
    const {decision}=trial('joint',arity,score)
    assert.deepEqual(decision.addresses,expected.addresses)
    assert(Math.abs(decision.logP-expected.logP)<1e-12)
  }
})

test('serialized numeric reports cannot mutate the returned choice, mask or later histories',()=>{
  let entry,n=0
  const stop=subscribe(e=>{entry=e;n++})
  const result=decode('joint',9,2,true,binary)
  stop()
  assert.deepEqual(JSON.parse(JSON.stringify(entry)),entry)
  for(const part of [entry,entry.greedy,entry.emitted,entry.joint,entry.joint.addresses,entry.domains]){
    assert(Object.isFrozen(part))
  }
  assert.throws(()=>entry.emitted.addresses.reverse(),TypeError)
  assert.notEqual(entry.emitted.addresses,result.addresses)
  assert.deepEqual(result.addresses,[6,4])
  decode('audit',9,2,true,binary)
  assert.equal(n,1)
})

test('do not silently accept invalid configurations or alternate legal domains',()=>{
  assert.throws(()=>decode('other',2,2,true,binary),/Unknown argument decoder/)
  assert.throws(()=>decode('audit',0,1,true,binary),/dimensions/)
  assert.throws(()=>decode('joint',3,1,true,()=>row([0],[NaN])),/logit/)
  assert.throws(()=>decode('joint',9,2,true,(i,[j])=>i===0?
    row([0,1],[0,0]):row([0,j+1],[0,0])),/domain changed/)
})
