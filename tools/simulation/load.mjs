import {execution as described,use,versionOf} from './execution.mjs'
import {withAcknowledgement,withCourtesy} from '../../wireVMTools/misc/acknowledgement.mjs'
// Experimental weights only, deliberately separate from the public 66-operation release.
import {readFile} from 'node:fs/promises'
import {openModel,manifest,asset} from '../../models/common/release.mjs'
import {openStrategy} from '../../models/index.mjs'
import {unpack} from '../../models/common/archive.mjs'
import {policy,observer} from './arms.mjs'
// execution: run the archive's settings with another version of execution. menuOnly: stop once the menu is
// compiled and return the runtime without weights; tools/simulation/starts162/menu.mjs reads the menu of a
// version this way, before any archive of that version exists.
export async function loadCandidate(mode,path,available,trace,{reusePrefix,profileCost,acknowledgement,circuits,execution,menuOnly,syntacticChunker}={}){
  // WEBMEET_REUSE=1: every measuring script runs the policy with the cache of the earlier steps, as the page of
  // 25 December does, whatever the script asks for. For the comparison of the two ways of running one archive.
  if(process.env.WEBMEET_REUSE==='1')reusePrefix=true
  const bytes=Uint8Array.from(await readFile(path)).buffer
  const info=(await unpack(bytes)).get('manifest.json')
  const useChunker=Boolean(syntacticChunker??process.env.WEBMEET_CHUNKER??info.simulation?.syntacticChunker??info.syntacticChunker)
  if(info.mode!==mode||!info.simulation||info.interview)throw Error('Expected a joint simulation policy')
  // A language model takes only the menu of the archive (menuOnly) and reads the words itself.
  if(useChunker&&mode!=='textVSA'&&!menuOnly)throw Error('syntacticChunker execution is only supported for textVSA')
  // Everything about how this archive is run comes from its version of execution. An archive of a version that the
  // tools no longer hold is refused here.
  const version=execution??versionOf(info.simulation),{extensions,setTargets}=described(version,info.simulation.shown)
  // wireVSA and textVSA have no archive of the first editor: their tools and their runtime are those of wireVSS.
  const later=mode==='wireVSA'||mode==='textVSA'
  // An archive taught the courtesy choices of the reply tool says so (fit.py with COURTESY=1); the others keep the
  // acknowledgement alone.
  const tools=info.simulation.courtesy?withCourtesy:(acknowledgement??info.simulation.acknowledgement)?withAcknowledgement:undefined
  const {runtime}=await openModel(later?'wireVSS':mode,{weights:false,tools,observer:observer(info.simulation.arm)})
  if(info.simulation.inputCondition)runtime.inputCondition=info.simulation.inputCondition
  if(info.simulation.sourceOrder){
    if(!info.simulation.nominalSpans)throw Error('Missing nominal spans')
    if(!useChunker){
      const reader=await import('./contrasts74/reader.mjs')
      if(reader.readerId.bundle!==info.simulation.reader?.bundle||reader.readerId.model!==info.simulation.reader?.model)
        throw Error('Wrong source order reader')
      runtime.readReply=reader.readReply
    }
    runtime.host.sourceOrder=true
  }
  if(info.simulation.composeKnowledge)runtime.host.composeKnowledge=true
  if(info.simulation.nominalSpans)runtime.host.nominalSpans=true
  // The appended tools and the slots that take a row: said before the menu is compiled.
  Object.assign(runtime.host,{extensions,setTargets})
  const active=await policy(runtime,info.simulation.arm,available)
  const run=use(version,active.host,active.lib.config,info.simulation.shown)
  if(useChunker)active.host.syntacticChunker=true
  if(info.said?.inferredSummary===true){
    active.host.groundedContext=true
    active.host.inferredSummary=true
  }
  if(!active.host.roleAdditions){
    try{
      const pack=JSON.parse(new TextDecoder('utf-8').decode(await asset('role-observations.json')))
      const adds={}
      for(const [w,pairs] of (pack?.additions??[])){
        const kinds=(pairs??[]).map(p=>String(p?.[0]??'').toLowerCase())
        if(kinds.includes('person'))adds[String(w).toLowerCase()]='person'
        else if(kinds.includes('animal'))adds[String(w).toLowerCase()]='animal'
      }
      active.host.roleAdditions=adds
    }catch{}
  }
  if(info.simulation.placeholders&&info.simulation.placeholders!==run.wordsHash)throw Error('Wrong structure words')
  active.execution=version
  if(menuOnly)return {runtime:active}
  const item=later?{...manifest.active.wireVSS,name:mode,mode}:manifest.active[mode]
  const result=await openStrategy(mode,{item,runtime:active,trace,reusePrefix,profileCost,load:k=>k===item.name+'.zip'?bytes:asset(k)})
  if(active.remember){
    const run=result.model.run
    result.model.run=async(...args)=>active.remember(await run(...args))
  }
  if(circuits){
    if(mode!=='wireVSS'||!active.host.sourceOrder||!active.remember)throw Error('Wrong circuit input')
    const {installCircuits}=await import('../../models/common/circuit-policy.mjs')
    if(circuits!==true&&circuits!=='components')throw Error('Unknown projection')
    installCircuits(result.model)
  }
  return result
}
