// Training data only. Verify both contexts with the same executor and no policy weights.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {sentences,translator,pair} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {parseProgram} from '../../../wireVMTools/common/vm.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {get,serialize} from '../../../wireVMTools/common/wires.mjs'
import {ask} from '../../interview/observations.mjs'
import {digest} from '../../interview/sol.mjs'
import {home} from '../record.mjs'
import {policy} from '../arms.mjs'

const lines=b=>b.toString().trimEnd().split('\n').map(JSON.parse)
const hash=x=>digest(JSON.stringify(x))
const bank=new Map(policyConfig.bank.map(q=>[q.id,q]))
const folder=new URL('../../../tests/lineage/simulation/interleaved/',import.meta.url)
const board=s=>[s.scene,s.focus,s.pending,s.back,s.forward,s.initial]
const facts=s=>s.current.select('dialog.claim').map(w=>
  ['subject','field','value','polarity'].map(key=>get(w,key)))
const profile=s=>({
  observations:s.interviewView.observations.map(({axis,basis,score,source})=>[axis,basis,score,source]),
  questions:s.interviewView.questions.map(({axis,prompt,status})=>[axis,prompt,status]),
  axes:s.interviewView.axes
})
function begin(active,state){
  const tools=active.interview
  const {world}=tools.execute(tools.initial,0,[],[ask])
  return {...state,interview:world,interviewView:tools.snapshot(world)}
}
function labels(t,state){
  const q=state.interviewView.questions.at(-1)
  assert(q.status===null&&q.prompt===t.open.prompt&&q.axis===t.open.axis)
  const index=state.index/2+1
  return t.steps.map(({call})=>{
    const {type,args}=call
    if(type==='tool.profile-close'){
      assert.equal(args.question,t.open.id)
      return {type,args:{...args,question:q.id}}
    }
    if(type==='tool.profile-observe'){
      const first='source.'+t.index+'.'
      assert(args.source.startsWith(first))
      return {type,args:{...args,source:'source.'+index+'.'+args.source.slice(first.length)}}
    }
    return call
  })
}
function decode(runtime,convert,row,code){
  assert.equal(row.split,'train')
  if(code==='K'){
    assert.equal(row.module,'knowledge')
    return {calls:parseProgram(row.calls),syntax:row.syntax,expected:row.expected}
  }
  let data
  const result=pair(runtime.host,runtime.lib,convert,[row],({current,translated})=>{
    assert.equal(current.index,0)
    data={current,calls:translated,syntax:row.syntax}
  })
  assert(!result.failed,JSON.stringify(result.failed))
  assert(data.calls.every(c=>code==='D'?runtime.tools.owner(c.type)==='diagram':c.type==='tool.frame-set'))
  return data
}
async function execute(active,state,syntax,calls){
  const tx=request(active,state,sentences(syntax))
  for(const call of calls)await tx.step(call)
  return {enc:tx.enc,...tx.finish()}
}

