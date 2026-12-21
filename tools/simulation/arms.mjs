// These switches change only which public wires and ordering reach the new VSS policy.
import {interviewPolicy} from '../../wireVMTools/profiling/sequence.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {represent} from '../../wireVMTools/common/wires.mjs'
import {digest} from '../interview/sol.mjs'
export const arms=['full','state','adjacent','lexical','withoutKinds']
export async function policy(runtime,arm,available=policyConfig.bank){
  if(!arms.includes(arm))throw Error('Unregistered experiment')
  const base=arm==='withoutKinds'?{...runtime,lib:{...runtime.lib,observeTypes:null}}:runtime
  const active=await interviewPolicy(base,policyConfig,{available,positions:4096,conversation:arm!=='state'})
  if(arm==='adjacent'){
    active.projection={encode(tx){
      // Preserve every input and pointer. Only the ordering changes. Group the
      // state, preceding exchanges, open question, current reply and evidence.
      const row=tx.markers
      const byState=row.filter(w=>w.type!=='profile.live-source')
      const live=row.filter(w=>w.type==='profile.live-source')
      return represent(active.lib.config,tx.state,[...byState,...tx.inputs,...live])
    }}
  }
  const config=active.lib.config
  if(arm==='adjacent'||arm==='withoutKinds')config.dataset=digest(config.dataset+'-'+arm)
  return active
}
