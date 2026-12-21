// Replay the whole history without either LLM. A mismatch invalidates the cohort.
import {readdir,readFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {interviewTools} from '../../wireVMTools/profiling/interview.mjs'
import {config} from '../../models/profiling/interview/config.mjs'
import {digest,home} from './sol.mjs'
import {split,plans,writing} from './briefs.mjs'
import {ask,record,distribution} from './observations.mjs'
const list=await plans()
for(let i=0;i<list.length;i+=108){
  const first=list.slice(i,i+108).map(({reference,bank:[a]})=>a.id+'/'+Math.sign(reference[a.id]-3))
  assert.equal(new Set(first).size,108)
}
if(process.argv[2]==='--plan'){
  console.log('Verified planned first questions and direction balance',list.length,digest(JSON.stringify(list)))
  process.exit()
}
const total=Number(process.argv[2])
assert(Number.isSafeInteger(total)&&total>0&&total<=list.length)
const dir=join(home,'adaptive')
const files=(await readdir(dir)).filter(f=>f.endsWith('.sessions.jsonl')).sort()
const rows=async file=>(await readFile(join(dir,file),'utf8')).trim().split('\n').filter(Boolean).map(JSON.parse)
const attempts=new Map()
for(const file of files){
  const job=JSON.parse(await readFile(join(dir,file.replace('.sessions.jsonl','.json'))))
  const annotations=new Map((await rows(job.rater+'.jsonl')).filter(r=>r.scores).map(r=>[r.input,r]))
  for(const r of await rows(file)){
    assert(job.visitors.includes(r.id)&&!attempts.has(r.id))
    attempts.set(r.id,{r,annotations})
  }
}
const labels=[],excluded=[],inputs=new Set(),rejections={}
for(const plan of list.slice(0,total)){
  const {r,annotations}=attempts.get(plan.id)
  assert.equal(r.split,'train')
  assert.deepEqual(r.bank,plan.bank.map(a=>a.id))
  assert.equal(r.brief,plan.brief)
  if(!r.accepted){assert(r.reason&&!r.labels);excluded.push({id:r.id,reason:r.reason});continue}
  assert.equal(r.turns.length,split.turns)
  const tools=interviewTools(config,plan.bank)
  let {world}=tools.execute(tools.initial,0,[],[ask])
  for(const [i,t] of r.turns.entries()){
    assert.equal(digest(t.say),t.input)
    assert(!inputs.has(t.input))
    inputs.add(t.input)
    const current=tools.snapshot(world).questions.at(-1)
    assert.equal(t.prompt,current.prompt)
    assert.equal(t.axis,current.axis)
    assert.deepEqual(writing(plan,current,r.turns.slice(0,i)),{...t.request,intended:t.intended,absent:t.absent})
    const reference=Object.fromEntries(t.intended.map(k=>[k,plan.reference[k]]))
    const rating=annotations.get(t.input)
    assert.equal(rating.model,'gpt-6.2-sol')
    const result=record({tools,world,turn:i+1,reference,syntax:t.syntax,ratings:rating.scores,visitor:r.id,input:t.input})
    world=result.world
    assert.equal(t.after,digest(world.toSOP()))
    assert.deepEqual(result.trace,t.trace)
    assert.deepEqual(result.label,r.labels[i])
    labels.push(result.label)
    for(const {reason} of result.trace.rejected)rejections[reason]=(rejections[reason]??0)+1
  }
  assert.equal(world.toSOP(),r.state)
}
console.log(JSON.stringify({proposed:total,accepted:total-excluded.length,excluded,rejections,...distribution(labels)},null,2))
