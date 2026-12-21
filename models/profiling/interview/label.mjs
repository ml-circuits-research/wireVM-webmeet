// All alignment is offline. Only the reader's wires and the current state reach the policy.
import {readFile,writeFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {config,home} from './config.mjs'
import {interviewTools} from '../../../wireVMTools/profiling/interview.mjs'
import {inspectReply,interviewContext} from '../interview.mjs'
import {sentences} from '../../common/training/translate.mjs'
const dir=process.argv[2]
const read=async file=>JSON.parse(await readFile(join(dir,file+'.json')))
const ratings=new Map(),visitors=await read('visitors'),controls=await read('controls')
const folders=[home]
if(process.argv.includes('--additional'))folders.push(join(home,'../interview-v4'))
for(const dir of folders)for(const f of (await readdir(join(dir,'anchors'))).sort())if(f.endsWith('.jsonl')){
  for(const {input,scores} of (await readFile(join(dir,'anchors',f),'utf8')).trim().split('\n').map(JSON.parse)){
    if(scores){assert(!ratings.has(input));ratings.set(input,scores)}
  }
}
const tools=interviewTools(config),rows=[],trace=[],stats={},scheduled=new Map()
const ask={type:'tool.profile-ask',args:{action:'action.continue'}}
const index=axis=>config.bank.findIndex(a=>a.id===axis)
function survey(axis){
  if(!axis)return tools
  if(!scheduled.has(axis))scheduled.set(axis,interviewTools(config,[config.bank[index(axis)]]))
  return scheduled.get(axis)
}
for(const v of visitors){
  const stat=stats[v.split]??={replies:0,rated:0,duplicate:0,disagree:0,missing:0,direct:0,inferred:0,empty:0}
  let {world,question}=survey(v.turns[0].axis).execute(tools.initial,0,[],[ask])
  const turns=[]
  for(const [i,t] of v.turns.entries()){
    const view=tools.snapshot(world),{active,values}=interviewContext(config.bank,view)
    assert.equal(active.axis,t.axis)
    assert.equal(question,config.bank[index(t.axis)].question)
    const {syntax,sources}=inspectReply(sentences(t.syntax),i+1)
    const calls=[{type:'tool.profile-close',args:{question:active.id,status:'status.answered'}}]
    const axes=[],rated=ratings.get(t.input)
    assert(rated,t.input)
    stat.replies++
    for(const [axis,score,anchor,direct] of rated){
      stat.rated++
      if(rated.filter(a=>a[0]===axis).length!==1){stat.duplicate++;continue}
      if(Math.sign(score-3)!==Math.sign(v.reference[axis]-3)){stat.disagree++;continue}
      const tokens=anchor.toLowerCase().split(/\s+/u).filter(Boolean)
      const j=syntax.findIndex(w=>w.slots.some(([,k,val])=>k==='str'&&tokens.includes(val.toLowerCase())))
      if(direct&&j<0){stat.missing++;continue}
      const args={axis:'axis.'+axis,score:'score.'+score}
      if(direct){args.source=sources[j].id;stat.direct++}else stat.inferred++
      calls.push({type:direct?'tool.profile-observe':'tool.profile-infer',args})
      axes.push([index(axis),score-1,direct?0:1,direct?j:-1])
    }
    if(!axes.length)stat.empty++
    calls.push(ask)
    const result=survey(v.turns[i+1]?.axis).execute(world,i+1,sources,calls)
    const after=tools.snapshot(result.world)
    assert.equal(after.observations.length-view.observations.length,axes.length)
    assert.equal(after.questions[i].status,'answered')
    assert.equal(after.questions[i+1].prompt,result.question)
    for(const [k,s] of axes)assert(after.observations.some(o=>o.turn===i+1&&o.axis===config.bank[k].id&&o.score===s+1))
    rows.push({visitor:v.id,input:t.input,split:v.split,unseen:t.unseen,first:i===0,count:syntax.length,context:[...values],axes})
    turns.push({question,input:t.input,calls})
    world=result.world
    question=result.question
  }
  trace.push({id:v.id,split:v.split,turns,state:world.toSOP()})
}
for(const c of controls){
  const {syntax}=inspectReply(sentences(c.syntax),1)
  rows.push({editor:c.cap,input:c.input,split:'train',count:syntax.length,axes:[]})
}
console.log(stats)
for(const [name,content] of Object.entries({'config.json':config,'labels.json':rows,'report.json':stats,'trace.jsonl':trace})){
  const body=name.endsWith('jsonl')?content.map(t=>JSON.stringify(t)).join('\n'):JSON.stringify(content)
  await writeFile(join(dir,name),body+'\n',{flag:'wx'})
}
