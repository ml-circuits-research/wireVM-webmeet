// Independent live projection of the old single-turn programs. Only the
// two optional endpoint arguments differ between the unweighted hosts.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {encoder} from '../../context/encode.mjs'
import {policy} from '../arms.mjs'
import {fixtures} from './menu.mjs'
import {install} from './runtime.mjs'
import {digest} from './source.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
Object.assign(runtime,{inputCondition:'input4',readReply:()=>{throw Error('No reader allowed')}})
const order=[...policyConfig.bank]
const plain=await policy(runtime,'frozen',order)
const extended=await install(await policy(runtime,'frozen',order),fixtures())
const codec=encoder(extended)
const write=q=>process.stdout.write(JSON.stringify(q)+'\n')

async function execute(active,row){
  active.host.composeKnowledge=!!row.composeKnowledge
  const state={...start(structuredClone(row.scene)),focus:row.focus}
  const tx=request(active,state,sentences(row.syntax,row.sourceOrder))
  const {enc}=tx
  if(active===plain)assert.equal(digest([enc.features,enc.handles]),row.expectedStart,row.id)
  const targets=[]
  for(const call of row.calls){
    targets.push(wireTarget(active.lib.config,enc,call))
    await tx.step(structuredClone(call))
  }
  targets.push(wireTarget(active.lib.config,enc,null))
  const done=tx.finish()
  assert.equal(digest(done.session.scene),row.afterDigest,row.id)
  return {enc,targets,observations:tx.observations,focus:done.session.focus,response:done.response}
}

try{
  write(codec.header)
  for await(const line of createInterface({input:process.stdin})){
    const row=JSON.parse(line)
    if(row.seeds){write(codec.atoms(row.seeds));continue}
    assert(row.split==='train'&&!row.history.length&&row.sourceOrder?.length&&row.expectedStart)
    assert(!row.initialQuestion&&row.afterDigest)
    const axis=row.openingAxis
    order.splice(0,order.length,...policyConfig.bank.filter(b=>b.id===axis),...policyConfig.bank.filter(b=>b.id!==axis))
    const archived=await execute(plain,row),native=await execute(extended,row)
    assert.equal(archived.focus,native.focus)
    assert.equal(archived.response,native.response)
    assert.deepEqual(archived.observations,native.observations)
    assert.deepEqual(archived.enc.context,native.enc.context)
    write({...codec.encode([native]),memory:[native.enc.worldCount]})
  }
}finally{await runtime.lib.close()}
