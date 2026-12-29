// encode-delegated.mjs IN.jsonl OUT_DIR_OR_FILE SKIPPED.jsonl [SHARDS=4]
// Encode delegation contrast rows using syntacticChunker (no syntax reader anywhere)
// and execute the single dialog-reply(choice=speech.ack, source=user) call in the real executor
// under WEBMEET_EXECUTION=20, verifying the board is 100% unchanged.
// Also emits individual split-part rows (-pK-t0-s, split:true) when messageReading() splits a message.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createReadStream,createWriteStream,mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {loadChunker} from '../../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {chunkReading,messageReading} from '../../../models/common/chunker-reading.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {withCourtesy} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {execution,encoder as versionEncoder} from '../execution.mjs'
import {policy} from '../arms.mjs'
import {packReading,close} from './chunker-reader.mjs'
import {sentences} from './translate.mjs'

if(!process.env.WEBMEET_CHUNKER)throw Error('WEBMEET_CHUNKER must be set')
const [inFile,outArg,skipFile,shardsArg='4']=process.argv.slice(2)
const isFileOut=outArg.endsWith('.jsonl')
const nShards=isFileOut?1:Math.max(1,Number(shardsArg)||4)
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')

const chunker=await loadChunker(readFileSync(process.env.WEBMEET_CHUNKER))
const run=execution(Number(process.env.WEBMEET_EXECUTION??20),process.env.WEBMEET_SHOWN?JSON.parse(readFileSync(process.env.WEBMEET_SHOWN,'utf8')):undefined)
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

let outs=[]
if(isFileOut){
  outs=[createWriteStream(outArg)]
}else{
  mkdirSync(outArg,{recursive:true})
  outs=Array.from({length:nShards},(_,i)=>createWriteStream(join(outArg,`rows-${i}.jsonl`)))
}
const skipped=createWriteStream(skipFile)
const writeLine=(stream,line)=>stream.write(line+'\n')?Promise.resolve():new Promise(r=>stream.once('drain',r))

async function runDelegation(state,say,read,calls,meta){
  active.host.sourceOrder=true
  active.host.discussionFocus=true
  active.host.composeKnowledge=false
  const reading=sentences(read.syntax,read.sourceOrder,read.chunks)
  const tx=request(active,state,reading)
  const expectedInput=sha([tx.enc.features])
  for(const call of calls){
    wireTarget(cfg,tx.enc,call)
    await tx.step(call)
  }
  wireTarget(cfg,tx.enc,null)
  const r={...tx.finish(),observations:tx.observations,calls,expectedInput}
  assert.deepEqual(r.session.scene.objects,state.scene.objects,'board objects changed')
  if(process.env.ALLOW_FOCUS!=='1')assert.equal(r.session.focus??'',state.focus??'','focus changed')
  return {
    id:meta.id,
    parent:meta.parent,
    writer:meta.writer,
    kind:meta.kind,
    history:[],
    reply:'Understood.',
    split:'train',
    part:meta.split?'split':'whole',
    say,
    calls,
    focus:state.focus??'',
    scene:r.session.scene,
    syntax:read.syntax,
    sourceOrder:read.sourceOrder,
    chunks:read.chunks,
    expectedInput:r.expectedInput,
    after:r.session.scene,
    afterDigest:sha(r.session.scene),
    afterFocus:r.session.focus??'',
    replySyntax:''
  }
}

function sceneOf(row){
  if(row.scene&&Array.isArray(row.scene.objects))return row.scene
  const nodes=(row.board?.nodes??[]).map(n=>typeof n==='string'?[n,'blue']:[n.label,n.colour||'blue'])
  return initial(nodes)
}

let seen=0,kept=0,splitKept=0,dropped=0
const reasons={}
const tally=(m,k)=>{m[k]=(m[k]??0)+1}

for await(const line of createInterface({input:createReadStream(inFile)})){
  if(!line)continue
  const row=JSON.parse(line)
  const say=row.say??row.turns?.[0]?.say??''
  const calls=row.calls??row.turns?.[0]?.calls??[{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}]
  const parent=row.parent??row.id
  const writer=row.writer??'delegation187'
  const kind=row.kind??'delegated'
  const baseId=row.id.endsWith('-w')||row.id.endsWith('-s')?row.id:`${row.id}-0-t0-w`
  const state={...start(sceneOf(row)),focus:row.focus??''}
  const shardIdx=seen%nShards
  seen++
  try{
    const chunked=chunker.read(say)
    const read=packReading(chunkReading(say,chunked))
    const outRow=await runDelegation(state,say,read,calls,{id:baseId,parent,writer,kind,split:false})
    await writeLine(outs[shardIdx],JSON.stringify(outRow))
    kept++
    const mParts=messageReading(say,chunked)
    if(mParts.length>1){
      for(let p=0;p<mParts.length;p++){
        const part=mParts[p]
        const partSay=part.sourceOrder.map(o=>o.value).join(' ')
        if(!partSay.trim())continue
        try{
          const partRead=packReading([part])
          const sRow=await runDelegation(state,partSay,partRead,calls,{
            id:`${parent}-p${p}-t0-s`,parent,writer,kind:`${kind}-part`,split:true
          })
          await writeLine(outs[shardIdx],JSON.stringify(sRow))
          splitKept++
        }catch{}
      }
    }
  }catch(e){
    const msg=String(e.message??e).split('\n')[0].slice(0,120)
    dropped++;tally(reasons,msg)
    await writeLine(skipped,JSON.stringify({id:row.id,parent,say,why:msg}))
  }
}

await Promise.all([...outs.map(s=>new Promise(r=>s.end(r))),new Promise(r=>skipped.end(r))])
await close()
await runtime.lib.close()
console.log(JSON.stringify({in:seen,kept,splitKept,totalWritten:kept+splitKept,dropped,reasons}))
process.exit(0)
