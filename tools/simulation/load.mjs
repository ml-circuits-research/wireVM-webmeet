import {editorExecution,executions} from '../../models/common/editor-execution.mjs'
import {use,versionOf} from './execution.mjs'
import {withAcknowledgement} from '../../wireVMTools/misc/acknowledgement.mjs'
// Experimental weights only, deliberately separate from the public 66-operation release.
import {readFile} from 'node:fs/promises'
import {openModel,manifest,asset} from '../../models/common/release.mjs'
import {openStrategy} from '../../models/index.mjs'
import {unpack} from '../../models/common/archive.mjs'
import {policy,observer} from './arms.mjs'
// execution: run the archive's settings with another version of execution. menuOnly: stop once the menu is
// compiled and return the runtime without weights; tools/simulation/starts162/menu.mjs reads the menu of a
// version this way, before any archive of that version exists.
export async function loadCandidate(mode,path,available,trace,{reusePrefix,profileCost,acknowledgement,partialResults,discussionFocus,circuits,execution,menuOnly}={}){
  // WEBMEET_REUSE=1: every measuring script runs the policy with the cache of the earlier steps, as the page of
  // 25 December does, whatever the script asks for. For the comparison of the two ways of running one archive.
  if(process.env.WEBMEET_REUSE==='1')reusePrefix=true
  const bytes=Uint8Array.from(await readFile(path)).buffer
  const info=(await unpack(bytes)).get('manifest.json')
  if(info.mode!==mode||!info.simulation||info.interview)throw Error('Expected a joint simulation policy')
  // wireVSA has no archive of the first editor: its tools and its runtime are those of wireVSS.
  const {runtime}=await openModel(mode==='wireVSA'?'wireVSS':mode,{weights:false,tools:(acknowledgement??info.simulation.acknowledgement)?withAcknowledgement:undefined,observer:observer(info.simulation.arm)})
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
  // Everything about how this archive is run comes from its version of execution. A version that appends tools
  // says so before the menu is compiled.
  const version=execution??versionOf(info.simulation)
  if(executions[version]?.extensions)runtime.host.extensions=true
  if(executions[version]?.setTargets)runtime.host.setTargets=executions[version].setTargets
  const active=await policy(runtime,info.simulation.arm,available)
  if(version>1){
    const run=use(version,active.host,active.lib.config,info.simulation.shown)
    if(info.simulation.placeholders&&info.simulation.placeholders!==run.wordsHash)throw Error('Wrong structure words')
  }
  active.execution=version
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
  if(menuOnly)return {runtime:active}
  const item=mode==='wireVSA'?{...manifest.active.wireVSS,name:'wireVSA',mode}:manifest.active[mode]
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
