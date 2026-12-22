// Every teaching prefix is generated from its frozen graph, never from the wording.
import {existsSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {assert,section,store,load,file,readPacket,usable,graph,digest,check} from './core.mjs'
import {call,nodes,edges,name,target,empty} from '../backward31/core.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policy} from '../arms.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {dump} from '../../../wireVMTools/common/state.mjs'
import {readReply,readerHash,closeReader} from '../exchanges/reader.mjs'

const root=section('writer')
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const config=active.lib.config
function supervision(plan){
  let scene=empty()
  const calls=[]
  for(const label of plan.labels){
    calls.push(call(undefined,'add',label))
    scene=target(scene,[[-1,'add',label]])
  }
  const items=nodes(scene)
  for(const [from,to] of plan.arrows){
    const i=plan.labels.indexOf(from),j=plan.labels.indexOf(to)
    assert(i!==j&&i>=0&&j>=0)
    calls.push(call(items[i],'arrow',items[j]))
    scene=target(scene,[[i,'arrow',j]])
  }
  return {goal:scene,calls}
}
async function replay(candidate){
  const {id,p,receipt,answer}=candidate
  const state=start(empty())
  const {goal,calls}=supervision(p)
  const t={id,parent:p.id,turn:0,split:'train',code:p.code,policy:'none',decisions:0,
    readerHash,writer:receipt,menu:config.dataset,focus:state.focus,scene:state.scene,history:[],
    initialSOP:dump(active.host,state),goal,calls,targets:[],valid:false}
  let stage='writer'
  try{
    if(!usable(candidate))throw Error(candidate.error??'Missing authored message')
    t.say=answer.say
    stage='reading'
    t.syntax=await readReply(t.say)
    assert(t.syntax?.trim())
    stage='open'
    const tx=request(active,state,sentences(t.syntax))
    t.context=tx.enc.context
    assert.equal(t.context.condition,'input4')
    assert.equal(t.context.history,0)
    const current=tx.enc.features.length
    t.worldClasses=tx.enc.types.slice(config.public.length,config.public.length+tx.enc.worldCount)
    t.published=tx.observations
    for(const c of calls){
      stage='pointer'
      t.targets.push(wireTarget(config,tx.enc,c))
      stage='step'
      await tx.step(c)
    }
    t.targets.push(wireTarget(config,tx.enc,null))
    t.positions=[current,tx.enc.features.length]
    stage='commit'
    const outcome=await active.remember({...tx.finish(),calls,observations:tx.observations})
    const {session,presentation,replySyntax}=outcome
    assert(!session.pending&&!outcome.error)
    t.after=session.scene
    t.afterSOP=dump(active.host,session)
    t.afterFocus=session.focus
    stage='state'
    assert.deepEqual(t.after,goal)
    const actual=graph(nodes(t.after).map(o=>o.label),edges(t.after).map(e=>[name(t.after,e.start),name(t.after,e.end)]))
    assert.deepEqual(actual,graph(p.labels,p.arrows))
    stage='response'
    t.reply=presentation.text
    t.replySyntax=replySyntax
    assert(t.reply?.trim()&&t.replySyntax?.trim())
    assert.equal(session.transcript.length,1)
    t.exchange=session.transcript[0]
    assert(t.exchange.request.length&&t.exchange.reply.length)
    t.dialogue=[{speaker:'user',text:t.say,syntax:t.syntax},{speaker:'assistant',text:t.reply,syntax:t.replySyntax}]
    t.valid=true
  }catch(e){
    t.failure={stage,error:e.message,trace:e.stack}
  }
  return t
}
const jobs=load(root+'inputs.jsonl')
const pending=new Set(jobs)
const watch=process.argv.includes('--follow')
let total=0,valid=0
try{
  while(pending.size){
    let progressed=false
    for(const row of pending){
      if(!existsSync(file(root+'part-'+row.i+'.jsonl'))){
        assert(watch,'Missing author receipt '+row.i)
        continue
      }
      const path=root+'replay/'+row.i+'.jsonl'
      const results=[]
      for(const item of readPacket('writer',row))results.push(await replay(item))
      if(existsSync(file(path))){
        const original=load(path)
        assert.equal(digest(results),digest(original))
      }else store(path,results)
      total+=results.length
      valid+=results.filter(t=>t.valid).length
      console.log('part',row.i,'valid',valid,'total',total,'failures',
        results.filter(t=>!t.valid).map(t=>[t.id,t.failure.stage,t.failure.error]))
      pending.delete(row)
      progressed=true
    }
    if(!progressed&&pending.size)await delay(3000)
  }
  console.log(check?'checked':'recorded',valid,total)
}finally{
  await closeReader()
  await runtime.lib.close()
}