export async function prepare(runtime,sessions,arm,locked=true){
  const bytes=await readFile(new URL('../../../runs/interleaved-sources/cases.jsonl',import.meta.url))
  assert.equal(digest(bytes),'6eea2e530655be323b57ba7d906fd64ea4df1db4367a6082e78acac96601350a')
  const assignments=lines(bytes)
  assert.equal(assignments.length,sessions.length)
  const validation=locked?lines(await readFile(new URL(arm+'.jsonl',folder))):null
  const convert=translator(runtime.lib)
  const extra=[]
  const available=[]
  const interview=await policy(runtime,'frozen',available)
  const single=[]
  const other=await policy(runtime,'frozen',single)
  async function episode(i,one=execute){
    const s=sessions[i],task=assignments[i]
    const nested=arm==='interleaved'
    assert(nested||arm==='separate')
    assert(s.source===task.source&&s.split==='train'&&s.accepted)
    const evidence={source:s.source,visitor:s.visitor,at:task.at,codes:task.codes,events:[],
      commands:task.commands.map(r=>({source:r.source,key:r.session,hash:hash(r)}))}
    const episodeRows=[],controls=[]
    const batch=task.commands.map((r,j)=>decode(runtime,convert,r,task.codes[j]))
    const base=batch[task.codes.indexOf('D')]?.current??start(initial([]))
    available.splice(0,available.length,...s.seed.map(k=>bank.get(k)))
    let state=begin(interview,nested?base:start(initial([])))
    async function play(active,prior,syntax,calls,kind){
      const result=await one(active,prior,syntax,calls)
      evidence.events.push({kind,syntax:digest(syntax),calls:hash(calls),positions:result.enc.features.length,
        history:prior.interviewHistory?.length??0,board:hash(board(result.session)),
        facts:hash(facts(result.session)),profile:hash(profile(result.session)),
        open:result.session.interviewView.questions.at(-1).axis,
        wires:hash(result.enc.features)})
      assert(result.enc.features.length<=4096)
      return result
    }
    for(const [j,t] of s.turns.entries()){
      if(j===task.at){
        single.splice(0,single.length,bank.get(t.open.axis))
        const active=nested?interview:other
        let current=nested?state:begin(active,base)
        for(const [k,b] of batch.entries()){
          const kind=task.codes[k]
          const actual=await play(active,current,b.syntax,b.calls,kind)
          assert.equal(current.interview.toSOP(),actual.session.interview.toSOP())
          assert.equal(actual.session.interviewView.questions.at(-1).prompt,t.open.prompt)
          assert.equal(actual.session.interviewView.questions.at(-1).status,null)
          if(kind==='K')assert.equal(actual.response,b.expected)
          else{
            const ref=await execute(other,begin(other,b.current),b.syntax,b.calls)
            if(kind==='D')assert.deepEqual(board(actual.session),board(ref.session))
            else assert.deepEqual(facts(actual.session).slice(-b.calls.length),facts(ref.session).slice(-b.calls.length))
          }
          if(kind!=='D')assert.deepEqual(board(current),board(actual.session))
          controls.push({enc:actual.enc,targets:actual.targets})
          current=actual.session
        }
        if(nested)state=current
      }
      const result=await play(interview,state,t.syntax,labels(t,state),'reply')
      assert.equal(result.response,t.response)
      assert.deepEqual(board(state),board(result.session))
      if(j>=task.at&&nested)assert.deepEqual(facts(state),facts(result.session))
      const added=result.session.interviewView.observations.slice(state.interviewView.observations.length)
      const targets=t.steps.map(x=>x.call).filter(c=>c.args.score).map(c=>[c.args.axis,c.args.score,
        c.type==='tool.profile-observe'?'stated':'inferred',c.args.source?.slice(('source.'+t.index+'.').length)??null])
      assert.deepEqual(added.map(a=>['axis.'+a.axis,'score.'+a.score,a.basis,a.source]),targets)
      assert.equal(result.session.interviewView.questions.at(-2).status,'answered')
      state=result.session
      episodeRows.push({enc:result.enc,targets:result.targets})
    }
    assert.equal(controls.length,task.commands.length)
    if(!nested)assert.equal(state.interview.toSOP(),s.final.profile)
    if(locked)assert.deepEqual(evidence,validation[i])
    extra[i]=controls
    return {rows:episodeRows,evidence}
  }
  return {episode,extra,count:assignments.reduce((s,r)=>s+r.commands.length,0),digest:hash(validation)}
}
async function check(){
  const sessions=[]
  for(const suffix of ['008','016']){
    const path=join(home,'batches','tables-v1-'+suffix)
    const raw=gunzipSync(await readFile(join(path,'records.jsonl.gz')))
    assert.equal(digest(raw),JSON.parse(await readFile(join(path,'manifest.json'))).sha256)
    sessions.push(...lines(raw))
  }
  assert.equal(sessions.length,229)
  const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
  try{
    const arms=['separate','interleaved']
    const notes={}
    for(const arm of arms){
      const job=await prepare(runtime,sessions,arm,false)
      notes[arm]=[]
      for(const i of sessions.keys()){
        const {evidence}=await job.episode(i)
        notes[arm].push(evidence)
        if(i%40===0)console.log(arm,i)
      }
      assert.equal(job.count,380)
    }
    for(const [i,r] of notes.separate.entries()){
      const actual=notes.interleaved[i]
      for(const key of ['visitor','source','commands','codes','at'])assert.deepEqual(actual[key],r[key])
      for(const [j,e] of r.events.entries()){
        const current=actual.events[j]
        assert(e.kind===current.kind&&e.syntax===current.syntax&&e.open===current.open)
        if(e.kind==='reply')assert.equal(current.profile,e.profile)
        else assert.deepEqual([current.calls,current.board,current.facts],[e.calls,e.board,e.facts])
      }
    }
    for(const arm of arms){
      const data=notes[arm].map(r=>JSON.stringify(r)+'\n').join('')
      const p=new URL(arm+'.jsonl',folder)
      if(process.argv[2]==='write')await writeFile(p,data,{flag:'wx'})
      else assert.equal(await readFile(p,'utf8'),data)
      console.log(arm,hash(notes[arm]))
    }
  }finally{await runtime.lib.close()}
}
if(import.meta.main)await check()
