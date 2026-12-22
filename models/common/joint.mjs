// The same typed input and question order as the frozen simulation arm.
// Keep the training contract independent of lower, per-chat resource limits.
import {interviewPolicy} from '../../wireVMTools/profiling/sequence.mjs'
import {editorExecution} from './editor-execution.mjs'
import {adjacent} from '../profiling/interview/adjacent.mjs'

export async function jointRuntime(base,item,settings,limits={}){
  const {positions,arm}=item.joint
  const {contextSize=positions,planSize=positions}=limits
  for(const n of [contextSize,planSize]){
    if(!Number.isSafeInteger(n)||n<1||n>positions)throw Error('Invalid chat budget')
  }
  if(arm!=='frozen'||base.lib.config.dataset!==item.joint.sourceMenu)
    throw Error('Unsupported joint model contract')
  if(item.joint.sourceOrder){
    Object.assign(base.host,editorExecution(),{sourceOrder:true,nominalSpans:true})
    if(item.joint.segmentValues)base.host.segmentValues=true
  }
  const runtime=await interviewPolicy(base,settings,{positions,windowSize:contextSize})
  adjacent(runtime)
  const config=runtime.lib.config
  const bytes=new TextEncoder().encode(config.dataset+'-'+arm)
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  config.dataset=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
  if(config.dataset!==item.dataset)throw Error('Joint tool menu does not match the trained model')
  config.limit=runtime.host.limit=planSize
  return runtime
}
