import {withAcknowledgement} from '../../wireVMTools/misc/acknowledgement.mjs'
// Experimental weights only, deliberately separate from the public 66-operation release.
import {readFile} from 'node:fs/promises'
import {openModel,manifest,asset} from '../../models/common/release.mjs'
import {openStrategy} from '../../models/index.mjs'
import {unpack} from '../../models/common/archive.mjs'
import {policy,observer} from './arms.mjs'
export async function loadCandidate(mode,path,available,trace,{reusePrefix,profileCost,acknowledgement,partialResults}={}){
  const bytes=Uint8Array.from(await readFile(path)).buffer
  const info=(await unpack(bytes)).get('manifest.json')
  if(info.mode!==mode||!info.simulation||info.interview)throw Error('Expected a joint simulation policy')
  const {runtime}=await openModel(mode,{weights:false,tools:(acknowledgement??info.simulation.acknowledgement)?withAcknowledgement:undefined,observer:observer(info.simulation.arm)})
  if(info.simulation.inputCondition)runtime.inputCondition=info.simulation.inputCondition
  if(partialResults??info.simulation.partialResults)runtime.host.partialResults=true
  if(info.simulation.nominalSpans)runtime.host.nominalSpans=true
  const active=await policy(runtime,info.simulation.arm,available)
  const item=manifest.active[mode]
  const result=await openStrategy(mode,{item,runtime:active,trace,reusePrefix,profileCost,load:k=>k===item.name+'.zip'?bytes:asset(k)})
  if(active.remember){
    const run=result.model.run
    result.model.run=async(...args)=>active.remember(await run(...args))
  }
  return result
}
