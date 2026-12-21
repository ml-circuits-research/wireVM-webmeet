// Read goals carry a wanted observation and bindings for this turn. Relations
// and parameter names come from the installed SOP menu. Only a required effect
// of a read-only operation can establish a prerequisite.
import {validateWire} from './sop-world-instance.mjs'

export function readView(lib,goal){
  const mem=new Map(lib.mem)
  for(const row of goal.declarations){
    if(mem.has(row.id))throw Error('Duplicate read declaration')
    validateWire(lib.profile,row,mem)
    mem.set(row.id,row)
  }
  return {...lib,mem,library:goal.scope(lib.library)}
}

export function nextRead({config,effects},goal,tx){
  const bound=goal.bind(tx)
  const prior=tx.published.filter(w=>w.type.startsWith('tool.'))
  const providers=config.ops.flatMap((op,i)=>{
    const effect=effects[op]
    return effect&&!effect.writes.length?[{op,effect,params:config.types[i]}]:[]
  })
  function plansFor(wanted,path){
    if(path.has(wanted))return []
    const seen=new Set([...path,wanted])
    const plans=[]
    for(const {op,effect,params} of providers){
      if(!effect.must.includes(wanted))continue
      const args={},needs=[]
      for(const [key,type] of Object.entries(params)){
        const value=bound.get(type)
        if(value&&value.type===type&&tx.mem.get(value.id)===value)args[key]=value.id
        else needs.push(type)
      }
      if(needs.length){
        // An observed input may unlock further bindings. Plan again after
        // each checked observation, including an empty result.
        for(const type of needs)plans.push(...plansFor(type,seen))
      }else if(!prior.some(w=>w.type===op&&w.slots.every(([k,,id])=>args[k]===id))){
        plans.push({type:op,args,cost:seen.size})
      }
    }
    return plans
  }
  const result=bound.get(goal.wanted)
  if(result?.type===goal.wanted&&tx.published.includes(result))return null
  const [plan]=plansFor(goal.wanted,new Set()).sort((a,b)=>a.cost-b.cost)
  if(!plan)throw Error('I could not verify a description of that subject in the local records.')
  return {type:plan.type,args:plan.args}
}
