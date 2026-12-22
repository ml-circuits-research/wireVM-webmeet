// Offline label replay only. Never replace a missing pointer with another value.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {isDeepStrictEqual} from 'node:util'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {policy} from '../arms.mjs'
import {readReply,readerHash,closeReader} from '../exchanges/reader.mjs'
import {digest} from '../backward31/core.mjs'
import {packets,cache,completed,byWorld,cohort} from './records.mjs'
import {publish,text} from './pool.mjs'
const lane=Number(process.argv[2]??0),lanes=Number(process.argv[3]??1)
assert(Number.isInteger(lane)&&lane>=0&&lane<lanes&&Number.isInteger(lanes))
const flags=new Set(process.argv.slice(4))
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const config=active.lib.config
async function replay({row,model,request:source}){
  const w=byWorld.get(row.id)
  const log={id:row.id,parent:row.parent,receipt:row.receipt,author:model,request:source,draft:digest(row),
    menu:config.dataset,reader:readerHash,group:cohort(w),turns:[],status:'failed'}
  let stage='draft'
  try{
    if(row.error)throw Error(row.error)
    const prior=row.prior??[]
    if(prior.length!==w.history.length||prior.some(q=>!q.trim()))throw Error('Earlier user message count or content')
    const expected=[...w.history,w.composed??w.direct]
    let state=start(w.scene)
    for(const [j,say] of [...prior,row.say].entries()){
      const plan=expected[j]
      const turn={targets:[]}
      log.turns.push(turn)
      stage='reading'
      turn.syntax=await readReply(say)
      stage='transaction'
      const tx=request(active,state,sentences(turn.syntax))
      for(const call of plan.calls){
        stage='pointer'
        turn.targets.push(wireTarget(config,tx.enc,call))
        stage='operation'
        await tx.step(call)
      }
      turn.targets.push(wireTarget(config,tx.enc,null))
      stage='commit'
      const result={...tx.finish(),observations:tx.observations,calls:plan.calls}
      const {scene,focus,pending}=result.session
      if(!isDeepStrictEqual(scene,plan.goal)||focus!==plan.focus||!isDeepStrictEqual(pending,plan.pending))
        throw Error('Committed state differs from the frozen goal')
      if(result.response!==plan.reply)throw Error('Committed answer differs from the frozen answer')
      turn.reply=result.response
      stage='reply'
      const remembered=await active.remember(result)
      if(remembered.presentation.text!==turn.reply||!remembered.replySyntax)throw Error('No matching committed response reading')
      turn.replySyntax=remembered.replySyntax
      state=remembered.session
    }
    log.status='complete'
  }catch(error){
    log.stage=stage
    log.error=String(error.message)
    if(stage==='reply'&&log.turns.length===w.history.length+1)log.status='action-only'
  }
  return log
}
try{
  const queue=packets.filter(p=>p.i%lanes===lane&&(flags.has('--check')||!existsSync(cache(p))))
  for(;;){
    const item=queue.find(p=>completed(p))
    if(!item){
      if(!queue.length||!flags.has('--wait'))break
      await sleep(4000)
      continue
    }
    const records=[]
    for(const draft of completed(item))records.push(await replay(draft))
    publish(cache(item),text(records))
    queue.splice(queue.indexOf(item),1)
    console.log(lane,'packet',item.i,records.length,'complete',records.filter(q=>q.status==='complete').length,
      'remaining',queue.length,'rss',Math.ceil(process.memoryUsage().rss/1048576))
    if(flags.has('--once'))break
  }
}finally{await closeReader();await runtime.lib.close()}
