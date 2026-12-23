// Portable opt-in hooks. The host retains dispatch, permissions, identity,
// savepoints, presentation and commit. No files or learned model are loaded.
import {get} from '../../../wireVMTools/common/wires.mjs'
import {checkDeclaredEffect} from '../../../wireVMTools/common/tool-contract.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {contract,introduce,operation,relation,relationInputs,relationMenu,version} from './relation.mjs'

export const dataset='8c89bc2465f587168b7bfc7923eaf941ac365483740ae36c744d59f2fbfae208'
export const previous='3d28ebd6e653fa402a98ebd0df70f3391049d240884c293cdcb724beb066e043'
function require(ok,why){if(!ok)throw Error(why)}

export function currentInputs(inputs,live){
  const current=[],aliases=[]
  for(const row of inputs)(row.type===introduce?aliases:current).push(row)
  return [...current,...live,...aliases]
}

export function prepare(host,inputs,sentences){
  const scope=requestScope(sentences,host.segmentValues)
  if(sentences.preceding)scope.preceding=sentences.preceding
  const options=relationInputs(inputs,scope)
  function accepts(type,key,w,mem){
    if(type!==operation||(key!=='from'&&key!=='to')||!w)return false
    if(w.type==='draw.node')return mem.get(w.id)===w
    if(w.type!=='vm.value'&&w.type!==introduce)return false
    options.selected(w,mem)
    return true
  }
  function apply({by,mem,scene,focus,pending,history,put}){
    const call=mem.get(by),prior=new Map(mem)
    prior.delete(by)
    require(call?.type===operation,'Connection requires the selected arrow operation')
    const result=relation({host,scene,focus,pending,history,options,mem:prior,
      remainingPositions:host.positions-(prior.size-host.public.length),
      remainingWires:host.workingWires-prior.size-5},call)
    require(result.events[0]===call,'Unexpected connection producer')
    for(const w of result.events.slice(1))put(w)
    const {receipt}=result
    const corrections=Object.values(receipt.endpoints).map(t=>t.resolution).filter(t=>t?.overrode)
    if(corrections.length)Object.assign(receipt,{decision:'rule',overrode:true,
      confidence:corrections.some(r=>r.confidence==='weak')?'weak':'strong',
      reason:corrections.map(r=>r.reason).join(' / ')})
    return {scene:result.scene,focus:result.focus,pending:null,matches:[],revision:receipt.revision,
      response:result.response,receipt}
  }
  function check(events,mem,writes){
    const [call]=events
    const ends=['from','to'].map(k=>[k,mem.get(get(call,k))])
    require(ends.every(([k,w])=>accepts(call.type,k,w,mem)),'Stale connection reference')
    require(ends.some(([,w])=>w.type!=='draw.node'),'Unexpected handle-only connection')
    require(events.filter(w=>w.type==='draw.node').length===ends.filter(([,w])=>w.type===introduce).length,
      'Unexpected new node count')
    checkDeclaredEffect(contract,events,mem,writes)
  }
  return Object.freeze({added:Object.freeze(options.added),accepts,apply,check})
}

async function digest(value){
  const bytes=new TextEncoder().encode(JSON.stringify(value))
  const result=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  return Array.from(result,b=>b.toString(16).padStart(2,'0')).join('')
}

export async function install(active,assets){
  const {host,lib}=active
  const {config,profile}=lib
  const {checks,menu,catalog}=assets
  require(!host.relation&&!host.quantity&&!host.targetHints&&!host.endpointHints&&!host.connectHints&&
    active.inputCondition==='input4'&&config.dataset===previous,'Incompatible relation input')
  require(checks.previous===previous&&checks.version===version&&await digest(checks)===dataset&&
    menu.dataset===dataset,'Unexpected relation contract')
  require(catalog.length===config.public.length&&catalog.every(({id,type},i)=>
    id===config.public[i].id&&type===config.public[i].type&&type!==introduce),'Changed public catalog')
  const proposal=relationMenu({...config,constants:catalog.length},dataset)
  for(const k of Object.keys(menu))
    require(JSON.stringify(menu[k])===JSON.stringify(proposal[k]),'Relation menu mismatch in '+k)
  const fields=profile.fields[operation]
  for(const k of ['from','to'])require(fields[k].to?.length===1&&fields[k].to[0]==='draw.node',
    'Unexpected original endpoint type')
  const update={...profile,bases:{...profile.bases,[introduce]:contract.profile.bases[introduce]},
    fields:{...profile.fields,[operation]:contract.profile.fields[operation],[introduce]:contract.profile.fields[introduce]}}
  // The exchange projection captures the config. Preserve its identity.
  Object.assign(config,{dataset,domain:proposal.domain,classes:proposal.classes,currentSlots:proposal.currentSlots})
  active.lib={...lib,profile:update}
  host.relation=Object.freeze({currentInputs,prepare:(inputs,syntax)=>prepare(host,inputs,syntax)})
  return active
}
