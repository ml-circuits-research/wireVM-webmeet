// pworker training job. The declared author writes fictional visitor replies, SOL annotates anonymously,
// rVSS supplies the reading, and the real interview executor determines the next prompt.
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {openWriter} from './opus.mjs'
import {openProvider} from '../../../nlu-demo/benchmarks/webmeet/scripts/credibility/provider.mjs'
import manifest from '../../../nlu-demo/docs/build/manifest.mjs'
import {config} from '../../models/profiling/interview/config.mjs'
import {interviewTools} from '../../wireVMTools/profiling/interview.mjs'
import {home,digest,openRater} from './sol.mjs'
import {split,plans,writing} from './briefs.mjs'
import {ask,record} from './observations.mjs'
const selected=Number(process.argv[2])
const count=Number(process.argv[3])
assert(Number.isInteger(selected)&&selected>=0&&Number.isInteger(count)&&count>0&&selected+count<=split.cohorts.at(-1))
const dir=join(home,'adaptive')
await mkdir(dir,{recursive:true})
const cases=(await plans()).slice(selected,selected+count)
const allInputs=new Set()
const finished=new Set()
for(const f of (await readdir(dir)).sort())if(f.endsWith('.sessions.jsonl')){
  for(const line of (await readFile(join(dir,f),'utf8')).trim().split('\n').filter(Boolean)){
    const r=JSON.parse(line)
    assert(!finished.has(r.id))
    finished.add(r.id)
    if(r.accepted)for(const t of r.turns)allInputs.add(t.input)
  }
}
const pending=cases.filter(v=>!finished.has(v.id))
if(!pending.length)process.exit()
const docs=new URL('../../../nlu-demo/docs/',import.meta.url)
const fetchAPI=globalThis.fetch
globalThis.fetch=async (url,...args)=>{
  if(!String(url).startsWith(docs.href))return fetchAPI(url,...args)
  return new Response(await readFile(new URL(url)))
}
const {createReader,rvss}=await import('../../../nlu-demo/docs/build/nlu/soplang-nlu.mjs')
const weights=await readFile(new URL('build/nlu/rvss.zip',docs))
const reader=digest(weights)
assert.equal(reader,manifest.files['nlu/rvss.zip'].sha256)
const engine=await createReader({strategy:rvss,readings:1,modelUrl:Uint8Array.from(weights).buffer})
const total=pending.length*split.turns
const author=process.argv[4]
assert(['opus','qwen'].includes(author),'Explicit author required')
const writer=author==='opus'?await openWriter(dir,total):await openProvider({purpose:'sop:adaptive-interviews',name:'visitor-author',total})
const append=(kind,row)=>writeFile(join(dir,writer.id+'.'+kind+'.jsonl'),JSON.stringify(row)+'\n',{flag:'a'})
let judge,done=0,failed=0,error,accepted=0,rejected=0
async function visit(plan){
  const {id,brief,wave,bank}=plan
  const tools=interviewTools(config,bank)
  const turns=[],labels=[],reference={}
  let {world,question}=tools.execute(tools.initial,0,[],[ask])
  const row={id,brief,wave,bank:bank.map(a=>a.id),reference,split:'train',turns,accepted:false}
  for(let i=0;i<split.turns;i++){
    const current=tools.snapshot(world).questions.at(-1)
    assert.equal(current.prompt,question)
    const {intended,absent,...request}=writing(plan,current,turns)
    const t={i,axis:current.axis,prompt:question,intended,absent,request}
    turns.push(t)
    try{
      t.say=await writer.complete(request,{intended,reference:plan.reference})
      done++
      t.input=digest(t.say)
      if(allInputs.has(t.input)){row.reason='Repeated training reply';break}
      allInputs.add(t.input)
      const reading=await engine.propose(t.say)
      t.syntax=reading.candidates[0]?.sop
      if(!t.syntax){row.reason=reading.error??'Missing rVSS circuit';break}
      const result=await judge.rate(t.say)
      assert.equal(t.input,result.input)
      for(const name of intended)reference[name]=plan.reference[name]
      // Only an explicit writer brief establishes a reference direction. Unrequested
      // observations must remain unverified, even if a random pole would agree.
      const live=Object.fromEntries(intended.map(k=>[k,reference[k]]))
      const next=record({tools,world,turn:i+1,reference:live,syntax:t.syntax,ratings:result.scores,visitor:id,input:t.input})
      t.trace=next.trace
      labels.push(next.label)
      world=next.world
      question=next.question
      t.after=digest(world.toSOP())
      await append('turns',{id,turn:i,input:t.input,axis:t.axis,say:t.say,syntax:t.syntax,after:t.after})
      if(done%20===0)await writer.progress(done,failed)
    }catch(e){
      t.failure=e.message
      await append('attempts',row)
      throw e
    }
  }
  row.accepted=!row.reason&&labels.length===split.turns
  if(row.accepted){row.labels=labels;row.state=world.toSOP();accepted++}else rejected++
  await append('sessions',row)
  console.log(id,row.accepted?'accepted':row.reason,labels.map(r=>r.axes.length),accepted,rejected)
}
async function worker(){
  while(pending.length&&!error){
    try{await visit(pending.shift())}
    catch(e){error=e;failed++}
  }
}
try{
  judge=await openRater(dir,total)
  const files={}
  for(const f of ['adaptive.mjs','briefs.mjs','observations.mjs','sol.mjs','opus.mjs']){
    files[f]=digest(await readFile(new URL(f,import.meta.url)))
  }
  await writeFile(join(dir,writer.id+'.json'),JSON.stringify({job:writer.id,model:writer.model,rater:judge.id,
    reader,files,selected,count,upstream:writer.upstream,guidance:writer.guidance,visitors:pending.map(v=>v.id),total})+'\n',{flag:'wx'})
  console.log(writer.id,judge.id,total)
  await Promise.all([worker(),worker()])
  if(error)throw error
  await writer.progress(done,failed)
}finally{
  const ok=Boolean(judge&&!error&&!pending.length)
  await Promise.allSettled([writer.finish(ok?'completed':'failed'),judge?.finish(ok),engine.close()])
}
