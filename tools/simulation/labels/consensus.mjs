// Offline agreement, before policy fitting. Never pass either rater a character,
// an assigned score, or the direction of the other reader's judgment.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFile,writeFile} from 'node:fs/promises'
import {home} from '../record.mjs'
import {visitors} from '../../interview/sequence.mjs'
import {digest} from '../../interview/sol.mjs'
import {propose} from '../../interview/observations.mjs'

const batch='profile-v1',dir=join(home,'annotations',batch)
const key=r=>digest(JSON.stringify([r.question,r.reply]))
const lines=bytes=>bytes.toString().trim().split('\n').filter(Boolean).map(JSON.parse)
const encode=rows=>rows.map(r=>JSON.stringify(r)+'\n').join('')
const json=async name=>JSON.parse(await readFile(join(dir,name)))
const joinScores=r=>{
  const entries=(r?.scores??[]).map(row=>[row[0],row])
  const out=new Map(entries)
  assert.equal(out.size,entries.length)
  return out
}
async function ledger(phase,source){
  const job=await json(phase+'.job.json')
  const bytes=await readFile(join(dir,job.id+'.jsonl'))
  assert.equal(job.input,digest(source))
  const rows=lines(bytes).sort((a,b)=>a.i-b.i)
  const inputs=lines(source)
  assert.equal(rows.length,job.total)
  assert.equal(rows.length,inputs.length)
  for(const [i,row] of rows.entries()){
    assert.equal(row.i,i)
    assert.equal(row.key,key(inputs[i]))
    assert(row.error||Array.isArray(row.scores)&&row.model===job.model)
    if(phase!=='blind')assert.deepEqual(Object.keys(row.signs).sort(),inputs[i].axes)
  }
  assert.equal(new Set(rows.map(r=>r.key)).size,rows.length)
  return {rows,id:job.id,digest:digest(bytes),failures:rows.filter(x=>x.error).length}
}
export async function inputs(){
  const raw=await readFile(join(dir,'anonymous.jsonl'))
  const primary=await readFile(join(home,'calibration/question-v1/job-e129904318ff.jsonl'))
  const named=lines(primary)
  const sol=new Map(named.map(t=>[t.input,t]))
  const examples=lines(raw)
  assert.equal(examples.length,510)
  assert.equal(sol.size,examples.length)
  const blind=await ledger('blind',raw)
  const requests=[],reciprocal=[],pairs=[]
  for(const [i,r] of examples.entries()){
    const first=sol.get(digest(r.reply)),second=blind.rows[i]
    assert(first.question===digest(r.question)&&first.model==='gpt-6.2-sol'&&first.scores)
    const a=joinScores(first),b=joinScores(second)
    const axes=[...b.keys()].filter(k=>!a.has(k)).sort()
    if(axes.length)requests.push({question:r.question,reply:r.reply,axes})
    const missing=[...a.keys()].filter(k=>!b.has(k)).sort()
    if(missing.length)reciprocal.push({question:r.question,reply:r.reply,axes:missing})
    pairs.push({first,second,a,b,...r})
  }
  return {primary:digest(primary),blind,requests,reciprocal,pairs}
}
export function agree(a,b,c,reference,d=new Map()){
  const ids=[...new Set([...a.keys(),...b.keys()])].sort()
  const audit=[],kept=[]
  for(const id of ids){
    const sol=a.get(id)??c.get(id),opus=b.get(id)??d.get(id)
    const note={id,forced:!a.has(id)||!b.has(id),query:!a.has(id)?'sol':!b.has(id)?'opus':null,sol:sol?.[1]??null,opus:opus?.[1]??null,
      assigned:reference[id]??null}
    audit.push(note)
    if(!opus){note.outcome='onlySOL';continue}
    if(!sol){note.outcome='onlyOpus';continue}
    if(sol[1]===null||opus[1]===null){note.outcome='unknown';continue}
    const sign=Math.sign(sol[1]-3)
    if(sign!==Math.sign(opus[1]-3)){note.outcome='opposite';continue}
    if(note.assigned!==null&&Math.sign(note.assigned-3)!==sign){note.outcome='contradiction';continue}
    note.outcome='accepted'
    note.score=3+sign*Math.min(Math.abs(sol[1]-3),Math.abs(opus[1]-3))
    kept.push({id,score:note.score,quotes:[sol,opus].filter(r=>r[3]&&r[2]).map(r=>r[2])})
  }
  return {audit,kept}
}

