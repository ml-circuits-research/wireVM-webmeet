// Separate, optional E2 soft variant. Requires a reviewed static build of
// network.patch. There is no alternative execution path on a missing build.
import {readFileSync} from 'node:fs'
import {join,relative} from 'node:path'
import boundary92 from '../boundary92/project.mjs'
import {islands,provenance} from './islands.mjs'
import {priorEncoding} from './prior-values.mjs'
import {readGate,root,sha} from './load.mjs'

const network='models/common/network.mjs'
const previous='ea31413a5d1f6ee1a08bffdaf73deb9ab534bb77618fdc449e0699c1e626690d'
const reviewed='5089e94f989bdd8000084df9b98aff0ae2a68d05185d9e17f9b3da1aabe714e2'

export function installPrior(model,{folder=join(root,'tests/lineage/simulation/isolate107/a'),
                                    mode='prior',observe}={}){
  if(!['prior','zero'].includes(mode))throw Error('Unknown prior experiment')
  if(model.mode!=='wireVSS'||model.circuitPolicy||model.scope107||model.interview||model.generate)
    throw Error('Install on the original wireVSS joint policy before circuit projection')
  if(model.literalPriorVersion!==1)throw Error('This build lacks the literal log prior primitive')
  const {fit,fitDir,sources,score}=readGate(folder)
  const proof=readFileSync(join(fitDir,'verified.json')),record=JSON.parse(proof)
  if(record.weights!==fit.weights||record.held!==fit.scores||record.differentDecisions!==0||
     record.components!==fit.held||record.messages!==fit.heldMessages)
    throw Error('Unverified component gate')
  if(sources[network]!==reviewed)throw Error('Unreviewed log prior implementation')
  for(const [file,key] of Object.entries(record.sources)){
    // The component-logit parity check did not call wireVSS. Register the
    // sole source delta explicitly and pin the reviewed forward primitive.
    if(file===network&&key===previous)continue
    if(sources[file]&&sources[file]!==key)throw Error('Different gate source '+file)
  }
  for(const file of ['tools/simulation/isolate107/prior.mjs','tools/simulation/isolate107/prior-values.mjs',
      'tools/simulation/isolate107/network.patch','tools/simulation/isolate107/verify.mjs']){
    sources[file]=sha(readFileSync(join(root,file)))
    if(record.sources[file]&&record.sources[file]!==sources[file])throw Error('Modified gate source '+file)
  }
  sources[relative(root,join(fitDir,'verified.json'))]=sha(proof)
  const projected=new WeakSet()
  function projector(readings){
    const result=boundary92(readings)
    if(result.parts.length>1)for(const part of result.parts)
      if(!part.every(rows=>readings.includes(rows)))projected.add(part)
    return result
  }
  const run=model.run.bind(model)
  model.scope107={mode,weights:fit.weights,network:sources[network],verifiedNetwork:record.sources[network]}
  model.run=async(runtime,state,reading,...args)=>{
    const graph=projected.has(reading)?{reason:'projectedSupport'}:islands(reading)
    if(graph.reason!=='candidate'){
      observe?.({mode,reason:graph.reason,entries:[]})
      return run(runtime,state,reading,...args)
    }
    const scores=graph.groups.map(g=>score(g.features))
    const local=Object.create(runtime)
    local.projection={encode(tx){
      const enc=runtime.projection.encode(tx)
      const ownership=provenance(graph,tx.inputs)
      const {view,entries,offsets}=priorEncoding(enc,runtime.lib.config,ownership,scores,{zero:mode==='zero'})
      observe?.({mode,reason:'candidate',scores,offsets,entries,groups:graph.groups.map(({lo,hi})=>[lo,hi]),
        unassigned:graph.other,world:enc.context.world,history:enc.context.history})
      return view
    }}
    return run(local,state,reading,...args)
  }
  return {projector,sources}
}
