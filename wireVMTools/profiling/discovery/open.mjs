import {scoringModel} from '../../../models/profiling/inference.mjs'
import {discovery} from './session.mjs'

export async function openDiscovery(load,random){
  const json=async key=>JSON.parse(new TextDecoder().decode(await load(key+'.json')))
  const weights='models/profiling/weights/',world='wireVMTools/profiling/discovery/'
  const [groups,prompts,links,reflections,semantics,ratings,encoder,wasm]=await Promise.all([
    json(world+'axes'),json(world+'prompts'),json(world+'links'),json(world+'reflections'),
    json(weights+'semantics'),json(weights+'ratings'),load(weights+'encoder.zip'),load('build/kernels.wasm')
  ])
  const model=await scoringModel({encoder,wasm,semantics,ratings,groups})
  return discovery({groups,prompts,links,reflections,model,random})
}
