// Offline training branches. Never called from the inference path.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {openModel} from '../../models/common/release.mjs'
import {sentences,translator,pair} from '../../models/common/training/translate.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {parseProgram} from '../../wireVMTools/common/vm.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {restore} from '../../wireVMTools/common/state.mjs'
import {serialize} from '../../wireVMTools/common/wires.mjs'
import {ask} from '../interview/observations.mjs'
import {digest} from '../interview/sol.mjs'
import {home} from './record.mjs'
import {policy} from './arms.mjs'

const ref=new URL('../../tests/lineage/simulation/return/',import.meta.url)
const lines=b=>b.toString().trimEnd().split('\n').map(JSON.parse)
const hash=x=>digest(JSON.stringify(x))
const bank=policyConfig.bank
const byPrompt=new Map(bank.map(q=>[q.question,q]))
const profile=s=>({
  axes:s.interviewView.axes,
  questions:s.interviewView.questions.map(({axis,prompt,status})=>({axis,prompt,status})),
  observations:s.interviewView.observations.map(({axis,score,basis,source})=>({axis,score,basis,source}))
})
const board=s=>[s.scene,s.focus,s.pending,s.back,s.forward,s.initial,s.last]
function original(runtime,convert,editor){
  let data
  const result=pair(runtime.host,runtime.lib,convert,editor,({current,translated,row})=>{
    assert(row.split==='train'&&row.example!=='context'&&current.index===0)
    data={current,calls:translated,syntax:row.syntax}
  })
  assert(!result.failed,JSON.stringify(result.failed))
  return data
}

export async function returns(runtime,sessions){
  const path=new URL('../../runs/lexical-v1/rehearsal.jsonl',import.meta.url)
  const raw=await readFile(path)
  const pin=JSON.parse(await readFile(new URL('../../tests/lineage/lexical-v1/rehearsal.json',import.meta.url)))
  assert.equal(digest(raw),pin.sha256)
  const editors=lines(raw)
  const ids=[]
  for(const [i,g] of editors.entries()){
    const row=g[0]
    if(g.length!==1||row.module||row.example==='context')continue
    assert(row.split==='train')
    const calls=parseProgram(row.calls)
    if(!calls.length||!calls.every(c=>runtime.tools.owner(c.type)==='diagram'))continue
    const current=restore(runtime.host,row.initial_world)
    if(current.index===0)ids.push(i)
  }
  ids.sort((a,b)=>hash([731,a]).localeCompare(hash([731,b]),'en'))
  const cases=sessions.flatMap((s,i)=>s.turns.map((_,k)=>({i,k})))
  assert(cases.length===510&&ids.length>=cases.length)
  const available=[]
  const active=await policy(runtime,'frozen',available)
  const tools=active.interview
  const convert=translator(runtime.lib)
  const choose=prompt=>{
    assert(byPrompt.has(prompt))
    available.splice(0,available.length,byPrompt.get(prompt))
  }
  return async n=>{
    const {i,k}=cases[n]
    const s=sessions[i],t=s.turns[k],group=editors[ids[n]]
    const {current,calls,syntax}=original(runtime,convert,group)
    const evidence={visitor:s.visitor,index:k,rehearsal:ids[n],group:hash(group),reply:hash(t)}
    async function play(state,reading,program,slot){
      const tx=request(active,state,sentences(reading))
      const input=hash([tx.stateWires,tx.inputWires,tx.markers].map(rows=>rows.map(serialize)))
      for(const c of program)await tx.step(c)
      const result=tx.finish()
      if(slot)evidence[slot]={input,calls:hash(program),positions:tx.enc.features.length,
        board:hash(board(result.session)),profile:hash(profile(result.session))}
      return result
    }
    const plain=await play(current,syntax,calls)
    choose(s.turns[0].open.prompt)
    const {world}=tools.execute(tools.initial,0,[],[ask])
    let state={...current,interview:world,interviewView:tools.snapshot(world)}
    for(const prev of s.turns.slice(0,k)){
      assert.equal(state.interviewView.questions.at(-1).prompt,prev.open.prompt)
      choose(prev.response)
      const result=await play(state,prev.syntax,prev.steps.map(x=>x.call))
      assert.equal(result.response,prev.response)
      state=result.session
    }
    assert.equal(state.interviewView.questions.at(-1).prompt,t.open.prompt)
    assert.equal(state.interviewView.questions.at(-1).status,null)
    const drawing=await play(state,syntax,calls,'drawing')
    assert.deepEqual(board(drawing.session),board(plain.session))
    assert.equal(drawing.svg,plain.svg)
    assert.equal(drawing.response,plain.response)
    assert.equal(drawing.session.interview.toSOP(),state.interview.toSOP())
    assert.equal(drawing.session.interviewHistory.length,k+1)
    choose(t.response)
    const prior=t.steps.map(x=>x.call)
    const next=prior.map(c=>{
      if(c.type!=='tool.profile-observe')return c
      const source=c.args.source
      const old='source.'+(k+1)+'.'
      assert(source.startsWith(old))
      return {type:c.type,args:{...c.args,source:'source.'+(k+2)+'.'+source.slice(old.length)}}
    })
    const before=await play(state,t.syntax,prior,'before')
    const after=await play(drawing.session,t.syntax,next,'after')
    assert.equal(before.response,t.response)
    assert.equal(after.response,t.response)
    assert.deepEqual(board(before.session),board(state))
    assert.deepEqual(board(after.session),board(drawing.session))
    assert.deepEqual(profile(before.session),profile(after.session))
    assert.equal(after.session.interviewView.questions.at(-2).status,'answered')
    evidence.changed=hash(board(state))!==hash(board(drawing.session))
    return {evidence,active,draw:{state,syntax,calls},before:{state,syntax:t.syntax,calls:prior},
            after:{state:drawing.session,syntax:t.syntax,calls:next}}
  }
}
async function prepare(){
  const dir=join(home,'batches/consensus-v1')
  const raw=gunzipSync(await readFile(join(dir,'records.jsonl.gz')))
  const m=JSON.parse(await readFile(join(dir,'manifest.json')))
  assert.equal(m.sha256,digest(raw))
  const sessions=lines(raw)
  assert(sessions.every(s=>s.accepted&&s.split==='train'))
  const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
  try{
    const make=await returns(runtime,sessions)
    const audit=[]
    for(let i=0;i<510;i++)audit.push((await make(i)).evidence)
    const data=audit.map(x=>JSON.stringify(x)+'\n').join('')
    const path=new URL('assignments.jsonl',ref)
    if(process.argv[2]==='write')await writeFile(path,data,{flag:'wx'})
    else assert((await readFile(path,'utf8'))===data)
    console.log(digest(data),audit.length,audit.filter(x=>x.changed).length)
  }finally{await runtime.lib.close()}
}
if(import.meta.main)await prepare()

