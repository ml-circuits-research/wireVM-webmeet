// Experimental parameter binding only, for an operation already selected by
// the policy. This module cannot schedule calls or modify the board or scope.
import {lookupObjects} from '../../../wireVMTools/diagram/lookup.mjs'
import {targetOperations} from '../../../wireVMTools/diagram/target-menu.mjs'
import {folded} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {candidates} from './candidates.mjs'

export function resolve95(c,scene,query,focus,scope,call,raw=lookupObjects(c,scene,query,focus)){
  const arm=c.resolution95
  if(!arm)return {result:raw}
  if(arm!=='strict'&&arm!=='evidence')throw Error('Unknown reference arm')
  if(call.type!=='tool.draw-find'&&!targetOperations.includes(call.type))
    throw Error('No clause resolution on this operation')
  const report=raw.status==='found'?{alternatives:[],blockers:[],args:{...call.args},type:call.type}:
    candidates(c,scene,query,focus,scope,call)
  const {target,blockers}=report
  const finish=(reason,winner)=>{
    const result=winner?.result??raw
    const consumed=winner?.indices??[]
    const local=scope?.parts.filter(p=>consumed.includes(p.index))??[]
    const resolution={rule:'lookup',arm,decision:winner?'rule':'hint',overrode:!!winner,
      confidence:winner?'strong':'none',reason,raw,report,consumed,
      used:local.map(p=>p.value),skipped:result.skipped??[],guessed:result.guessed??false,
      hint:{query,status:raw.status,objects:raw.objects},segment:local[0]?.segment??null,
      resolved:{query:winner?.text??query,status:result.status,objects:result.objects}}
    return {result,resolution}
  }
  if(raw.status!=='missing')return finish('preserve '+raw.status)
  if(blockers.length||!target)return finish(blockers[0]??'no target')
  const {result}=target
  if(result.status!=='found'||result.objects.length!==1||result.guessed||result.skipped?.length)
    return finish('unproved '+target.class)
  const object=scene.objects.find(o=>o.id===result.objects[0])
  if(!object||call.type==='tool.draw-scale'&&object.kind!=='node')return finish('incompatible object')
  if(target.class==='kind')return finish('only the object kind is known')
  const exact=target.class==='label'&&folded(target.text)===folded(object.label)
  if(arm==='strict'&&(!exact||!report.predicate||report.step||report.form!=='imperative'))
    return finish('requires an imperative predicate and exact label')
  return finish('unique '+target.class+' via '+report.link,target)
}
