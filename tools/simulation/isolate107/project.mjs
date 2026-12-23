// Opt-in only for the frozen blend86 wireVSS archive. The model consumes
// the original request and emits its own calls. Never infer a tool here.
import {readFileSync} from 'node:fs'
import {join,relative,resolve} from 'node:path'
import boundary92 from '../boundary92/project.mjs'
import {readGate,root,sha,pinned} from './load.mjs'
import {chooseScope,islands,provenance,restrict} from './islands.mjs'
import {maskedEncoding} from './mask.mjs'

const expected='acdc41676d8abe9d8d7cc6b1192d003e8c325727df5829ad7e1ca92201ab16a9'

export function installScope(model,{archive,folder=join(root,'tests/lineage/simulation/isolate107/a'),mode='marked',observe}={}){
  if(model.mode!=='wireVSS'||model.circuitPolicy||model.scope107||model.interview||model.generate)
    throw Error('Install on the original wireVSS joint policy before circuit projection')
  if(!['marked','all'].includes(mode))throw Error('Unknown literal scope mode')
  // This archive has no type-dependent source or intent projection.
  // For this policy the current value class is used only in the pointer mask.
  if(archive){
    if(!resolve(archive).startsWith(root+'/'))throw Error('Use an archived source-tree candidate')
    pinned(archive,expected)
  }
  const {fit,fitDir,sources,score}=readGate(folder)
  const proof=readFileSync(join(fitDir,'verified.json'))
  const record=JSON.parse(proof)
  if(record.weights!==fit.weights||record.held!==fit.scores||record.differentDecisions!==0||
     record.components!==fit.held||record.messages!==fit.heldMessages)
    throw Error('Unverified component gate')
  for(const [file,key] of Object.entries(record.sources))if(sources[file]&&sources[file]!==key)
    throw Error('Different component gate source '+file)
  for(const file of ['tools/simulation/isolate107/project.mjs','tools/simulation/isolate107/mask.mjs',
                     'tools/simulation/isolate107/verify.mjs']){
    sources[file]=sha(readFileSync(join(root,file)))
    if(sources[file]!==record.sources[file])throw Error('Modified component gate '+file)
  }
  sources[relative(root,join(fitDir,'verified.json'))]=sha(proof)
  const projected=new WeakSet()
  function projector(readings){
    const result=boundary92(readings)
    // Do not reconstruct links omitted by an earlier division. A projected
    // unit may contain inherited support that also belongs to another goal.
    if(result.parts.length>1)for(const part of result.parts)
      if(!part.every(rows=>readings.includes(rows)))projected.add(part)
    return result
  }
  const run=model.run.bind(model)
  model.scope107={mode,weights:fit.weights,expectedArchive:expected}
  model.run=async(runtime,state,reading,...args)=>{
    const graph=projected.has(reading)?{reason:'projectedSupport'}:islands(reading)
    if(graph.reason!=='candidate'){
      observe?.({mode,reason:graph.reason,blocked:[],excluded:[]})
      return run(runtime,state,reading,...args)
    }
    const scores=graph.groups.map(g=>score(g.features))
    const decision=chooseScope(scores,graph,mode)
    const local=Object.create(runtime)
    // The configured input4 encoder is still the sole source of model
    // features and history. Do not recreate its transaction or remember().
    local.projection={encode(tx){
      const enc=runtime.projection.encode(tx)
      const ownership=provenance(graph,tx.inputs)
      const blocked=restrict(ownership,decision)
      const {view,excluded}=maskedEncoding(enc,runtime.lib.config,blocked)
      observe?.({mode,...decision,blocked,excluded,scores,groups:graph.groups.map(({lo,hi})=>[lo,hi]),
        unassigned:graph.other,owners:[...ownership],applied:!!blocked.length,
        world:enc.context.world,history:enc.context.history})
      return view
    }}
    return run(local,state,reading,...args)
  }
  return {projector,sources}
}
