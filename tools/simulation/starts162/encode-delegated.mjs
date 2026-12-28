// encode-delegated.mjs IN.jsonl OUT.jsonl SKIPPED.jsonl
// Encode delegation contrast rows using syntacticChunker (no syntax reader anywhere)
// and execute the single dialog-reply(choice=speech.ack, source=user) call in the real executor
// under WEBMEET_EXECUTION=20, verifying the board is 100% unchanged.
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
import {aligned,close} from '../../tools/simulation/starts162/chunker-reader.mjs'

if(!process.env.WEBMEET_CHUNKER)throw Error('WEBMEET_CHUNKER must be set')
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

let seen=0,kept=0,dropped=0
const reasons={}
const tally=(m,k)=>{m[k]=(m[k]??0)+1}

for await(const line of createInterface({input:createReadStream(inFile)})){
  if(!line)continue
  const row=JSON.parse(line)
  seen++
  try{
    const read=await aligned(row.say)
    active.host.sourceOrder=true
    active.host.discussionFocus=true
    active.host.composeKnowledge=false
    const state={...start(row.scene),focus:row.focus??''}
    const reading=sentences(read.syntax,read.sourceOrder,read.chunks)
    const tx=request(active,state,reading)
    const expectedInput=sha([tx.enc.features])
    for(const call of row.calls){
      wireTarget(cfg,tx.enc,call)
      await tx.step(call)
    }
    wireTarget(cfg,tx.enc,null)
    const r={...tx.finish(),observations:tx.observations,calls:row.calls,expectedInput}
    assert.deepEqual(r.session.scene.objects,row.scene.objects,'board objects changed')
    assert.equal(r.session.focus??'',row.focus??'','focus changed')
    const outRow={
      ...row,
      scene:r.session.scene,
      syntax:read.syntax,
      sourceOrder:read.sourceOrder,
      chunks:read.chunks,
      expectedInput:r.expectedInput,
      after:r.session.scene,
      afterDigest:sha(r.session.scene),
      afterFocus:r.session.focus??'',
      replySyntax:'',
    }
    await writeLine(out,JSON.stringify(outRow))
    kept++
  }catch(e){
    const msg=String(e.message??e).split('\n')[0].slice(0,120)
    dropped++;tally(reasons,msg)
    await writeLine(skipped,JSON.stringify({id:row.id,parent:row.parent,say:row.say,why:msg}))
  }
}

await Promise.all([new Promise(r=>out.end(r)),new Promise(r=>skipped.end(r))])
await close()
await runtime.lib.close()
console.log(JSON.stringify({in:seen,kept,dropped,reasons}))
process.exit(0)