// A direct citation must be a value on the current answer's syntax wire.
// Otherwise preserve the direction only as an inference, without a pointer.
function citations(kept,turn){
  const ratings=[]
  for(const {id,score,quotes} of kept){
    const word=quotes.find(word=>!propose({},turn.i+1,turn.syntax,{[id]:score},[[id,score,word,true]]).rejected.length)
    ratings.push([id,score,word??'',!!word])
  }
  return ratings
}
export async function build(){
  const {primary,blind,requests,reciprocal,pairs}=await inputs()
  const source=await readFile(join(dir,'candidates.jsonl'))
  assert.equal(encode(requests),source.toString())
  const forced=await ledger('choices',source)
  const other=await readFile(join(dir,'reciprocal-input.jsonl'))
  assert.equal(encode(reciprocal),other.toString())
  const recheck=await ledger('reciprocal',other)
  const reverse=new Map(recheck.rows.map(r=>[r.key,r]))
  const responses=new Map(forced.rows.map(r=>[r.key,r]))
  const records=[]
  const stats={batch,primary,blind:blind.id,blindSha256:blind.digest,blindErrors:blind.failures,
    reciprocal:recheck.id,reciprocalSha256:recheck.digest,reciprocalErrors:recheck.failures,
    askedOpus:0,askedSOL:0,forced:forced.id,forcedSha256:forced.digest,forcedErrors:forced.failures,replies:0,sol:0,opus:0,
    requested:0,confirmedOpen:0,confirmedForced:0,contradiction:0,opposite:0,unknown:0,
    onlySOL:0,onlyOpus:0,bothEmpty:0,complete:0,low:0,high:0,direct:0,inferred:0,empty:0}
  for(const v of await visitors())for(const t of v.turns){
    const pair=pairs[records.length]
    const {a,b,question,reply,second}=pair
    assert.equal(t.say,reply)
    assert.equal(t.prompt,question)
    const id=key(pair)
    const c=joinScores(responses.get(id))
    const reference=Object.fromEntries(t.intended.map(k=>[k,v.reference[k]]))
    const {kept,audit}=agree(a,b,c,reference,joinScores(reverse.get(id)))
    const ratings=citations(kept,t)
    const complete=!second.error&&!responses.get(id)?.error&&!reverse.get(id)?.error&&
      !audit.some(x=>['contradiction','onlyOpus','onlySOL'].includes(x.outcome))
    records.push({key:id,visitor:v.id,index:t.i+1,complete,ratings,audit})
    stats.replies++
    stats.sol+=a.size
    stats.opus+=b.size
    stats.requested+=audit.filter(r=>r.forced).length
    stats.askedSOL+=audit.filter(r=>r.query==='sol').length
    stats.askedOpus+=audit.filter(r=>r.query==='opus').length
    if(complete)stats.complete++
    if(complete&&!audit.length)stats.bothEmpty++
    if(!ratings.length)stats.empty++
    for(const x of audit){
      if(x.outcome==='accepted')stats[x.forced?'confirmedForced':'confirmedOpen']++
      else stats[x.outcome]++
    }
    for(const [,score,,direct] of ratings){
      stats[direct?'direct':'inferred']++
      stats[score>3?'high':'low']++
    }
  }
  assert.equal(stats.replies,pairs.length)
  assert.equal(stats.direct+stats.inferred,stats.confirmedForced+stats.confirmedOpen)
  assert.equal(stats.opus+stats.askedOpus,stats.direct+stats.inferred+stats.opposite+
    stats.unknown+stats.onlyOpus+stats.onlySOL+stats.contradiction)
  stats.records=digest(encode(records))
  return {records,stats}
}
if(import.meta.main){
  const [action]=process.argv.slice(2)
  if(action==='prepare'){
    const {requests,reciprocal}=await inputs()
    await writeFile(join(dir,'reciprocal-input.jsonl'),encode(reciprocal),{flag:'wx'})
    console.log('Separate blind Opus follow-up replies',reciprocal.length)
    await writeFile(join(dir,'candidates.jsonl'),encode(requests),{flag:'wx'})
    console.log('Blinded forced-choice replies',requests.length)
  }else{
    assert(['save','verify'].includes(action))
    const {records,stats}=await build()
    for(const [name,body] of [['consensus.jsonl',encode(records)],['summary.json',JSON.stringify(stats,null,2)+'\n']]){
      const path=join(dir,name)
      if(action==='save')await writeFile(path,body,{flag:'wx'})
      else assert.equal(digest(await readFile(path)),digest(body))
    }
    console.log(stats)
  }
}
