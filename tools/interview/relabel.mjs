// Re-annotate the original 45 training visitors only. Preserve original ratings and tests.
import {config} from '../../models/profiling/interview/config.mjs'
import {interviewTools} from '../../wireVMTools/profiling/interview.mjs'
import {dataset} from '../../models/common/release.mjs'
import {ask,record,distribution} from './observations.mjs'
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const home=join(dataset,'datasets/profiling/interview-v6')
const split=JSON.parse(await readFile(new URL('../../models/splits.json',import.meta.url))).interview
const scores=new Map(),syntax=new Map()
const visitors=[]
async function* load(dir,prefix=''){
  for(const f of (await readdir(dir)).sort())if(f.startsWith(prefix)&&f.endsWith('.jsonl')){
    for(const line of (await readFile(join(dir,f),'utf8')).trim().split('\n'))yield JSON.parse(line)
  }
}
for await(const r of load(join(home,'sol-anchors'))){
  if(!r.scores)continue
  assert(!scores.has(r.input))
  assert.equal(r.model,'gpt-6.2-sol')
  scores.set(r.input,r.scores)
}
for(const [src,ids] of [[split.source,split.train],[split.additionalSource,split.additionalTrain]]){
  const dir=join(dataset,'..',src)
  for await(const r of load(join(dir,'syntax')))syntax.set(r.input,r.syntax)
  for await(const v of load(dir,'agent-'))if(ids.includes(v.id))visitors.push(v)
}
assert.equal(visitors.length,45)
assert.equal(scores.size,225)
const tools=interviewTools(config)
const survey=new Map(config.bank.map(a=>[a.id,interviewTools(config,[a])]))
const labels=[],traces=[],rejections={}
for(const v of visitors){
  assert.equal(v.split,'train')
  let {world,question}=survey.get(v.turns[0].axis).execute(tools.initial,0,[],[ask])
  const turns=[]
  for(const [i,t] of v.turns.entries()){
    assert.equal(question,config.bank.find(a=>a.id===t.axis).question)
    const input=createHash('sha256').update(t.say).digest('hex')
    const r=record({tools,world,turn:i+1,reference:v.reference,syntax:syntax.get(input),
      ratings:scores.get(input),visitor:v.id,input,available:survey.get(v.turns[i+1]?.axis)})
    world=r.world
    question=r.question
    turns.push(r.trace)
    labels.push(r.label)
    for(const {reason} of r.trace.rejected)rejections[reason]=(rejections[reason]??0)+1
  }
  traces.push({id:v.id,turns,state:world.toSOP()})
}
const out=join(home,'verified')
const stats={rejections,...distribution(labels)}
await mkdir(out)
for(const [filename,data] of [['labels.json',JSON.stringify(labels)],['traces.jsonl',traces.map(t=>JSON.stringify(t)).join('\n')],
  ['report.json',JSON.stringify(stats,null,2)]]){
  await writeFile(join(out,filename),data+'\n',{flag:'wx'})
}
console.log(JSON.stringify(stats))
