import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {dataset} from '../../models/common/release.mjs'
import {seed} from '../../models/common/encoder.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {history} from '../../models/profiling/interview/history.mjs'
import {interviewPolicy} from '../../wireVMTools/profiling/sequence.mjs'
import {digest} from '../interview/sol.mjs'

const schema=await readFile(join(dataset,'schemas/profiling/worlds/editor/interview-history/profile.sop'),'utf8')
export const historySettings={...policyConfig,context:policyConfig.context+'\n'+schema}
export async function historyPolicy(runtime,arm,available){
  const active=await interviewPolicy(runtime,historySettings,{available,positions:4096,conversation:true})
  active.lib.config.dataset=digest(active.lib.config.dataset+'-'+arm)
  // Same role table and parameter initialization, even for the control.
  active.historyRoles=['question','utterance'].map(key=>seed('r'+JSON.stringify(['profile.past-reading',key,'ref',0])))
  return history(active,arm==='distinct')
}
