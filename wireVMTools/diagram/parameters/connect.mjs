// Resolve only the two current references selected by the policy. Both see
// the same board. The caller owns one edit, one validation and one receipt.
import {lookupObjects} from '../lookup.mjs'
import {selectedScope,question} from './scope.mjs'
import {findParameters} from './references.mjs'
import {arrowParameters} from './arrow.mjs'

function resolve(c,scene,focus,scope,query,id,evidence,mem){
  if(c.endpointHints&&mem?.get(id)?.type==='draw.node'){
    const node=scene.objects.find(o=>o.id===id&&o.kind==='node')
    if(!node)throw Error('Missing referenced node')
    const result={status:'found',objects:[id]}
    return {node:id,proof:{id,query,result},query:node.label}
  }
  if(!evidence.has(id))throw Error('Connection endpoints require two current references')
  const local=selectedScope({...scope,notes:[],references:[]},{query:id})
  const result=local.selected?findParameters(c,scene,query,focus,local):lookupObjects(c,scene,query,focus)
  const node=result.status==='found'&&result.objects.length===1&&
    scene.objects.find(o=>o.id===result.objects[0]&&o.kind==='node')
  const proof={id,query,result,selected:local.selected,resolution:local.notes[0]}
  return {node:node?.id,proof,query:local.references[0]?.query??query}
}

export function connectParameters(c,scene,focus,hint,args,scope,evidence,mem){
  if(!scope)
    throw Error('Connection endpoints require two current references')
  const from=resolve(c,scene,focus,scope,hint.from,args.from,evidence,mem)
  const to=resolve(c,scene,focus,scope,hint.to,args.to,evidence,mem)
  const pair={from:from.node,to:to.node}
  const record={rule:'connect',hint:{...hint},endpoints:{from:from.proof,to:to.proof},
    resolved:pair,consumed:[],used:[],skipped:[],overrode:false,confidence:'none',decision:'hint'}
  if(!pair.from||!pair.to||pair.from===pair.to){
    record.reason=!pair.from?'unresolved start':!pair.to?'unresolved destination':'duplicate endpoints'
    question(record,!pair.from?'Which node should the arrow start at?':
      !pair.to?'Where should the arrow end?':'Which two different nodes should the arrow connect?')
  }
  if(c.parameterRules?.arrow){
    const references=[from,to].map(e=>({id:e.node,query:e.query}))
    const notes=scope.notes.map(n=>n.orientation??n)
    try{
      const orientation=arrowParameters(scene,pair,{...scope,references,notes})
      if(![pair.from,pair.to].includes(orientation.resolved.from)||
          ![pair.from,pair.to].includes(orientation.resolved.to)||
          orientation.resolved.from===orientation.resolved.to)throw Error('Invalid connection orientation')
      Object.assign(record,{orientation,resolved:orientation.resolved,consumed:orientation.consumed,
        used:orientation.used,skipped:orientation.skipped,reason:orientation.reason})
    }catch(error){
      if(error.resolution)question({...record,orientation:error.resolution},error.message)
      throw error
    }
  }
  if([record.orientation,from.proof.resolution,to.proof.resolution].some(t=>t?.overrode))
    Object.assign(record,{decision:'rule',overrode:true,confidence:'strong'})
  scope.notes.push(record)
  return record.resolved
}
