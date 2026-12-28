// reread-chunker.mjs IN.jsonl OUT.jsonl SKIPPED.jsonl [REPLACED.txt] [LIMIT]
// Re-encode pre-built training rows (know, old, old-back, remarks-back, repaired) from their text using
// syntacticChunker (no syntax reader anywhere). Upgrades courtesy-only speech.ack rows using courtesy.py's kind().
// Verifies every kept row in the real executor under WEBMEET_EXECUTION and records every dropped row with its reason.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {createReadStream,createWriteStream,readFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {openModel} from '../../../models/common/release.mjs'
import {editorExecution} from '../../../models/common/editor-execution.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {withCourtesy} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {execution,encoder as versionEncoder} from '../execution.mjs'
import {policy} from '../arms.mjs'
import {aligned,close} from './chunker-reader.mjs'

if(!process.env.WEBMEET_CHUNKER)throw Error('WEBMEET_CHUNKER must be set')
const [inFile,outFile,skipFile,replacedFile,limitArg]=process.argv.slice(2)
const replaced=replacedFile&&replacedFile!=='/dev/null'&&replacedFile!=='-'?new Set(readFileSync(replacedFile,'utf8').split(/\s+/).filter(Boolean)):new Set()
const limit=limitArg?Number(limitArg):Infinity
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const courtesies={greeting:'speech.greet',thanks:'speech.thanks',praise:'speech.enjoy',apology:'speech.patience',complaint:'speech.repair',farewell:'speech.bye'}

// Persistent helper calling tools/simulation/starts162/courtesy.py's kind() so there is one source of truth.
let pyProc,pyLines
function courtesyKind(text){
  if(!pyProc){
    const dir=new URL('.',import.meta.url).pathname
    pyProc=spawn('python3',['-u','-c',`import sys,json; sys.path.insert(0,${JSON.stringify(dir)}); import courtesy\nfor l in sys.stdin: print(json.dumps(courtesy.kind(json.loads(l))), flush=True)`],{stdio:['pipe','pipe','inherit']})
    pyLines=createInterface({input:pyProc.stdout})[Symbol.asyncIterator]()
  }
  pyProc.stdin.write(JSON.stringify(text)+'\n')
  return pyLines.next().then(({value})=>JSON.parse(value))
}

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

const recorded1=editorExecution()
function asRecorded(on){
  for(const host of new Set([runtime.host,active.host])){
    for(const key of Object.keys(run.host))delete host[key]
    Object.assign(host,structuredClone(on?recorded1:run.host))
    host.syntacticChunker=!on
    if(on)host.inputView={world:'rest',requests:false,replies:false}
  }
  if(on)delete cfg.words
  else versionEncoder(run,cfg)
}

async function runCalls(state,reading,calls){
  const tx=request(active,state,reading)
  const expectedInput=sha([tx.enc.features])
  for(const call of calls){
    wireTarget(cfg,tx.enc,call)
    await tx.step(call)
  }
  wireTarget(cfg,tx.enc,null)
  return {...tx.finish(),observations:tx.observations,calls,expectedInput}
}

function classifyError(msg){
  if(/Missing or incompatible reference literal\./.test(msg))return 'missing literal candidate'
  if(/Missing or incompatible reference/.test(msg))return 'missing non-literal reference'
  if(/afterDigest|after scene|Expected values to be strictly deep-equal/.test(msg))return 'after scene differs'
  if(/Rejected reading/.test(msg))return 'empty chunker reading'
  return msg.split('\n')[0].slice(0,70)
}

const out=createWriteStream(outFile)
const skipped=createWriteStream(skipFile)
const writeLine=(stream,line)=>stream.write(line+'\n')?Promise.resolve():new Promise(r=>stream.once('drain',r))

let seen=0,nReplaced=0,kept=0,dropped=0
const reasons={},courtesyCounts={}
const tally=(map,k)=>{map[k]=(map[k]??0)+1}