// Adapter used only by the joint trainer. The extra calls in the returned
// batch are the identical drawing examples for the two context conditions.
export async function returnTraining(runtime,sessions,index,complete,branch){
  assert(branch==='before'||branch==='after')
  const make=await returns(runtime,sessions)
  const data=await readFile(new URL('assignments.jsonl',ref))
  const checksum=digest(data)
  assert.equal(checksum,'288e3dd7d3ec8cd62994d963503403e415e58e87b14bf2553afb6ef881ae42a3')
  const locked=lines(data)
  const count=sessions.length
  assert(count===102&&index.length===count&&complete.length===510)
  // All axes, observation labels, operation positions and masks match.
  // Actual wire handles and positions below are regenerated by the VM.
  index.push(...index.slice())
  complete.push(...complete.slice())
  const drawings=[]
  async function answers(i,one){
    assert(i>=0&&i<count)
    const rows=[]
    for(let k=0;k<5;k++){
      const id=5*i+k
      const t=await make(id)
      assert.deepEqual(t.evidence,locked[id])
      const encode=r=>one(t.active,r.state,r.syntax,r.calls)
      const reply=await encode(t[branch])
      assert.equal(reply.response,sessions[i].turns[k].response)
      assert.equal(reply.enc.features.length,t.evidence[branch].positions)
      rows.push(reply)
      const {enc,targets}=await encode(t.draw)
      assert.equal(enc.features.length,t.evidence.drawing.positions)
      drawings.push({enc,targets})
    }
    return rows
  }
  function controls(i){
    assert.equal(drawings.length,locked.length)
    const rows=drawings.slice(i*5,i*5+5)
    assert.equal(rows.length,5)
    return rows
  }
  return {checksum,answers,controls}
}
