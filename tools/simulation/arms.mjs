// These switches change only which public wires and ordering reach the new VSS policy.
import {interviewPolicy} from '../../wireVMTools/profiling/sequence.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {adjacent} from '../../models/profiling/interview/adjacent.mjs'
import {digest} from '../interview/sol.mjs'
export const arms=['full','state','adjacent','lexical','withoutKinds']
export function observer(arm){
  if(arm==='categories')return 'roles'
  if(arm==='frozen'||arm==='copy')return 'typed'
}
export async function policy(runtime,arm,available=policyConfig.bank){
  if(!arms.includes(arm)&&!observer(arm))throw Error('Unregistered experiment')
  const base=arm==='withoutKinds'?{...runtime,lib:{...runtime.lib,observeTypes:null}}:runtime
  const active=await interviewPolicy(base,policyConfig,{available,positions:4096,conversation:arm!=='state'})
  if(arm==='adjacent'||observer(arm)){
    adjacent(active)
  }
  const config=active.lib.config
  if(arm==='adjacent'||arm==='withoutKinds'||observer(arm))config.dataset=digest(config.dataset+'-'+arm)
  return active
}
