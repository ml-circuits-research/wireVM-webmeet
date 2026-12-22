// A diagnostic for a relaxed partition. The editor still receives a local
// circuit. An optional copy of the original SOP graph is available to the
// neural model on every sub-request, separately from the real transcript.
export function withSharedSyntax(model,project){
  const base=model.run.bind(model)
  model.run=async(runtime,state,reading)=>{
    if(!reading.sharedSyntax)return base(runtime,state,reading)
    if(runtime.inputCondition!=='input4'||!runtime.projection)
      throw Error('Shared syntax requires complete exchange input')
    let size=0
    const projection={encode(tx){
      const enc=tx.encode(reading.sharedSyntax)
      size=enc.context.shared
      return enc
    }}
    const result=await base({...runtime,projection},state,reading)
    if(size!==reading.sharedSyntax.flat().length)throw Error('Missing shared syntax')
    return result
  }
  return readings=>{
    const proposal=project(readings)
    if(proposal.parts.length<2)return proposal
    const shared=readings.flat().length
    const parts=proposal.parts.map(part=>Object.assign([...part],{sharedSyntax:readings}))
    const original=proposal.original.map(group=>({...group,joins:[...group.joins,{shared}]}))
    return {...proposal,parts,original}
  }
}
