// Shared by browser and simulator. Only the current step and its causal prefix are visible.
import declarations from './effect-profile.mjs'
import {validateWire} from './sop-world-instance.mjs'
import connection from '../diagram/connection-contract.mjs'
import {connect,connectionProfile} from '../diagram/connection-menu.mjs'
import {extensions,extensionProfile,extensionEffects} from '../diagram/extension-menu.mjs'

import {endpointProfile} from '../diagram/endpoint-menu.mjs'
import {targetProfile,targetOperations} from '../diagram/target-menu.mjs'
import {selectionProfile,selectionEffects,selectionOperation} from '../diagram/selection-menu.mjs'

const {profile,effects,host}=declarations
let endpoints,targets
const expected=Object.keys(effects).filter(t=>!host.includes(t)).sort()
const extended={profile:connectionProfile(profile),effects:{...effects,[connect]:connection.effect}}
// The declarations that a host is checked against: the base, with the optional connection and with the tools
// that version 8 of execution appends.
const tables=new Map()
function declared(connection,appended){
  const key=(connection?1:0)+(appended?2:0)
  if(!tables.has(key)){
    let table=connection?extended:declarations
    if(appended)table={profile:extensionProfile(table.profile),effects:{...table.effects,...extensionEffects}}
    tables.set(key,table)
  }
  return tables.get(key)
}

function need(ok,why){if(!ok)throw Error(why)}
// A reader-specific way to copy multi-part text, exclusively for vm.value
// evidence. No syntactic keys cross the wire encoder boundary.
export function checkCopyGroup(group){
  const {type,head,parts}=group
  need(type.startsWith('syntax.')&&head!==parts&&
    [head,parts].every(key=>profile.fields[type]?.[key]?.kind?.includes('string')),
    'Invalid reader copy group')
}
export function checkMenu(c){
  checkCopyGroup(c.copyGroup)
  const {profile,effects}=declared(c.connectHints,c.extensions)
  const tail=[...(c.connectHints?[connect]:[]),...(c.extensions?extensions:[])]
  need(c.ops[0]===null&&c.ops.length===expected.length+1+tail.length&&
    expected.every((k,i)=>k===c.ops[i+1])&&tail.every((k,i)=>k===c.ops[expected.length+1+i]),
    'Incomplete or unexpected tool catalog')
  need(c.dialogue.length===expected.filter(k=>k.startsWith('tool.dialog-')&&k!=='tool.dialog-reply').length&&
    expected.every(k=>c.dialogue.includes(k)===(k.startsWith('tool.dialog-')&&k!=='tool.dialog-reply')),
    'Invalid dialogue dispatch')
  for(const key of ['workingWires','limit','positions','languageTokens','programTokens'])
    need(Number.isSafeInteger(c[key])&&c[key]>0,'Invalid or missing model limit '+key)
  need(c.languageTokens>c.programTokens,'No room for the request')
  for(const [i,type] of c.ops.entries()){
    if(!i)continue
    need(Object.hasOwn(effects,type),'No output contract for '+type)
    const keys=Object.keys(profile.fields[type])
    need(keys.length===c.slots[i].length&&keys.every(k=>c.slots[i].includes(k)&&
      profile.fields[type][k].to?.[0]===c.types[i][k]),'Catalog conflicts with schema for '+type)
  }
}

// Inputs may include a control-only turn with no syntax. Inspect every link
// before any candidate is proposed, including sources provided by the UI.
export function checkLinks(wires,mem){
  for(const w of wires){
    need(Object.hasOwn(profile.fields,w.type),'Unknown input type '+w.type)
    validateWire(profile,w,mem)
  }
}

export function checkEffect(wires,mem,writes=[],endpointHints=false,targetHints=false,setTargets=false){
  let table=wires[0]?.type===connect?extended:extensions.includes(wires[0]?.type)?declared(false,true):declarations
  if(endpointHints&&wires[0]?.type==='tool.draw-arrow'){
    endpoints??={profile:endpointProfile(profile),effects}
    table=endpoints
  }
  if(targetHints&&targetOperations.includes(wires[0]?.type)){
    targets??={profile:targetProfile(profile),effects}
    table=targets
  }
  // Version 13 of execution: the lookup may give a row, and three edits may take one as their target.
  if(setTargets&&(wires[0]?.type==='tool.draw-find'||selectionOperation(wires[0]?.type,setTargets)))
    table={profile:selectionProfile(table.profile,setTargets),effects:selectionEffects(table.effects)}
  // Asking for a node that is already there only finds it. The result is that of a lookup.
  if(wires[0]?.type==='tool.draw-node'&&wires[1]?.type==='draw.outcome')
    table={...table,effects:{...table.effects,'tool.draw-node':table.effects['tool.draw-find']}}
  // A series of nodes from one call ("A1 to A5", "10 nodes"): the result holds a node for each of them.
  if(wires[0]?.type==='tool.draw-node'&&wires.filter(w=>w.type==='draw.node').length>1){
    const rule=table.effects['tool.draw-node']
    table={...table,effects:{...table.effects,'tool.draw-node':{...rule,many:[...rule.many,'draw.node']}}}
  }
  // An arrow between a node and every node of a row: the result holds an arrow for each of them.
  if(setTargets&&wires[0]?.type==='tool.draw-arrow'&&wires.filter(w=>w.type==='draw.edge').length>1){
    const rule=table.effects['tool.draw-arrow']
    table={...table,effects:{...table.effects,'tool.draw-arrow':{...rule,many:[...rule.many,'draw.edge']}}}
  }
  // A copy of every node of a row, from version 20: a node for each of them.
  if(setTargets>2&&wires[0]?.type==='tool.draw-copy'&&wires.filter(w=>w.type==='draw.node').length>1){
    const rule=table.effects['tool.draw-copy']
    table={...table,effects:{...table.effects,'tool.draw-copy':{...rule,many:[...rule.many,'draw.node']}}}
  }
  return checkDeclaredEffect(table,wires,mem,writes)
}

export function checkDeclaredEffect({profile,effects},wires,mem,writes=[]){
  const [call,...outputs]=wires,rule=effects[call.type]
  try{
    need(Object.hasOwn(effects,call.type),'Unknown operation')
    for(const scope of writes)need(rule.writes.includes(scope),'Cannot write '+scope)
    const seen=new Set()
    let required=0
    for(const w of wires){
      need(mem.get(w.id)===w&&!seen.has(w.id),'Duplicate or unregistered wire '+w.id)
      seen.add(w.id)
      try{validateWire(profile,w,mem)}
      catch(error){throw Error('@'+w.id+' '+w.type+' '+error.message)}
    }
    const optional=new Set(rule.may)
    for(const w of outputs){
      if(w.type===rule.must[required])required++
      else need(optional.delete(w.type)||rule.many.includes(w.type),'Unexpected result '+w.type)
      if(w.type==='channel.turn')need(w.slots.some(([k])=>k==='member'),'Empty utterance')
      for(const [k,t,v] of w.slots){
        if(k==='by'&&t==='ref')need(v===call.id,'Incorrect producer of '+w.id)
      }
    }
    need(required===rule.must.length,'Missing result '+rule.must[required])
    for(const w of wires){
      for(const slot of w.slots)Object.freeze(slot)
      Object.freeze(w.slots)
      Object.freeze(w)
    }
  }catch(error){throw Error(call.type+' @'+call.id+' — '+error.message)}
}
