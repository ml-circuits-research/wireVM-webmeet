// One controlled annotation comparison, using the existing reply-only arm.
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {home as interviews,openRater,digest} from '../interview/sol.mjs'
import {visitors} from '../interview/sequence.mjs'
import {home} from './record.mjs'
const [key,mode]=process.argv.slice(2)
assert(/^[a-z0-9-]+$/.test(key)&&['run','verify','preflight'].includes(mode))
const folder=join(home,'calibration',key)
const prior=join(interviews,'adaptive')
const read=async p=>(await readFile(p,'utf8')).trim().split('\n').filter(Boolean).map(JSON.parse)
const bare=new Map()
for(const name of (await readdir(prior)).sort().filter(n=>/^job-[a-z0-9]+\.jsonl$/.test(n))){
  for(const r of await read(join(prior,name))){
    if(!r.scores)continue
    assert.equal(r.model,'gpt-6.2-sol')
    assert(!bare.has(r.input))
    bare.set(r.input,{...r,job:name})
  }
}
const turns=(await visitors()).flatMap(v=>v.turns.map(t=>({
  id:v.id,index:t.i+1,absent:t.absent,say:t.say,question:t.prompt,input:t.input,axis:t.axis,
  intended:Object.fromEntries(t.intended.map(k=>[k,v.reference[k]]))})))
assert.equal(turns.length,510)
assert.equal(new Set(turns.map(t=>t.input)).size,510)
for(const t of turns){
  assert(t.input===digest(t.say)&&bare.has(t.input)&&(t.absent?!Object.keys(t.intended).length:[1,2,4,5].includes(t.intended[t.axis])))
}
const hash=digest(JSON.stringify(turns))
console.log('Matched',turns.length,hash)
const log=(name,obj)=>writeFile(join(folder,name),JSON.stringify(obj)+'\n',{flag:'a'})
if(mode==='run'){
  await mkdir(join(home,'calibration'),{recursive:true})
  await mkdir(folder)
  const rater=await openRater(folder,turns.length)
  await log('protocol.json',{id:rater.id,hash,rows:turns.length,prior:'adaptive',added:'assistant question before unchanged user turn',script:digest(await readFile(import.meta.filename))})
  let next=0,failed=0,ok=false
  try{
    async function worker(){
      while(next<turns.length){
        const t=turns[next++]
        try{await rater.rate(t.say,t.question)}
        catch(e){
          failed++
          await log('failures.jsonl',{id:t.id,index:t.index,input:t.input,error:e.message})
          if(String(e.message).includes('pworker 4'))throw e
        }
        if(next%20===0)console.log('Assigned',next,'failures',failed)
      }
    }
    const jobs=await Promise.allSettled([worker(),worker(),worker()])
    for(const j of jobs)if(j.status==='rejected')throw j.reason
    ok=true
  }finally{await rater.finish(ok)}
}
if(mode!=='preflight'){
  const [info]=await read(join(folder,'protocol.json'))
  assert.equal(info.hash,hash)
  const rows=await read(join(folder,info.id+'.jsonl'))
  const paired=new Map(rows.map(r=>[r.input,r]))
  assert.equal(rows.length,paired.size)
  const make=()=>({replies:0,absentReplies:0,onAbsent:0,proposals:0,outside:0,all:{intended:0,correct:0,opposite:0,unscored:0},asked:{intended:0,correct:0,opposite:0,unscored:0}})
  const result={hash,id:info.id,missing:0,replyOnly:make(),withQuestion:make()}
  function score(r,t,summary){
    summary.replies++
    if(t.absent){summary.absentReplies++;summary.onAbsent+=r.scores.length}
    summary.proposals+=r.scores.length
    summary.outside+=r.scores.filter(([id])=>!(id in t.intended)).length
    for(const [k,n] of Object.entries(t.intended)){
      const scores=r.scores.filter(x=>x[0]===k)
      const flag=scores.length!==1?'unscored':(scores[0][1]-3)*(n-3)>0?'correct':'opposite'
      for(const m of k===t.axis?[summary.asked,summary.all]:[summary.all]){m.intended++;m[flag]++}
    }
  }
  for(const t of turns){
    const q=paired.get(t.input),b=bare.get(t.input)
    if(!q?.scores){result.missing++;continue}
    assert.equal(q.question,digest(t.question))
    for(const field of ['model','systemHash','positiveFirst','example'])assert.deepEqual(q[field],b[field])
    score(b,t,result.replyOnly)
    score(q,t,result.withQuestion)
  }
  const output=JSON.stringify(result,null,2)+'\n'
  if(mode==='run')await writeFile(join(folder,'comparison.json'),output,{flag:'wx'})
  else assert.equal(await readFile(join(folder,'comparison.json'),'utf8'),output)
  console.log(JSON.stringify(result))
}
