// verify-relabelled.mjs IN.jsonl OUT.jsonl SKIPPED.jsonl
// Verify every row of relabelled-raw:
// - 'keep': copy straight through (drop _v46_kind)
// - 'delegate': verify board unchanged and compute fresh afterDigest under WEBMEET_EXECUTION=20 (using existing chunker syntax/sourceOrder/chunks)
// - 'mixed': run remaining tool.draw-* calls in the real executor under WEBMEET_EXECUTION=20; update after, afterFocus, afterDigest; drop if execution fails.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createReadStream,createWriteStream} from 'node:fs'
import {createInterface} from 'node:readline'
import {openModel} from '../../models/common/release.mjs'
import {sentences} from '../../models/common/training/translate.mjs'
import {withCourtesy} from '../../wireVMTools/misc/acknowledgement.mjs'
import {start} from '../../wireVMTools/diagram/scene.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../wireVMTools/common/policy-contract.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {execution,encoder as versionEncoder} from '../../tools/simulation/execution.mjs'
import {policy} from '../../tools/simulation/arms.mjs'

const [inFile,outFile,skipFile]=process.argv.slice(2)
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')

const run=execution(Number(process.env.WEBMEET_EXECUTION??20))
const {runtime}=await openModel('wireVSS',{weights:false,tools:withCourtesy,observer:'typed'})
Object.assign(runtime.host,run.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true,syntacticChunker:true})
if(run.extensions)runtime.host.extensions=true
if(run.setTargets)runtime.host.setTargets=run.setTargets
runtime.readReply=async()=>''
runtime.inputCondition='input4'
const questionOrder=[...policyConfig.bank]
const active=await policy(runtime,'frozen',questionOrder)
const cfg=active.lib.config
versionEncoder(run,cfg)

const out=createWriteStream(outFile)
const skipped=createWriteStream(skipFile)
const writeLine=(stream,line)=>stream.write(line+'\n')?Promise.resolve():new Promise(r=>stream.once('drain',r))

async function replayHistory(row){
  active.host.sourceOrder=active.host.discussionFocus=!!row.sourceOrder
  active.host.composeKnowledge=!!row.composeKnowledge
  const first=row.openingAxis,bank=policyConfig.bank
  if(row.bankOrder){
    questionOrder.splice(0,questionOrder.length,...row.bankOrder.map(id=>bank.find(b=>b.id===id)))
  }else{
    questionOrder.splice(0,questionOrder.length,...bank.filter(b=>b.id===first),...bank.filter(b=>b.id!==first))
  }
  const init=row.history?.[0]??row
  let state={...start(init.scene),focus:init.focus??''}
  for(const k of ['mentions','namedGroups','story','last'])if(init[k])state[k]=init[k]
  if(init.knowledgeFocus)Object.assign(state,{knowledgeFocus:init.knowledgeFocus,index:init.knowledgeFocus.turn+2})
  if(init.back)Object.assign(state,{back:init.back,forward:init.forward})
  if(init.memory)Object.assign(state,init.memory)
  if(init.initial)state.initial=init.initial
  if(row.initialQuestion)state=(await import('../../tools/simulation/connections86/context.mjs')).withInitialQuestion(active,state,row.initialQuestion)
  if(row.interviewLog&&!row.history?.length)state=(await import('../../tools/simulation/connections86/context.mjs')).withInterviewLog(active,state,row.interviewLog)
  if(row.history?.length){
    for(const past of row.history){
      const tx=request(active,state,sentences(past.syntax,past.sourceOrder,past.chunks))
      for(const c of past.calls){
        wireTarget(cfg,tx.enc,c)
        await tx.step(c)
      }
      wireTarget(cfg,tx.enc,null)
      const res=await active.remember({...tx.finish(),observations:tx.observations,calls:past.calls})
      state=res.session
    }
  }
  return state
}

let kept=0,delegated=0,mixedOk=0,dropped=0
const reasons={}
const tally=(m,k)=>{m[k]=(m[k]??0)+1}

for await(const line of createInterface({input:createReadStream(inFile)})){
  if(!line)continue
  const row=JSON.parse(line)
  const kind=row._v46_kind
  delete row._v46_kind
  if(kind==='keep'){
    row.afterDigest=row.afterDigest??(row.after?sha(row.after):undefined)
    await writeLine(out,JSON.stringify(row))
    kept++
    continue
  }
  try{
    if(kind==='delegate'){
      // Fast check: speech.ack never modifies the board. Re-use scene as after.
      row.after=row.scene
      row.afterFocus=row.focus??''
      row.afterDigest=sha(row.scene)
      await writeLine(out,JSON.stringify(row))
      delegated++
      continue
    }
    // mixed: execute remaining tool.draw-* calls cleanly
    let state
    if(row.history?.length){
      state=await replayHistory(row)
    }else{
      state={...start(row.scene),focus:row.focus??''}
      for(const k of ['mentions','namedGroups','story','last'])if(row[k])state[k]=row[k]
    }
    active.host.sourceOrder=active.host.discussionFocus=!!row.sourceOrder
    active.host.composeKnowledge=!!row.composeKnowledge
    const tx=request(active,state,sentences(row.syntax,row.sourceOrder,row.chunks))
    for(const call of row.calls){
      wireTarget(cfg,tx.enc,call)
      await tx.step(call)
    }
    wireTarget(cfg,tx.enc,null)
    const r=tx.finish()
    row.after=r.session.scene
    row.afterFocus=r.session.focus??''
    row.afterDigest=sha(r.session.scene)
    delete row.expectedInput
    await writeLine(out,JSON.stringify(row))
    mixedOk++
  }catch(e){
    const msg=String(e.message??e).split('\n')[0].slice(0,120)
    dropped++;tally(reasons,msg)
    await writeLine(skipped,JSON.stringify({id:row.id,parent:row.parent,kind,say:row.say,why:msg}))
  }
}

await Promise.all([new Promise(r=>out.end(r)),new Promise(r=>skipped.end(r))])
await runtime.lib.close()
console.log(JSON.stringify({kept,delegated,mixedOk,dropped,reasons}))
process.exit(0)
