import {editorExecution} from '../../models/common/editor-execution.mjs'
import {withAcknowledgement} from '../../wireVMTools/misc/acknowledgement.mjs'
// Experimental weights only, deliberately separate from the public 66-operation release.
import {readFile} from 'node:fs/promises'
import {openModel,manifest,asset} from '../../models/common/release.mjs'
import {openStrategy} from '../../models/index.mjs'
import {unpack} from '../../models/common/archive.mjs'
import {policy,observer} from './arms.mjs'
export async function loadCandidate(mode,path,available,trace,{reusePrefix,profileCost,acknowledgement,partialResults,discussionFocus,circuits}={}){
  const bytes=Uint8Array.from(await readFile(path)).buffer
  const info=(await unpack(bytes)).get('manifest.json')
  if(info.mode!==mode||!info.simulation||info.interview)throw Error('Expected a joint simulation policy')
  const {runtime}=await openModel(mode,{weights:false,tools:(acknowledgement??info.simulation.acknowledgement)?withAcknowledgement:undefined,observer:observer(info.simulation.arm)})
  if(info.simulation.inputCondition)runtime.inputCondition=info.simulation.inputCondition
  if(partialResults??info.simulation.partialResults)runtime.host.partialResults=true
  if(discussionFocus??info.simulation.discussionFocus)runtime.host.discussionFocus=true
  if(info.simulation.sourceOrder){
    if(!info.simulation.nominalSpans)throw Error('Missing nominal spans')
    const reader=await import('./contrasts74/reader.mjs')
    if(reader.readerId.bundle!==info.simulation.reader?.bundle||reader.readerId.model!==info.simulation.reader?.model)
      throw Error('Wrong source order reader')
    runtime.readReply=reader.readReply
    runtime.host.sourceOrder=true
  }
  // Reproduction scripts pin their original host options. A new ordered
  // candidate uses the same editor setup as its browser build by default.
  if(info.simulation.sourceOrder&&process.env.WEBMEET_ARCHIVE_CONTROL!=='1'){
    Object.assign(runtime.host,editorExecution())
  }
  if(info.simulation.targetHints){
    if(info.simulation.endpointHints||!info.simulation.sourceOrder||!info.simulation.targetMenu)throw Error('Wrong edit target contract')
    runtime.host.targetHints=true
  }
  if(info.simulation.endpointHints){
    if(!info.simulation.sourceOrder||!info.simulation.endpointMenu)throw Error('Missing endpoint contract')
    runtime.host.endpointHints=true
  }
  if(info.simulation.composeKnowledge)runtime.host.composeKnowledge=true
  if(info.simulation.segmentValues){
    if(!runtime.host.sourceOrder)throw Error('Missing ordered segments')
    runtime.host.segmentValues=true
  }
  if(info.simulation.nominalSpans)runtime.host.nominalSpans=true
  const active=await policy(runtime,info.simulation.arm,available)
  if(info.simulation.valueOrder)active.host.valueOrder=info.simulation.valueOrder
  if(info.simulation.placeholders){
    // The structure words the archive was trained with. Any other word is encoded as a numbered placeholder.
    const {createHash}=await import('node:crypto')
    const list=await readFile(new URL('../../tests/lineage/simulation/starts162/structure-words.json',import.meta.url))
    if(createHash('sha256').update(list).digest('hex')!==info.simulation.placeholders)throw Error('Wrong structure words')
    active.lib.config.words=new Set(JSON.parse(list).words)
  }
  if(info.simulation.quantityMenu){
    if(mode!=='wireVSS'||!info.simulation.sourceOrder||!info.simulation.quantityOverlay)
      throw Error('Wrong count contract')
    const {install}=await import('./quantity100/runtime.mjs')
    const {fixtures,sha}=await import('./quantity100/sources.mjs')
    const file=new URL('../../tests/lineage/simulation/quantity100/menu.json',import.meta.url)
    if(sha(await readFile(file))!==info.simulation.quantityMenu)throw Error('Wrong numeric menu')
    await install(active,await fixtures())
  }
  if(info.simulation.relationMenu){
    if(mode!=='wireVSS'||!info.simulation.sourceOrder||!info.simulation.nominalSpans||
       info.simulation.quantityMenu||!info.simulation.relationOverlay||info.simulation.segmentValues)
      throw Error('Wrong relation contract')
    const {install}=await import('./relation107/runtime.mjs')
    const {fixtures}=await import('./relation107/menu.mjs')
    const {hash}=await import('./relation107/source.mjs')
    const base=new URL('../../tests/lineage/simulation/relation107/',import.meta.url)
    if(hash(await readFile(new URL('menu.json',base)))!==info.simulation.relationMenu||
       hash(await readFile(new URL('overlay.json',base)))!==info.simulation.relationOverlay)
      throw Error('Unverified endpoint contract')
    await install(active,await fixtures())
  }
  const item=manifest.active[mode]
  const result=await openStrategy(mode,{item,runtime:active,trace,reusePrefix,profileCost,load:k=>k===item.name+'.zip'?bytes:asset(k)})
  if(active.remember){
    const run=result.model.run
    result.model.run=async(...args)=>active.remember(await run(...args))
  }
  if(circuits){
    if(mode!=='wireVSS'||!active.host.sourceOrder||!active.remember)throw Error('Wrong circuit input')
    const {installCircuits}=await import('../../models/common/circuit-policy.mjs')
    if(circuits!==true&&circuits!=='components'&&circuits!=='linked')throw Error('Unknown projection')
    installCircuits(result.model,undefined,{link:circuits==='linked'})
  }
  return result
}
