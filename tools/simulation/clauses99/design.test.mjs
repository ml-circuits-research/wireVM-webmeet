// Checks typed supervision and writer isolation without any language model.
import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {actions,schedule,argumentKey,propose,witness} from './design.mjs'
import {publicBrief,allocate} from './assign.mjs'
import {inherited} from '../pairs96/roster.mjs'
import {themes} from '../pairs96/world.mjs'
import {witnessHost} from '../pairs96/verify.mjs'
import {digest} from '../backward31/core.mjs'

test('balanced complete program inventory, ordered references and voice variation',()=>{
  const counts=Object.fromEntries(actions.map(a=>[a,0]))
  const shapes=new Set()
  for(let packet=0;packet<100;packet++){
    const group=schedule(packet)
    assert.deepEqual(group,schedule(packet))
    assert.equal(group.length,100)
    for(const n of [1,2,3,4])assert.equal(group.filter(s=>s.count===n).length,25)
    const tally={}
    for(const s of group){
      shapes.add(s.structure)
      const newObjects=new Set()
      for(const {action,subjects} of s.goals){
        assert(actions.includes(action))
        assert.equal(subjects.length,action==='arrow'?2:1)
        assert.equal(subjects.length,new Set(subjects).size)
        for(const key of subjects)if(action!=='node'&&key.startsWith('new'))assert(newObjects.has(key))
        if(action==='node')newObjects.add(subjects[0])
        counts[action]++
        tally[action]=(tally[action]??0)+1
      }
    }
    assert(actions.every(a=>tally[a]===31||tally[a]===32))
    assert(group.some(s=>s.count>1&&s.sentence==='one sentence'))
    assert(group.some(s=>s.count===1&&s.sentence.startsWith('several')))
  }
  assert(actions.every(a=>counts[a]===3125))
  assert.deepEqual(shapes,new Set(['single','independent','empty','same','fresh','renamed']))
})

test('deduplication retains argument identity and operation order',()=>{
  const a={type:'tool.draw-scale',args:{target:'obj1',direction:'p.grow'}}
  const b={...a,args:{direction:'p.grow',target:'obj1'}}
  const c={...b,args:{...b.args,target:'obj2'}}
  assert.equal(argumentKey([a]),argumentKey([b]))
  assert.notEqual(argumentKey([b]),argumentKey([c]))
  assert.notEqual(argumentKey([b,c]),argumentKey([c,b]))
})

function eligible(){
  const blocked=new Set(inherited().excludedParents)
  const pool=themes().pool.filter(t=>!blocked.has(t.family))
  assert.equal(pool.length,299)
  return pool
}
function checkCard(plan,key){
  const input=publicBrief(plan,key)
  assert.equal(input.key,key)
  assert.equal(input.goals.length,plan.goals.length)
  assert(!('scene' in input||'id' in input||'proof' in input||'calls' in input))
  assert(!JSON.stringify(input).includes('|||'))
  for(const [i,g] of plan.goals.entries()){
    const item=input.goals[i]
    assert(g.after.every(k=>k<i))
    assert.equal(item.action,g.action)
    assert(!('object' in item||'label' in item||'effect' in item||'calls' in item))
    for(const ref of g.references)assert.equal(item[ref.role],ref.phrase)
    if(g.action==='scale')assert.equal(item.direction,g.value==='grow'?'larger':'smaller')
    else assert.equal(item.value,g.value)
  }
}

test('intact and per-goal controls agree on real eligible boards without authored wording',async()=>{
  const pool=eligible()
  await witnessHost(runtime=>{
    const seen=new Set()
    for(const [i,spec] of schedule(0).entries()){
      let plan
      for(const [j,theme] of pool.entries()){
        try{plan=witness(runtime,propose(runtime.host,spec,theme,i,j))}
        catch{continue}
        break
      }
      assert(plan)
      seen.add(spec.structure)
      checkCard(plan,i)
      assert.equal(plan.trail[0].effect,plan.steps.at(-1).effect)
      assert.equal(plan.trail[0].focus,plan.steps.at(-1).focus)
      const changed=structuredClone(plan)
      changed.steps.at(-1).effect='broken'
      assert.throws(()=>publicBrief(changed,i))
    }
    assert.equal(seen.size,6)
  })
})

const directory=process.env.CLAUSES99_VERIFY
if(directory)test('all frozen plans, ownership, writer cards and duplicate guards',()=>{
  const read=name=>readFileSync(join(directory,name))
  const manifest=JSON.parse(read('manifest.json'))
  const meta=JSON.parse(read(manifest.preview?'preview.json':'allocation.json'))
  const text=gunzipSync(read('plans.jsonl.gz')).toString()
  assert.equal(digest(text),meta.sha256)
  const plans=text.trimEnd().split('\n').map(JSON.parse)
  assert.equal(plans.length,manifest.preview?100:10000)
  const allowed=new Set(eligible().map(t=>t.family))
  for(const [i,p] of plans.entries()){
    assert(allowed.has(p.family))
    checkCard(p,i%100)
  }
  assert.equal(plans.length,new Set(plans.map(p=>p.arguments)).size)
  assert.equal(plans.length,new Set(plans.map(p=>p.program)).size)
  if(manifest.preview){
    assert.throws(()=>allocate(plans,allowed))
    return
  }
  const {packets,order,assignments}=allocate(plans,allowed)
  assert.equal(assignments.length,10000)
  assert.equal(packets.length,100)
  for(const [i,p] of packets.entries()){
    assert.equal(order[i].request,digest(p))
    const cards=JSON.parse(p.body.messages[0].content)
    assert.deepEqual(cards.map(t=>t.key),Array.from({length:100},(_,j)=>j))
  }
})

test('a same-turn reshape may move an earlier new box even when both paths use identical typed edits',async()=>{
  const {candidateGoals}=await import('./design.mjs')
  const pool=eligible()
  let affected=0
  await witnessHost(runtime=>{
    for(let part=0;part<100;part++)for(const [offset,spec] of schedule(part).entries()){
      const first=candidateGoals(spec,0),alternative=candidateGoals(spec,1)
      if(JSON.stringify(first)===JSON.stringify(alternative))continue
      assert.deepEqual(first.map(g=>g.action),alternative.map(g=>g.action))
      const index=part*100+offset
      if(index===173){
        const original=propose(runtime.host,spec,pool[0],index,0)
        assert.throws(()=>witness(runtime,original),{code:'ERR_ASSERTION'})
      }
      let verified
      for(let attempt=1;attempt<=pool.length;attempt++){
        try{verified=witness(runtime,propose(runtime.host,spec,pool[attempt-1],index,attempt))}
        catch{continue}
        break
      }
      assert(verified)
      checkCard(verified,offset)
      affected++
    }
  })
  assert.equal(affected,15)
})
