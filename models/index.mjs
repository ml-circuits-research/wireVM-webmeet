// Shared by Node and the browser. Strategies are loaded only when selected.
// createStrategy returns {runtime,model}. model.run(runtime,state,reading,text)
// proposes a transaction. The caller decides whether to commit its session.
const strategies={
  toolVSS:()=>import('./toolVSS/inference.mjs'),
  wireVSS:()=>import('./wireVSS/inference.mjs'),
  wireVSA:()=>import('./wireVSA/inference.mjs'),
  textVSA:()=>import('./textVSA/inference.mjs'),
  apiLLM:()=>import('./apiLLM/inference.mjs')
}
export const strategyNames=Object.freeze(Object.keys(strategies))

export async function openStrategy(mode,options){
  try{
    if(!Object.hasOwn(strategies,mode))throw Error('Unknown strategy '+mode)
    const {createStrategy}=await strategies[mode]()
    const result=await createStrategy(options)
    if(result.model.mode!==mode||typeof result.model.run!=='function')throw Error('Invalid strategy '+mode)
    return result
  }catch(error){
    await options.runtime.lib?.close?.()
    throw error
  }
}
