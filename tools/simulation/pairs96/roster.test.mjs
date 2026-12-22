// Structural checks. The optional archive check reads receipts only.
import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {digest,file,literal} from '../backward31/core.mjs'
import {inherited,replacement,trainingThemes} from './roster.mjs'
import {checksum} from './verify.mjs'

test('the prior pack locks retain all inherited family exclusions',()=>{
  const locks=inherited()
  assert.deepEqual(Object.keys(locks.schedules).sort(),['align66','blend86','compose71','order74','relabel54','trunk59'])
  assert(locks.excludedParents.includes('connections86-places-167'))
  assert.equal(new Set(locks.excludedParents).size,locks.excludedParents.length)
  assert(!locks.withoutPackLock.some(k=>Object.hasOwn(locks.packs,k)))
})

test('theme choice ignores blocked and non-training themes and prioritizes low usage',()=>{
  const themes=['a','b','c','d','e'].map(family=>({family,split:family==='c'?'development':'train'}))
  const excluded=new Set(['a'])
  const usage=new Map([['b',4],['d',1],['e',2]])
  assert.deepEqual(trainingThemes(themes,excluded,usage,'x'),[3,4,1])
  assert.throws(()=>trainingThemes(themes.slice(0,1),excluded,usage,'x'))
})

test('a replacement keeps the design and round but receives an independent identifier',()=>{
  const source={pair:'draft',cell:{id:'cell'},round:2,split:'train'}
  const fresh=replacement(source)
  assert.notEqual(fresh.pair,source.pair)
  assert.equal(source.pair,'draft')
  assert.deepEqual(fresh,replacement(source))
  assert.deepEqual({...fresh,pair:'draft'},source)
  assert.notEqual(fresh.pair,replacement({...source,round:3}).pair)
})

test('each released row has its own proof, correct references and one alternative', {
  skip:process.env.WEBMEET_ROSTER_TEST!=='1'&&'Set WEBMEET_ROSTER_TEST=1 after creating the roster'
},()=>{
  const get=k=>readFileSync(file('../contrasts96/'+k))
  const parse=k=>JSON.parse(get(k))
  const plans=gunzipSync(get('plans.jsonl.gz')).toString()
  const allocation=parse('allocation.json'),manifest=parse('manifest.json'),roster=parse('roster.json')
  assert.equal(manifest.stage,'contrasts96')
  for(const [k,token] of Object.entries(manifest.files))assert.equal(checksum(get(k)),token)
  assert.equal(allocation.sha256,digest(plans))
  assert.equal(allocation.roster,checksum(get('roster.json')))
  assert.deepEqual(roster.locks,inherited())
  const rows=plans.trimEnd().split('\n').map(JSON.parse)
  const tasks=get('tasks.jsonl').toString().trimEnd().split('\n').map(JSON.parse)
  assert.equal(new Set(rows.map(r=>r.id)).size,allocation.count)
  assert.equal(new Set(rows.map(r=>r.key)).size,allocation.count)
  assert.equal(rows.length,tasks.length*2)
  assert.equal(rows.length%100,0)
  assert.equal(allocation.tasks,digest(tasks))
  const excluded=new Set(roster.locks.excludedParents)
  for(const [i,task] of tasks.entries()){
    assert(!excluded.has(task.family))
    const [edit,remark]=rows.slice(2*i,2*i+2)
    assert.deepEqual(task.ids,[edit.id,remark.id])
    assert.deepEqual(task.keys,[edit.key,remark.key])
    assert.equal(remark.twin,edit.id)
    assert.equal(edit.twin,remark.id)
    assert.deepEqual(edit.scene,remark.scene)
    assert.equal(edit.focus,remark.focus)
    assert.equal(edit.proof.before,remark.proof.before)
    const board=edit.scene.objects.filter(o=>o.kind==='node').sort((a,b)=>a.x-b.x)
    assert.equal(board.find(o=>o.id===edit.focus)?.label??null,task.guide.selected)
    for(const plan of [edit,remark]){
      assert.equal(plan.split,'train')
      assert.equal(plan.family,task.family)
      assert.equal(plan.trail.length,1)
      assert.deepEqual(plan.goal,task.goal)
      const step=plan.trail[0]
      assert.deepEqual(step.calls,plan.proof.transaction.calls)
      assert.equal(step.effect,plan.proof.transaction.effect)
      assert.equal(step.effect,plan.proof.continuation.effect)
      assert.equal(step.focus,plan.proof.transaction.focus)
      assert.equal(plan.proof.continuation.changed,false)
      if(plan.focus)assert.equal(plan.proof.selection.focus,plan.focus)
    }
    assert.equal(remark.proof.before,remark.trail[0].effect)
    assert.equal(remark.focus,remark.trail[0].focus)
    assert.deepEqual(remark.trail[0].calls,[{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}])
    assert.notEqual(edit.proof.before,edit.trail[0].effect)
    assert.equal(edit.proof.continuation.target,edit.proof.delta.id)
    const calls=edit.trail[0].calls
    assert.equal(calls.length,task.goal.references.length+1)
    for(const [j,ref] of task.goal.references.entries()){
      assert.equal(ref.object,board[ref.rankLeft-1].id)
      assert.equal(ref.object,board[board.length-ref.rankRight].id)
      assert(task.goal.spans.includes(ref.phrase))
      assert.deepEqual(calls[j],{type:'tool.draw-find',args:{query:literal(ref.phrase)}})
      assert.equal(calls.at(-1).args[ref.role],ref.object)
      assert.deepEqual(edit.proof.transaction.outcomes[j].objects,[ref.object])
    }
  }
  for(const held of roster.held){
    assert(excluded.has(held.family))
    const t=tasks[held.index]
    assert.deepEqual(t.ids,held.replacement.ids)
    assert.equal(t.cell,held.cell)
    assert.notEqual(t.pair,held.pair)
    assert.notEqual(t.family,held.family)
  }
})
