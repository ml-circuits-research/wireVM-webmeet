// Offline evidence only. No weights, prediction or routing are called.
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start,initial} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {dump} from '../../../wireVMTools/common/state.mjs'
import {handle} from '../../../wireVMTools/common/wires.mjs'
import {policy} from '../arms.mjs'
import {readReply,closeReader,readerHash} from '../exchanges/reader.mjs'
import {digest,menu} from './plans.mjs'
export {readerHash}
export const fresh=()=>start(initial([]))
export async function open(){
  const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
  runtime.inputCondition='input4'
  const active=await policy(runtime,'frozen')
  const cfg=active.lib.config
  assert.equal(cfg.dataset,menu.contracts.find(x=>x.mode==='wireVSS'&&x.input==='input4').dataset)
  assert.deepEqual(cfg.ops.slice(1),menu.operations.slice(1).map(x=>x.op))
  const close=async()=>{await closeReader();await runtime.lib.close()}
  const snapshot=state=>dump(active.host,state)
  return {active,cfg,close,snapshot}
}
export const values=plan=>[...new Set(plan.calls.flatMap(c=>Object.values(c.args).flatMap(v=>v.text?[v.text]:[])))]
export async function apply(setup,state,plan,said,record){
  const {active,cfg,snapshot}=setup
  const syntax=said?await readReply(said):null
  // The reachability proof supplies each typed literal through an isolated
  // reader input. No probe utterance enters a final training history.
  const reading=said?sentences(syntax):(await Promise.all(values(plan).map(async v=>sentences(await readReply(v+'.'))))).flat()
  const tx=request(active,state,reading)
  const groups=[]
  record.context=tx.enc.context
  record.calls=[]
  record.targets=[]
  record.observations=[]
  record.before=digest(snapshot(state))
  if(said){
    record.say=said
    record.syntax=syntax
  }
  for(const intended of plan.calls){
    const args={}
    for(const [k,v] of Object.entries(intended.args)){
      if(typeof v==='string')args[k]=v
      else if(v.text)args[k]='literal.'+handle(v.text)
      else{
        const outputs=groups[v.from].filter(w=>w.type===v.type)
        assert.equal(outputs.length,1,v.type+' absent or repeated')
        args[k]=outputs[0].id
      }
    }
    const call={type:intended.type,args}
    record.calls.push(call)
    record.targets.push(wireTarget(cfg,tx.enc,call))
    const index=tx.observations.length
    await tx.step(call)
    const group=tx.observations.slice(index)
    groups.push(group)
    record.observations.push(...group)
  }
  record.targets.push(wireTarget(cfg,tx.enc,null))
  const result=await active.remember({...tx.finish(),calls:record.calls,observations:tx.observations})
  assert(!result.error&&result.presentation.text&&result.replySyntax)
  assert.equal(result.session.index,state.index+2)
  record.reply=result.presentation.text
  record.replySyntax=result.replySyntax
  record.after=digest(snapshot(result.session))
  record.state=result.session.world
  record.positions=tx.enc.features.length
  return result.session
}
