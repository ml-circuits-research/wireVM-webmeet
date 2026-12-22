// These switches change only which public wires and ordering reach the new VSS policy.
import {interviewPolicy} from '../../wireVMTools/profiling/sequence.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {adjacent} from '../../models/profiling/interview/adjacent.mjs'
import {digest} from '../interview/sol.mjs'
export const arms=['full','state','adjacent','lexical','withoutKinds']
export const histories=['uniform','distinct']
export const definitions=['defnone','defasked','defall']
export function observer(arm){
  if(definitions.includes(arm)||histories.includes(arm))return 'typed'
  if(arm==='categories')return 'roles'
  if(arm==='frozen'||arm==='copy')return 'typed'
}
export async function policy(runtime,arm,available=policyConfig.bank){
  if(histories.includes(arm)){
    const {historyPolicy}=await import('./history.mjs')
    return historyPolicy(runtime,arm,available)
  }
  if(definitions.includes(arm)){
    const {withDefinitions}=await import('./definitions/policy.mjs')
    return withDefinitions(runtime,arm.slice(3),available)
  }
  if(!arms.includes(arm)&&!observer(arm))throw Error('Unregistered experiment')
  const base=arm==='withoutKinds'?{...runtime,lib:{...runtime.lib,observeTypes:null}}:runtime
  const active=await interviewPolicy(base,policyConfig,{available,positions:4096,conversation:arm!=='state'})
  if(arm==='adjacent'||observer(arm)){
    adjacent(active)
  }
  const config=active.lib.config
  if(arm==='adjacent'||arm==='withoutKinds'||observer(arm))config.dataset=digest(config.dataset+'-'+arm)
  if(runtime.inputCondition){
    const {exchangeProjection}=await import('../../models/common/exchanges.mjs')
    const {readReply}=await import('./exchanges/reader.mjs')
    config.dataset=digest(config.dataset+'-exchanges-v1-'+runtime.inputCondition)
    return exchangeProjection(active,runtime.inputCondition,runtime.readReply??readReply)
  }
  return active
}
