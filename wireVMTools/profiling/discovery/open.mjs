import {profilePolicy} from '../../../models/profiling/policy.mjs'
import {scoringModel} from '../../../models/profiling/inference.mjs'
import {discovery} from './session.mjs'

export async function openDiscovery(load,random,mode='toolVSS'){
  const json=async key=>JSON.parse(new TextDecoder().decode(await load(key+'.json')))
  const weights='models/profiling/weights/',world='wireVMTools/profiling/discovery/'
  const [groups,prompts,links,reflections,semantics,ratings,encoder,wasm,weightsZip,contract]=await Promise.all([
    json(world+'axes'),json(world+'prompts'),json(world+'links'),json(world+'reflections'),
    json(weights+'semantics'),json(weights+'ratings'),load(weights+'encoder.zip'),load('build/kernels.wasm'),
    load('models/'+mode+'/weights/discovery.zip'),json(world+'policy')
  ])
  const model=await scoringModel({encoder,wasm,semantics,ratings,groups})
  const decide=await profilePolicy(mode,weightsZip,wasm,contract)
  return discovery({mode,decide,contract,groups,prompts,links,reflections,model,random})
}
