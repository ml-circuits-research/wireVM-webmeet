// Isolated, opt-in prototype. No routing, examples, expected state or visitor
// text enter this module. A new endpoint needs its own selected pointer.
import legacy from '../../../wireVMTools/common/effect-profile.mjs'
import {atom,all,get,ref,str,wire} from '../../../wireVMTools/common/wires.mjs'
import {handle,view} from '../../../wireVMTools/common/state.mjs'
import {validateWire} from '../../../wireVMTools/common/sop-world-instance.mjs'
import {checkDeclaredEffect} from '../../../wireVMTools/common/tool-contract.mjs'
import {verifyEdits} from '../../../wireVMTools/common/vm.mjs'
import {edit,requireThat as require} from '../../../wireVMTools/diagram/scene.mjs'
import {endpointMenu,endpointProfile} from '../../../wireVMTools/diagram/endpoint-menu.mjs'
import {resolveReference} from '../../../wireVMTools/diagram/parameters/target.mjs'
import {occurrences,words,question,selectedScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'

export const operation='tool.draw-arrow'
export const introduce='vm.new-end'
export const version='relation107.typed-ends.v1'
const roles=['from','to']
const signature=endpointProfile(legacy.profile)
const endpoints=Object.fromEntries(roles.map(k=>[k,{...signature.fields[operation][k],
  to:['draw.node','vm.value',introduce]}]))
const field={name:{kind:['ref'],to:['vm.value'],required:['true'],present:['true']}}
const profile={...signature,fields:{...signature.fields,[operation]:endpoints,[introduce]:field},
  bases:{...signature.bases,[introduce]:[introduce]}}
const effects=legacy.effects[operation]
export const contract={profile,effects:{[operation]:{...effects,many:[...effects.many,'draw.node']}}}

// Keep every old operation and role in place. The added class is eligible
// only for these two current arguments. No public constant can authorize it.
export function relationMenu(original,dataset){
  const menu=endpointMenu(original),op=menu.ops.indexOf(operation)
  require(dataset&&dataset!==original.dataset&&!menu.classes.includes(introduce),'Expected a fresh contract')
  return {...menu,dataset,classes:[...menu.classes,introduce],
    domain:menu.domain.map((args,i)=>args.map((row,j)=>[...row,i===op&&j<roles.length]))}
}

// The trusted current perception and its SOP coordinates are the only
// sources of alias wires. Public values, earlier turns and control-only
// labels have no live syntax member and cannot name a new node here.
export function relationInputs(inputs,scope){
  const mem=new Map(inputs.map(w=>[w.id,w]))
  const user=mem.get('user')
  require(inputs.length===mem.size&&user?.type==='channel.turn'&&get(user,'speaker')==='user'&&
    Array.isArray(scope?.parts),'Expected current ordered syntax')
  const members=new Set(all(user,'member')),entries=new Map(),added=[]
  for(const item of inputs){
    if(item.type!=='vm.value')continue
    validateWire(profile,item,mem)
    const source=mem.get(get(item,'source'))
    const indirect=source.type==='vm.evidence'
    if(indirect&&get(source,'turn')!=='user')continue
    const origins=indirect?all(source,'source'):[source.id]
    if(!origins.length||origins.some(id=>!members.has(id)||!mem.get(id)?.type.startsWith('syntax.')))continue
    const label=get(item,'text')
    const spans=occurrences(scope.parts,label).filter(span=>words(span)===label&&
      span.every(p=>!p.symbol&&p.wires.some(k=>origins.includes('u'+p.sentence+'.'+k))))
      .map(span=>[span[0].index,span.at(-1).index])
    const proof={literal:item.id,label,source:source.id,origins,spans}
    entries.set(item.id,{item,proof})
    if(!spans.length)continue
    const alias=wire('new.'+item.id,introduce,ref('name',item.id))
    require(!mem.has(alias.id),'Duplicate endpoint address')
    validateWire(profile,alias,mem)
    Object.freeze(alias.slots[0])
    Object.freeze(alias.slots)
    added.push(Object.freeze(alias))
    mem.set(alias.id,alias)
    entries.set(alias.id,{item:alias,proof})
  }
  function selected(row,live){
    const hit=entries.get(row.id)
    require(hit&&hit.item===row&&live.get(row.id)===row&&live.get('user')===user,'Stale endpoint')
    const {literal,label,source,origins,spans}=hit.proof
    for(const id of [literal,source,...origins])require(live.get(id)===mem.get(id),'Stale endpoint source')
    require(get(live.get(literal),'text')===label&&get(live.get(literal),'source')===source,'Altered endpoint')
    return {literal,label,source,origins:[...origins],spans:spans.map(pair=>[...pair])}
  }
  return {added,selected,scope}
}

function resolve(context,role,pointer){
  const {mem,host,scene,focus,options}=context
  const row=mem.get(pointer)
  const evidence={role,pointer,type:row.type}
  if(row.type==='draw.node'){
    const node=scene.objects.find(n=>n.kind==='node'&&n.id===pointer)
    require(node&&get(row,'id')===pointer,'Stale board handle')
    return {...evidence,form:'handle',id:pointer,label:node.label}
  }
  const proof=options.selected(row,mem)
  if(row.type===introduce){
    require(proof.spans.length&&get(row,'name')===proof.literal,'Unbound introduction')
    return {...evidence,form:'new',label:proof.label,proof}
  }
  require(row.type==='vm.value','Expected a live reference')
  const s=options.scope
  const local=selectedScope({...s,notes:s.notes.slice(),references:s.references.slice()},{query:pointer})
  const result=resolveReference(host,scene,proof.label,focus,local)
  const node=result.status==='found'&&result.objects.length===1&&
    scene.objects.find(o=>o.kind==='node'&&o.id===result.objects[0])
  return {...evidence,form:'lookup',proof,result,resolution:local.notes[s.notes.length],
    id:node?.id,label:node?.label}
}

// A single committed effect. Both old endpoints resolve on the original
// snapshot. Nothing publishes until the complete link has passed validation.
export function relation(context,call){
  const {host,scene,mem,remainingPositions,remainingWires}=context
  const trace={version,rule:'relation',by:call?.id,decision:'hint',overrode:false,confidence:'none',
    endpoints:{},hint:{},created:[],consumed:[],used:[],skipped:[]}
  try{
    require(call?.type===operation&&!mem.has(call.id),'Expected a fresh arrow call')
    validateWire(profile,call,mem)
    require(!context.history,'Use history commands separately')
    for(const role of roles)trace.hint[role]=get(call,role)
    for(const role of roles)trace.endpoints[role]=resolve(context,role,trace.hint[role])
    const ends=Object.values(trace.endpoints)
    const fresh=ends.filter(e=>e.form==='new')
    for(const end of ends){
      if(end.form!=='new'&&!end.id){
        trace.reason='Unresolved '+end.role
        question(trace,end.role==='from'?'Which node should the arrow start at?':'Where should the arrow end?')
      }
      if(end.result?.guessed)trace.confidence='weak'
    }
    if(fresh.length){
      const prior=[...mem.values()].find(w=>w.type==='draw.pending'||w.type==='host.rejection'||
        w.type==='draw.outcome'&&!['found','valid'].includes(get(w,'status'))||
        w.type==='draw.result'&&get(w,'status')==='question')
      if(context.pending||prior){
        trace.reason='Prior lookup or question remains unresolved'
        trace.blockedBy=prior?.id
        question(trace,'Which existing nodes should I use?')
      }
      // Creation order controls serials and placement, never arrow direction.
      fresh.sort((a,b)=>a.proof.spans[0][0]-b.proof.spans[0][0])
      if(fresh.length===2&&fresh[0].proof.spans[0][1]>=fresh[1].proof.spans[0][0]){
        trace.reason='Overlapping endpoint names'
        question(trace,'Which two different names should I use?')
      }
    }
    const cursor=new Map(mem)
    for(const o of scene.objects)require(cursor.get(o.id)?.type==='draw.'+o.kind,'Missing current handle')
    const checkFit=n=>require(Number.isSafeInteger(remainingWires)&&Number.isSafeInteger(remainingPositions)&&
      remainingWires<=host.workingWires-mem.size&&remainingPositions<=host.positions&&
      n<=remainingWires&&n+1<=remainingPositions,'Insufficient capacity for relation and next decision')
    checkFit(6+2*fresh.length)
    let draft=scene
    for(const end of fresh){
      const [next,id]=edit(host,draft,'node',{name:end.label})
      draft=next
      end.id=id
    }
    const {from,to}=trace.endpoints
    const pair={from:from.id,to:to.id}
    const [next,focus]=edit(host,draft,'arrow',pair)
    const events=[]
    function put(w){
      require(!cursor.has(w.id),'Duplicate transaction wire')
      cursor.set(w.id,w)
      events.push(w)
      return w.id
    }
    const id=()=>call.id+'.out.'+events.length,by=put(call)
    const revision=put(wire(id(),'draw.revision',atom('number',next.revision),ref('by',by)))
    const old=new Map(scene.objects.map(o=>[o.id,o]))
    for(const o of next.objects){
      const before=old.get(o.id)
      if(!before)put(handle(o))
      if(!before||before.x!==o.x||before.y!==o.y)put(view(host,id(),o,revision))
    }
    put(wire(id(),'draw.focus',ref('object',focus)))
    const names=fresh.map(e=>e.label)
    const response=(names.length?'Added '+names.join(', ')+'. ':'')+from.label+' → '+to.label+'.'
    put(wire(id(),'draw.result',ref('by',by),ref('revision',revision),atom('status','changed'),
      str('text',response),...fresh.map(e=>ref('object',e.id)),ref('object',focus)))
    checkFit(events.length)
    const created=fresh.map(e=>e.id)
    require(events.filter(w=>w.type==='draw.node').length===created.length&&
      next.objects.length===scene.objects.length+created.length+1,'Incorrect endpoint publication')
    verifyEdits(host,scene,next,events,revision)
    checkDeclaredEffect(contract,events,cursor,['document'])
    Object.assign(trace,{created,resolved:pair,edge:focus,revision})
    return {scene:next,focus,events,mem:cursor,response,receipt:trace}
  }catch(error){
    error.resolution??={...trace,decision:'reject',reason:error.message}
    // Draft handles from a failed edit are never advertised as committed.
    for(const e of Object.values(error.resolution.endpoints??{}))if(e.form==='new')delete e.id
    throw error
  }
}
