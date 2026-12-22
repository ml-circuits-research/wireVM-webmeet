// Each new visitor message is authored after the previous transaction commits.
// No browser import, generated question, model fallback or scripted visitor text.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {openModel} from '../../models/common/release.mjs'
import {openWriter} from '../interview/opus.mjs'
import {definitions,digest,openRater} from '../interview/sol.mjs'
import {propose} from '../interview/observations.mjs'
import {visitors,prepare} from '../interview/sequence.mjs'
import {plans} from '../interview/briefs.mjs'
import {record,home,emptyProfile} from './record.mjs'
import {briefStyle,checkSchedule,briefRequest,briefProposal,validateReply} from './brief.mjs'
import {decode} from './writer-json.mjs'
import {stories,storyRequest,openingProposal} from './story.mjs'
import release from '../../../nlu-demo/docs/build/manifest.mjs'

const [batch,mode,design='original']=process.argv.slice(2)
assert(['original','brief','brief-transport','story','live6'].includes(design))
const six=design==='live6'?await import('./live6/index.mjs'):null
const story=design==='story'
const transport=!!six||story||design==='brief-transport'
const brief=design==='brief'||transport
assert(/^[a-z0-9-]+$/.test(batch)&&['collect','verify','check'].includes(mode))
const dir=join(home,'batches',batch)
const file=(key)=>join(dir,key)
const save=(key,value)=>writeFile(file(key),JSON.stringify(value,null,2)+'\n',{flag:'wx'})
const log=(key,value)=>writeFile(file(key),JSON.stringify(value)+'\n',{flag:'a'})
const rows=async key=>(await readFile(key,'utf8')).trim().split('\n').map(JSON.parse)
const prior=await rows(join(home,brief?'authors/brief-pilot.jsonl':'authors/live-pilot.jsonl'))
if(brief)checkSchedule(prior,await rows(join(home,'authors/live-pilot.jsonl')))
const facts=await rows(join(home,'authors/knowledge-pilot.jsonl'))
const corpus=await visitors()
// A completed short interview stores only the goals it used. Never infer a
// missing direction from that subset when the conversation reaches a new axis.
const profiles=await plans()
const characters=story?stories(await rows(join(home,'authors/characters-pilot.jsonl')),prior,corpus):[]
const schedule=story?characters.map(s=>s.agenda):prior
const visitor=id=>{
  if(story)return characters.find(c=>c.person.id===id).person
  const v=corpus.find(v=>v.id===id)
  const p=profiles.find(x=>x.id===id)
  assert(v&&p&&p.split==='train'&&p.brief===v.brief)
  assert.deepEqual(v.bank,p.bank.map(a=>a.id))
  for(const [axis,score] of Object.entries(v.reference))assert.equal(p.reference[axis],score)
  for(const axis of v.bank)assert([1,2,4,5].includes(p.reference[axis]))
  return {...v,reference:p.reference}
}
for(const s of schedule)visitor(s.visitor)
const total=schedule.reduce((n,s)=>n+s.agenda.split(' ').length,0)
const {runtime}=await openModel('wireVSS',{weights:false})
const system='Write only one fictional visitor message in a continuing English chat. Stay in character. Respond to what just happened, not a generic exercise. Return strictly one JSON object with keys say (the actual chat message) and edits (an array for the illustrator). No markdown. Never include private notes, field names or extra dialogue in say.'
const style=brief?briefStyle:'Use a natural conversational voice. Vary the length. A few words are often fine. For a story, give a real detail and stop before 50 words. Do not copy earlier messages. Avoid generic summaries or slogans.'
const boardGuide='In your message, ask for one simple edit or two connected edits to the sketch of this project. Include the exact name of each node that you mention. Invent meaningful, distinct single-word English labels, not numbers. Keep them short. If the board is blank add a node. If it has several nodes, connect them, rename one or change its colour where this follows from the story. Encode the exact intended edits in order in edits as objects with keys op, target, value. Allowed op values: node (target is new label, value null), connect (target is source, value destination), rename (target current label, value new label), colour (target current label, value blue, green or red). Use existing labels exactly, including case. No unnamed nodes, auto-layout or implicit changes.'
const hash=obj=>digest(JSON.stringify(obj))
function requestFor(s,v,current,snapshot,history,kind,ref,i){
  const answering=kind==='both'||kind==='answer'
  const drawing=kind==='both'||kind==='draw'
  const a=definitions.find(a=>a.id===current.axis)
  const direction=k=>{
    const score=v.reference[k.id]
    assert([1,2,4,5].includes(score))
    return score<3?k.low:k.name
  }
  const intended=answering?[a.id]:[]
  if(answering&&i%2===0){
    const b=definitions.find(d=>d.id===v.bank[(i+7)%v.bank.length])
    if(b.id!==a.id)intended.push(b.id)
  }
  const persona=intended.map(k=>direction(definitions.find(d=>d.id===k)))
  const context={person:v.brief,project:s.project,history,openQuestion:current.prompt,board:snapshot}
  const instructions=[]
  if(answering)instructions.push('Answer the actual open question, even if a detour came between. Show a preference for '+persona.join(' and, only if it fits, ')+'. Do this through what happened. Do not name the traits.')
  if(kind==='draw')instructions.push('Defer the personal question for a moment to work on the drawing. Do not answer it yet.')
  if(kind==='knowledge')instructions.push('Take a brief detour. Ask a factual question with the same meaning as this private fact request, in your own words. Keep the exact proper noun or animal name. Tie it to your life naturally. Do not give the answer. '+ref.text)
  instructions.push(drawing?boardGuide:'No drawing request this time. Use an empty edits array.')
  return {intended,system,text:JSON.stringify(context)+'\n'+instructions.join('\n')}
}
function parseVisitor(raw,kind){
  const {say,edits}=JSON.parse(raw)
  assert(typeof say==='string'&&say.trim()&&Array.isArray(edits))
  assert.equal(!!edits.length,kind==='both'||kind==='draw')
  return {say,edits}
}
async function collectionFiles(){
  const sources=[...(six?.sources??[]),...(story?['story.mjs']:[]),...(transport?['writer-json.mjs']:[]),'live.mjs','brief.mjs','character.mjs','record.mjs','../interview/observations.mjs',
    '../interview/briefs.mjs','../interview/opus.mjs','../interview/sol.mjs']
  return Object.fromEntries(await Promise.all(sources.map(async name=>
    [name,digest(await readFile(new URL(name,import.meta.url)))])))
}
// Inspect the scheduled writer requests and state before opening any provider.
async function check(){
  assert(brief,'The schedule check is for the brief design')
  const counts={}
  for(const s of schedule){
    const v=visitor(s.visitor)
    const ref=facts.find(f=>f.id===s.knowledge).reference
    const {state}=story?await emptyProfile(runtime,v):await prepare(runtime,v,4096)
    const current=state.interviewView.questions.at(-1)
    const kinds=s.agenda.split(' ')
    const q=(six?.request??(story?storyRequest:briefRequest))(s,v,current,[],[],kinds[0],ref,0,six?state.interviewView:[])
    const context=JSON.parse(q.text.split('\n')[0])
    assert.equal(context.openQuestion,current?.prompt)
    assert.equal(new Set(context.privateBackground).size,Object.keys(v.reference).length)
    assert.deepEqual(q.intended,[])
    for(const item of [...kinds,...Object.values(s.drawing)])counts[item]=(counts[item]??0)+1
    for(const key of ['short','story','switch','decline','resume','correct'])counts[key]=(counts[key]??0)+s[key].length
  }
  console.log({design,visitors:schedule.length,total,counts,agenda:hash(schedule),
    profiles:hash(schedule.map(s=>visitor(s.visitor).reference))})
}
async function collect(){
  await mkdir(dir)
  const docs=new URL('../../../nlu-demo/docs/',import.meta.url)
  const fetchNetwork=globalThis.fetch
  globalThis.fetch=async (url,options)=>{
    if(!String(url).startsWith('file:'))return fetchNetwork(url,options)
    assert(new URL(url).href.startsWith(docs.href))
    return new Response(await readFile(new URL(url)))
  }
  const {createReader,rvss}=await import('../../../nlu-demo/docs/build/nlu/soplang-nlu.mjs')
  const bytes=await readFile(new URL('build/nlu/rvss.zip',docs))
  assert.equal(digest(bytes),release.files['nlu/rvss.zip'].sha256)
  const reader=await createReader({strategy:rvss,readings:1,modelUrl:Uint8Array.from(bytes).buffer})
  const writer=await openWriter(dir,total,style)
  let rater,corrections,ok=false,done=0,failed=0
  const reports=[],lines=[]
  try{
    rater=await openRater(dir,schedule.flatMap(s=>s.agenda.split(' ')).filter(v=>v==='both'||v==='answer'||v==='open').length)
    if(six)corrections=await six.open(dir,schedule)
    await save('jobs.json',{design,...(six?{corrections:corrections.jobs}:{}),...(transport?{transport:'single-json-block'}:{}),author:writer.id,provider:writer.upstream,model:writer.model,style,rater:rater.id,
      ...(brief?{files:await collectionFiles(),raterContext:story?'reply-and-question-if-open':'question-and-reply',reference:story?'partial-character':'complete-profile'}:{}),
      reader:digest(bytes),profiles:hash(schedule.map(s=>visitor(s.visitor).reference)),agenda:hash(schedule),script:digest(await readFile(import.meta.filename)),total})
    console.log('Registered',writer.id,rater.id,total)
    for(const s of schedule){
      const v=visitor(s.visitor)
      assert.equal(v.split,'train')
      const ref=facts.find(f=>f.id===s.knowledge).reference
      const script={id:s.id,turns:[],...(story?{emptyProfile:true}:{})}
      const history=[]
      let {state}=story?await emptyProfile(runtime,v):await prepare(runtime,v,4096)
      let pack,rejection
      const steps=s.agenda.split(' ')
      for(const [i,kind] of steps.entries()){
        const current=state.interviewView.questions.at(-1)
        const display=state.scene.objects.map(o=>({name:o.label,kind:o.kind,id:o.id,colour:o.colour,from:o.start,to:o.end,
          ...(brief?{x:o.x,size:o.size}:{})}))
        const attempt={id:s.id,index:i+1,kind,question:current}
        try{
          const q=brief?(six?.request??(story?storyRequest:briefRequest))(s,v,current,display,history,kind,ref,i,six?state.interviewView:state.interviewView.observations):
            requestFor(s,v,current,display,history,kind,ref,i)
          attempt.request=q
          const raw=await writer.complete(q,{intended:[],reference:v.reference})
          done++
          const body=transport?JSON.stringify(decode(raw)):raw
          const part=parseVisitor(body,kind)
          attempt.input=digest(part.say)
          if(brief)validateReply(part,body,q,state)
          if(six)six.checkTarget(part,q,attempt)
          const parsed=await reader.propose(part.say)
          part.syntax=parsed.candidates[0]?.sop
          attempt.readerError=parsed.error
          if(!part.syntax)throw Error(parsed.error??'Reader did not return a circuit')
          if(kind==='knowledge')part.reference=ref
          else if(kind==='draw')part.proposal=[]
          else{
            const rating=await rater.rate(part.say,brief?current?.prompt??null:null)
            const proposal=six?await six.propose({state,n:i+1,part,reference:v.reference,rating,attempt,corrections,history}):
              kind==='open'?openingProposal(part,v,rating.scores):brief?briefProposal(state,i+1,part,v.reference,rating.scores):
              propose(current,i+1,part.syntax,Object.fromEntries(q.intended.map(id=>[id,v.reference[id]])),rating.scores)
            part.proposal=proposal.calls
            attempt.rejected=proposal.rejected
          }
          script.turns.push(part)
          // Replay all prior decisions, then commit exactly one additional turn.
          const step=await record(runtime,v,script)
          pack=step.pack
          if(!pack.accepted)throw Error(pack.rejection.reason)
          state=step.state
          const row=pack.turns.at(-1)
          if(i)assert.equal(row.before,history.at(-1).after)
          history.push({question:current?.prompt??null,visitor:part.say,assistant:row.response,after:row.after})
          attempt.after=row.after
        }catch(error){
          rejection={index:i+1,reason:error.message}
          attempt.failure=rejection
          failed++
        }finally{await log('requests.jsonl',attempt)}
        console.log(s.id,i+1,kind,rejection?.reason.slice(0,110)??'committed')
        if(rejection)break
      }
      const completed=!rejection&&steps.length===script.turns.length
      const row={id:s.id,visitor:v.id,split:'train',completed,planned:steps.length,rejection,script,pack}
      lines.push(JSON.stringify(row)+'\n')
      reports.push({id:s.id,visitor:v.id,completed,rejection,planned:steps.length,acceptedTurns:history.length,hash:hash(row)})
      await log('attempts.jsonl',reports.at(-1))
      await writeFile(file(s.id+'.json.gz'),gzipSync(JSON.stringify(row)),{flag:'wx'})
      await writer.progress(done,0)
    }
    const stream=lines.join('')
    await writeFile(file('records.jsonl.gz'),gzipSync(stream),{flag:'wx'})
    await save('manifest.json',{version:2,source:'live',split:'train',policyDecisions:false,sha256:digest(stream),reports})
    ok=true
  }finally{
    await Promise.allSettled([reader.close(),writer.finish(ok?'completed':'failed'),rater?.finish(ok),corrections?.finish(ok)])
    console.log('Author responses',done,'failed interviews',failed)
  }
}
async function verify(){
  const manifest=JSON.parse(await readFile(file('manifest.json')))
  const stream=gunzipSync(await readFile(file('records.jsonl.gz')))
  assert.equal(digest(stream),manifest.sha256)
  const results=stream.toString().trim().split('\n').map(JSON.parse)
  assert.equal(results.length,schedule.length)
  for(const [i,r] of results.entries()){
    assert.equal(hash(r),manifest.reports[i].hash)
    if(r.pack){
      const {pack}=await record(runtime,visitor(r.visitor),r.script)
      assert.deepEqual(JSON.parse(JSON.stringify(pack)),r.pack)
    }
    if(r.completed)assert(r.pack.accepted&&r.pack.turns.length===r.planned)
    else assert(r.rejection)
  }
  console.log('All attempts reproduced',results.length)
}
try{
  if(mode==='check')await check()
  else if(mode==='collect')await collect()
  else await verify()
}finally{await runtime.lib.close()}