for await(const line of createInterface({input:createReadStream(inFile)})){
  if(!line)continue
  const row=JSON.parse(line)
  if(replaced.has(row.parent)){nReplaced++;continue}
  if(seen>=limit)break
  seen++
  if(row.calls.some(c=>c.type==='tool.profile-observe')){
    dropped++;tally(reasons,'profile-observe needs syntax source')
    await writeLine(skipped,JSON.stringify({id:row.id,parent:row.parent,say:row.say,why:'profile-observe needs syntax source'}))
    continue
  }
  let calls=row.calls
  if(calls.length===1&&calls[0].type==='tool.dialog-reply'&&calls[0].args?.choice==='speech.ack'&&calls[0].args?.source==='user'){
    const k=await courtesyKind(row.say)
    if(k&&courtesies[k]){
      calls=[{type:'tool.dialog-reply',args:{choice:courtesies[k],source:'user'}}]
      tally(courtesyCounts,k)
    }
  }
  const rules=active.host.parameterRules
  try{
    const read=await aligned(row.say)
    active.host.sourceOrder=true
    active.host.discussionFocus=true
    active.host.composeKnowledge=!!row.composeKnowledge
    const first=row.openingAxis
    if(row.bankOrder){
      questionOrder.splice(0,questionOrder.length,...row.bankOrder.map(id=>policyConfig.bank.find(b=>b.id===id)))
    }else{
      questionOrder.splice(0,questionOrder.length,...policyConfig.bank.filter(b=>b.id===first),...policyConfig.bank.filter(b=>b.id!==first))
    }
    const init=row.history?.[0]??row
    let state={...start(init.scene),focus:init.focus??'',...(init.mentions?{mentions:init.mentions}:{}),...(init.namedGroups?{namedGroups:init.namedGroups}:{}),...(init.story?{story:init.story}:{}),...(init.back?{back:init.back,forward:init.forward}:{}),...(init.memory??{}),...(init.initial?{initial:init.initial}:{})}
    if(row.initialQuestion){
      const {withInitialQuestion}=await import('../connections86/context.mjs')
      state=withInitialQuestion(active,state,row.initialQuestion)
    }
    if(row.interviewLog&&!row.history?.length){
      const {withInterviewLog}=await import('../connections86/context.mjs')
      state=withInterviewLog(active,state,row.interviewLog)
    }
    if(row.history?.length){
      asRecorded(true)
      for(const past of row.history){
        const pastRules=past.receipts&&!past.receipts.some(r=>r.resolution)?{}:recorded1.parameterRules
        for(const host of new Set([runtime.host,active.host]))host.parameterRules=structuredClone(pastRules)
        assert.deepEqual(past.scene,state.scene)
        assert.equal(past.focus??'',state.focus)
        const res=await active.remember(await runCalls(state,sentences(past.syntax,past.sourceOrder,past.chunks),past.calls))
        assert.deepEqual(past.after,res.session.scene)
        if(past.afterDigest)assert.equal(sha(res.session.scene),past.afterDigest)
        state=res.session
      }
      asRecorded(false)
    }
    assert.deepEqual(state.scene,row.scene)
    assert.equal(state.focus,row.focus??'')
    const reading=sentences(read.syntax,read.sourceOrder,read.chunks)
    if(row.rulesOff)active.host.parameterRules={...rules,...Object.fromEntries(row.rulesOff.map(k=>[k,false]))}
    const r=await runCalls(state,reading,calls)
    active.host.parameterRules=rules
    if(row.afterDigest)assert.equal(sha(r.session.scene),row.afterDigest,'afterDigest mismatch')
    else assert.deepEqual(r.session.scene,row.after,'after scene mismatch')
    const outRow={...row,calls,syntax:read.syntax,sourceOrder:read.sourceOrder,chunks:read.chunks,expectedInput:r.expectedInput}
    delete outRow.legacyReceipt
    delete outRow.expectedStart
    await writeLine(out,JSON.stringify(outRow))
    kept++
  }catch(e){
    if(row.history?.length)asRecorded(false)
    active.host.parameterRules=rules
    const rawMsg=String(e.message??e).split('\n')[0].slice(0,120)
    const reason=classifyError(rawMsg)
    dropped++;tally(reasons,reason)
    await writeLine(skipped,JSON.stringify({id:row.id,parent:row.parent,say:row.say,why:reason,detail:rawMsg}))
  }
}

await Promise.all([new Promise(r=>out.end(r)),new Promise(r=>skipped.end(r))])
if(pyProc)pyProc.kill()
await close()
await runtime.lib.close()
console.log(JSON.stringify({in:seen,replaced:nReplaced,kept,dropped,courtesy:courtesyCounts,reasons}))
process.exit(0)
