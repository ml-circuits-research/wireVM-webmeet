// The optional profile menu has its own tuned sequence weights per VSS strategy.
// Only legal actions may be selected, and every observation comes from the tool.
import {unpack} from '../common/archive.mjs'
import {matrices} from '../common/tensors.mjs'

export async function profilePolicy(mode,zip,wasm,contract){
  const files=await unpack(zip)
  const {tensors,ops,inputs,mode:trained}=files.get('manifest.json')
  if(mode!==trained||!['wireVSS','toolVSS'].includes(mode))throw Error('Mismatched profile policy')
  const expected=[...Object.keys(contract.message),...Object.keys(contract.observation)]
  if(JSON.stringify(expected)!==JSON.stringify(ops)||JSON.stringify(inputs)!==JSON.stringify(contract.input))
    throw Error('Incompatible profile operations')
  const {sequence}=mode==='wireVSS'?await import('../wireVSS/inference.mjs'):await import('../toolVSS/inference.mjs')
  const math=await matrices(wasm,tensors,files.get('weights'))
  const layers=Object.keys(tensors).filter(k=>k.endsWith('.attn.weight')).length
  const begin=sequence({...math,layers,width:tensors['op.weight'].shape[1]},{})
  return (embedding,state,allowed)=>{
    const read=begin()
    read(math.mat('sentence',embedding),0)
    const context=Float32Array.from(inputs.map(key=>Number(state[key]??0)))
    const output=math.mat('op',read(math.mat('context',context),1))
    const choices=ops.map((op,i)=>({op,score:output[i]})).filter(({op})=>allowed.includes(op)).sort((a,b)=>b.score-a.score)
    if(!choices.length)throw Error('No valid profile operation')
    return choices[0].op
  }
}
