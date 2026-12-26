// old-rows.mjs ROWS.jsonl IDS.txt OUT.jsonl > WHY.tsv        rows of an earlier day judged one by one, not by conversation
//
// Of the rows of the conversations in IDS, writes to OUT those whose taught calls still say what the tools and the
// data of today say, and names every other row with its reason. On 26 December, 12:32, all 121,606 drawing rows of
// `allk2` had been left out together, with 89,000 wordings that stand nowhere else, for contradictions that only some
// of them have. The calls are carried out by the tools of the version WEBMEET_EXECUTION. The reasons:
//   asks for a node that the lookup finds     "Rename the second from the top" was taught as a question, because the
//                                             lookup of that day could not find it; today it does
//   counts with another tool                  the data of today answer "how many nodes" with the inventory
//   a comparative as a size by name           "X needs to be larger" is a step from the size it has; "the size larger" stays
//   told, put back before                     sentences that ask for nothing: in the fit already, as a folder of its own
import {createReadStream,createWriteStream,readFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {execution,encoder as versionEncoder} from '../execution.mjs'
import {policy} from '../arms.mjs'

const [source,ids,target]=process.argv.slice(2),wanted=new Set(readFileSync(ids,'utf8').split(/\s+/))
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
const run=execution(Number(process.env.WEBMEET_EXECUTION))
Object.assign(runtime.host,run.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true})
if(run.extensions)runtime.host.extensions=true
if(run.setTargets)runtime.host.setTargets=run.setTargets
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen',[...policyConfig.bank])
versionEncoder(run,runtime.host,active.lib.config)
const is=(call,name)=>call.type==='tool.draw-'+name
const status=rows=>rows.find(w=>w.type==='draw.outcome')?.slots.find(([role])=>role==='status')?.[2]

async function reason(row){
  const calls=row.calls
  if(calls.length===1&&calls[0].type==='tool.dialog-reply')return 'told, put back before'
  if(calls.some(c=>is(c,'count')))return 'counts with another tool'
  if(calls.some(c=>is(c,'set')&&c.args.value==='literal.larger')&&!/\bsized?\b/i.test(row.say))return 'a comparative as a size by name'
  if(!calls.some((c,i)=>is(c,'ask')&&i&&is(calls[i-1],'find')))return
  let state={...start(structuredClone(row.scene)),focus:row.focus??'',...(row.mentions?{mentions:row.mentions}:{})}
  for(const past of row.history??[]){
    let k=0
    const r=await request(active,state,sentences(past.syntax,past.sourceOrder)).predict({begin:()=>()=>past.calls[k++]??null})
    if(r.error)return 'an earlier turn is not carried out'
    state=(await active.remember(r)).session
  }
  if(row.history?.length)state={...state,focus:row.focus??''}
  const tx=request(active,state,sentences(row.syntax,row.sourceOrder))
  for(const [i,call] of calls.entries()){
    const n=tx.observations.length
    await tx.step(call)
    if(is(call,'find')&&calls[i+1]&&is(calls[i+1],'ask')&&status(tx.observations.slice(n))==='found')return 'asks for a node that the lookup finds'
  }
}
const out=createWriteStream(target)
let kept=0
for await(const line of createInterface({input:createReadStream(source)})){
  const row=JSON.parse(line)
  if(!wanted.has(row.parent))continue
  let why
  try{why=await reason(row)}catch(e){why='not carried out: '+String(e.message).split('\n')[0].slice(0,60)}
  if(why)console.log(row.id+'\t'+why);else{kept++;if(!out.write(line+'\n'))await new Promise(r=>out.once('drain',r))}
}
await new Promise(r=>out.end(r))
await runtime.lib.close()
console.error(source+' kept '+kept);process.exit(0)
