// Training-only counterfactual prefixes. The original typed calls are fixed
// before the replay. There is no policy or reply reader in this experiment.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as equal} from 'node:util'
import {openModel} from '../../../models/common/release.mjs'
import {editorExecution} from '../../../models/common/editor-execution.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {presentedReply} from '../../../models/common/committed-replies.mjs'
import {activeMemory} from '../../../wireVMTools/common/state.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request,evidence} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {encoder} from '../../context/encode.mjs'
import {policy} from '../arms.mjs'
import {literalSpans} from '../spans132/literals.mjs'
import {verifyWorld} from '../live55/world.mjs'
import {digest} from './selection.mjs'

const FIND='tool.draw-find'
export async function host(expected){
  const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
  runtime.inputCondition='input4'
  runtime.readReply=()=>{throw Error('No new reader calls in recover158')}
  Object.assign(runtime.host,editorExecution(),{nominalSpans:true,sourceOrder:true,composeKnowledge:false})
  runtime.host.parameterRules.lookup=true
  const active=await policy(runtime,'frozen')
  const codec=encoder(active)
  assert.deepEqual(codec.header.config,expected)
  assert.deepEqual(active.host.parameterRules,{name:true,arrow:true,property:true,size:true,lookup:true})
  return {active,codec}
}

function open(active,row){
  const state={...start(structuredClone(row.scene)),focus:row.focus}
  const input=sentences(row.syntax,structuredClone(row.sourceOrder))
  const tx=request(active,state,input)
  verifyWorld(state,tx)
  assert.equal(digest([tx.enc.features,tx.enc.handles]),row.expectedStart)
  return {tx,state,input}
}

export function candidates(active,row){
  const {tx,input}=open(active,row)
  const ids=new Set(tx.inputWires.filter(w=>w.type==='vm.value').map(w=>w.id))
  const {spans}=literalSpans(input,ids)
  const options=new Map()
  for(const id of ids){
    const choice=wireTarget(active.lib.config,tx.enc,{type:FIND,args:{query:id}})
    assert(choice[2]>=active.lib.config.public.length+tx.enc.worldCount)
    assert.equal(tx.enc.handles[choice[2]],id)
    options.set(id,{address:choice[2],spans:spans.get(id)??[]})
  }
  return options
}

export function overlap(options,exact,id){
  if(id===exact)return 'exact'
  const a=options.get(exact)?.spans,b=options.get(id)?.spans
  if(!a?.length||!b?.length)return 'unknown'
  return a.some(([x,y])=>b.some(([u,v])=>x<v&&y>u))?'overlap':'other'
}

function effect(result){
  const s=result.session
  return {scene:digest(s.scene),focus:s.focus,pending:s.pending??null,undo:s.back.length,
    redo:s.forward.length,changed:!!result.changed,revision:s.scene.revision}
}

function linked(result,hint){
  const receipt=result.receipts?.[0],find=result.observations.find(w=>w.type===FIND)
  const outcomes=result.observations.filter(w=>w.type==='draw.outcome')
  const outcome=outcomes[0]
  if(receipt?.issue||!find||outcomes.length!==1)return {status:'unconfirmed',issue:receipt?.issue}
  assert.equal(receipt.type,FIND)
  assert.equal(get(find,'query'),hint)
  assert.equal(get(outcome,'by'),find.id)
  assert.equal(get(outcome,'status'),receipt.status)
  assert.deepEqual(all(outcome,'object'),receipt.matches)
  return {status:receipt.status,objects:receipt.matches,basis:receipt.basis,
    guessed:get(outcome,'guessed'),skipped:all(outcome,'skipped'),
    rawStatus:receipt.resolution?.hint?.status,decision:receipt.resolution?.decision,
    query:hint,overrode:!!receipt.resolution?.overrode}
}

export async function replay(context,item,hint=null){
  const {active,codec}=context,{row,source}=item
  const {tx,state}=open(active,row)
  const inserted=hint!==null
  const calls=inserted?[{type:FIND,args:{query:hint}},...row.calls]:row.calls
  const targets=[]
  const result=await tx.predict({begin:()=>enc=>{
    assert(targets.length<=calls.length)
    const call=calls[targets.length]??null
    targets.push(wireTarget(active.lib.config,enc,call))
    return structuredClone(call)
  }})
  const {observations,receipts,decisions,error,interrupted,partial}=result
  const fact=inserted?linked(result,hint):null
  const stop=targets.length===calls.length+1&&targets.at(-1)[1]===0
  const complete=stop&&decisions===targets.length&&!error&&!interrupted&&!partial&&equal(result.calls,calls)
  const board=effect(result)
  const sameBoard=board.scene===row.afterDigest
  const ack=row.kind==='remark'
  const unchanged=equal(result.session.scene,state.scene)
  const correct=sameBoard&&!board.pending&&board.redo===0&&board.changed===!ack&&
    (ack?unchanged&&board.focus===row.focus&&board.undo===0:
       !unchanged&&board.focus===result.session.scene.objects.at(-1)?.id&&board.undo===1)
  const response=complete?presentedReply(result,{evidence,get,activeMemory,catalog:active.host.public}).text:null
  const proof={source,split:'train',hint,fact,targets,decisions,calls:result.calls,observations,receipts,
    error,interrupted,partial,stop,complete,board,sameBoard,correct,response,
    sameReply:response===row.reply,start:row.expectedStart,execution:digest([tx.enc.features,tx.enc.handles])}
  let physical
  if(complete&&correct){
    // Shift no marker, edge, key or address. The intervening operation and
    // the evidence it produced are present. Its target has no loss-bearing row.
    const labels=targets.slice(Number(inserted))
    assert(labels.length===2&&labels[1][1]===0)
    assert.equal(active.lib.config.ops[labels[0][1]],row.calls[0].type)
    assert.equal(tx.enc.features.filter(f=>f.length===1).length,targets.length)
    assert.equal(tx.enc.features.length-1,labels[1][0])
    const record=codec.encode([{enc:tx.enc,targets:labels}])
    assert.deepEqual(record.gold,labels.map(t=>[0,...t]))
    physical={source,kind:row.kind,arm:inserted?'recovery':'original',world:tx.enc.worldCount,
      start:row.expectedStart,execution:proof.execution,record}
    proof.physical=digest(physical)
  }
  return {proof,physical}
}
