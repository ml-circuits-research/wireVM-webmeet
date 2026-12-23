// Experimental hooks for a fresh input4 host. No model, training record,
// user text, expected result, UI route or archive reader is imported.
import {get} from '../../../wireVMTools/common/wires.mjs'
import {checkDeclaredEffect} from '../../../wireVMTools/common/tool-contract.mjs'
import {quantityInputs,quantityMenu,operation,version} from './cardinals.mjs'
import {createNodes} from './create.mjs'

export const dataset='26707512e777d29415b768ac7e6692295582ace18ecaa3a7a90e7681cc0f79ac'
export const previous='3d28ebd6e653fa402a98ebd0df70f3391049d240884c293cdcb724beb066e043'
const require=(ok,reason)=>{if(!ok)throw Error(reason)}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)

// Supply this ordering only at the end of the ordinary input4 projection.
// No number is carried over as a selectable pointer from another turn.
export function currentInputs(inputs,live){
  const ordinary=[],numbers=[]
  for(const row of inputs)(row.type==='vm.num'?numbers:ordinary).push(row)
  return [...ordinary,...live,...numbers]
}

// Called for every perception, before the policy is asked any question.
// The existing name path is unchanged. Only the typed counted form reaches
// apply(), and the existing VM still owns the call, savepoint and commit.
export function prepare(host,inputs,{contract,index}){
  const options=quantityInputs(inputs,contract,index)
  function accepts(type,key,w,mem){
    if(type!==operation||key!=='name'||w?.type!=='vm.num')return false
    options.selected(w,mem)
    return true
  }
  function apply({by,mem,scene,history,put}){
    const call=mem.get(by)
    require(call?.type===operation&&!history,'Counted creation requires an open edit')
    const pointer=get(call,'name')
    require(accepts(call.type,'name',mem.get(pointer),mem),'Expected the selected count pointer')
    // The shared VM has just registered this call. The isolated executor
    // checks the exact same object against the preceding, unmodified prefix.
    const prior=new Map(mem)
    prior.delete(by)
    const result=createNodes({host,scene,mem:prior,contract,options,
      remainingPositions:host.positions-(prior.size-host.public.length),
      remainingWires:host.workingWires-prior.size},call)
    require(result.events[0]===call,'Wrong producer')
    for(const event of result.events.slice(1))put(event)
    return {scene:result.scene,focus:result.focus,revision:result.receipt.revision,
      matches:[],pending:null,response:result.response,receipt:result.receipt}
  }
  function check(wires,mem,writes){
    const call=wires[0],input=mem.get(get(call,'name'))
    require(accepts(call.type,'name',input,mem),'Unregistered count')
    const {quantity}=options.selected(input,mem)
    require(wires.filter(w=>w.type==='draw.node').length===quantity,'Wrong number of handles')
    checkDeclaredEffect(contract,wires,mem,writes)
  }
  return Object.freeze({added:options.added,proofs:options.proofs,accepts,apply,check})
}

async function digest(value){
  const bytes=new TextEncoder().encode(JSON.stringify(value))
  const result=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  return [...result].map(i=>i.toString(16).padStart(2,'0')).join('')
}

// Call once on a dedicated host after policy(..., 'frozen') + input4 and
// before opening a model or encoding constants. exchangeProjection captures
// the config object, so preserve its identity. Never mutate a parent runtime.
export async function install(active,assets){
  const {host,lib}=active
  const {config,profile}=lib
  const {checks,catalog,menu,contract}=assets
  require(!host.quantity&&!host.targetHints&&!host.endpointHints&&!host.connectHints&&
    active.inputCondition==='input4'&&config.dataset===previous,'Incompatible baseline')
  require(checks.previous===previous&&checks.version===version&&await digest(checks)===dataset&&
    menu.dataset===dataset,'Incompatible cardinal assets')
  require(catalog.length===config.public.length&&catalog.every(({id,type},i)=>
    id===config.public[i].id&&type===config.public[i].type&&type!=='vm.num'),'Catalog changed')
  const proposed=quantityMenu({...config,constants:catalog.length},dataset)
  for(const key of Object.keys(menu))require(same(menu[key],proposed[key]),'Menu differs at '+key)
  require(profile.fields[operation]?.name?.to?.length===1&&
    profile.fields[operation].name.to[0]==='vm.value','Unexpected name declaration')
  const fields=contract.profile.fields
  const extended={...profile,
    bases:{...profile.bases,'vm.num':contract.profile.bases['vm.num']},
    fields:{...profile.fields,'vm.num':fields['vm.num'],[operation]:fields[operation]}}
  Object.assign(config,{dataset,classes:proposed.classes,domain:proposed.domain})
  active.lib={...lib,profile:extended}
  host.quantity=Object.freeze({currentInputs,prepare:inputs=>prepare(host,inputs,assets)})
  return active
}
