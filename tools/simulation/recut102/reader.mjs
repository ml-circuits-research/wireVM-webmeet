// A learned split may cross a link inside an existing syntax.clause.
// Ask the same SOP reader for fresh readings of the proposed source ranges.
// No operation, label, expected effect or reference board is visible here.
import {sourcePartitions} from '../../../../soplang-nlu/lib/source-partitions.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'

export async function recut(original,text,select,read,{blockedOnly=false}={}){
  if(original.length!==1)throw Error('Expected one ordered SOP graph')
  const base=select(original)
  const {cuts,accepted,effectiveCuts,reason,boundary}=base
  const report={boundary,cuts,accepted,reason,blockedOnly,effectiveCuts,readings:[]}
  if(!cuts.length||blockedOnly&&accepted)return {plan:base,report}
  const {sourceOrder}=original[0]
  const spans=sourcePartitions(text,sourceOrder,cuts)
  const parts=[]
  for(const span of spans){
    const {low,high,from,to,original:surface}=span
    const receipt={low,high,from,to}
    report.readings.push(receipt)
    try{
      const {syntax,sourceOrder:order}=await read(surface)
      const reading=sentences(syntax,order)
      if(!reading[0]?.length||!order?.length)throw Error('Empty segment reading')
      // Check the same source a second time using the new alignment. The
      // reader may change grouping, never the coordinates or spelling.
      sourcePartitions(surface,order,[])
      Object.assign(receipt,{syntax,sourceOrder:order})
      parts.push(reading)
    }catch(error){
      if(error.message!=='Rejected reading')throw error
      receipt.error=error.message
      report.rejected=true
      report.effectiveCuts=[]
      return {report,plan:{parts:[original],original:[{joins:[]}]}}
    }
  }
  report.effectiveCuts=cuts
  const plan={parts,original:[{origin:original[0],joins:[{method:'rVSS',cuts}]}]}
  return {report,plan}
}

export async function predict(model,runtime,state,reading,plan){
  if(model.circuitPolicy)throw Error('A partition is already installed')
  const request={run:model.run.bind(model)}
  installCircuits(request,input=>{
    if(input!==reading)throw Error('The projection belongs to a different reading')
    return plan
  })
  return request.run(runtime,state,reading)
}
