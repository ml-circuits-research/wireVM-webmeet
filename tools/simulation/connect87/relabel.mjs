// Offline label conversion. All choices come from the executed typed calls and
// their links. A rejected replacement leaves the original training row intact.
import {createHash} from 'node:crypto'
import {isDeepStrictEqual as equal} from 'node:util'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {all,get} from '../../../wireVMTools/common/wires.mjs'

const find='tool.draw-find',arrow='tool.draw-arrow',connect='tool.draw-connect'
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const requireThat=(ok,reason)=>{if(!ok)throw Error(reason)}
const reason=e=>e.message.split('\n')[0].slice(0,160)

function groups(calls,observations){
  const groups=[]
  for(const row of observations){
    if(row.type.startsWith('tool.')){
      requireThat(row.type===calls[groups.length]?.type,'observation order')
      groups.push([])
    }
    requireThat(groups.length,'unowned observation')
    groups.at(-1).push(row)
  }
  requireThat(groups.length===calls.length,'incomplete observations')
  return groups
}

function endpoint(group){
  const [call,outcome]=group
  requireThat(call.type===find&&group.length===2&&outcome.type==='draw.outcome'&&
    get(outcome,'by')===call.id,'missing lookup receipt')
  requireThat(get(outcome,'status')==='found'&&all(outcome,'object').length===1,'nonunique lookup')
  requireThat(!get(outcome,'guessed'),'guessed lookup')
  return get(outcome,'object')
}
function candidate(step,calls,trace,allowSingle){
  if(allowSingle&&calls[step-1]?.type===find&&calls[step-2]?.type!==find){
    const id=endpoint(trace[step-1])
    const {from,to}=calls[step].args,query=calls[step-1].args.query
    requireThat(query&&from!==to&&(from===id||to===id),'unrelated lookup')
    executed(step,trace,from,to)
    const args=from===id?{from:query,to}:{from,to:query}
    return {step,from,to,args,removed:1}
  }
  requireThat(calls[step-2]?.type===find&&calls[step-1]?.type===find,'no adjacent pair')
  const a=endpoint(trace[step-2]),b=endpoint(trace[step-1])
  requireThat(a!==b,'same lookup object')
  const {from,to}=calls[step].args
  requireThat(a===from&&b===to||a===to&&b===from,'unrelated lookup pair')
  executed(step,trace,from,to)
  const first=calls[step-2].args.query,second=calls[step-1].args.query
  requireThat(first&&second&&first!==second,'same reference')
  return {step,from,to,args:a===from?{from:first,to:second}:{from:second,to:first},...allowSingle&&{removed:2}}
}
function executed(step,trace,from,to){
  const edge=trace[step].find(w=>w.type==='draw.edge')
  const view=edge&&trace[step].find(w=>w.type==='draw.view'&&get(w,'object')===edge.id)
  requireThat(view&&get(view,'from')===from&&get(view,'to')===to,'different executed endpoints')
}

// Align outputs by producer and typed position. IDs in the editor, the
// knowledge library and the combined transaction have independent counters.
// Never subtract an offset from an object ID or rewrite a string-valued slot.
function remap(links,id){
  if(!links.has(id))return id
  const next=links.get(id)
  requireThat(next!==null,'reference to removed lookup')
  return next
}
function align(before,after,links,collapsed){
  requireThat(before.length===after.length,'output count')
  for(let i=0;i<before.length;i++){
    const a=before[i],b=after[i]
    requireThat(b.type===(i===0&&collapsed?collapsed:a.type),'output kind')
    requireThat(!links.has(a.id),'duplicate producer')
    links.set(a.id,b.id)
  }
  for(let i=collapsed?1:0;i<before.length;i++){
    const slots=before[i].slots.map(([k,t,v])=>[k,t,t==='ref'?remap(links,v):v])
    requireThat(equal(slots,after[i].slots),'changed output '+before[i].type)
  }
}
function checkPair(change,receipt){
  const record=receipt?.resolution
  requireThat(record?.rule==='connect','missing endpoint proof')
  for(const role of ['from','to']){
    const endpoint=record.endpoints[role]
    requireThat(endpoint.id===change.args[role]&&endpoint.result.status==='found'&&
      !endpoint.result.guessed&&equal(endpoint.result.objects,[change[role]])&&
      record.resolved[role]===change[role],'changed '+role+' endpoint')
  }
}

async function replay(active,state,syntax,original,trace,changes,execute){
  const selected=new Map(changes.map(c=>[c.step,c]))
  const removed=new Set(changes.flatMap(c=>c.removed===1?[c.step-1]:[c.step-2,c.step-1]))
  const tx=request(active,state,syntax),links=new Map(),trial=[],patched=[]
  const offered=new Set(tx.inputWires.filter(w=>w.type==='vm.value').map(w=>w.id))
  const positions=[],targets=[]
  let i=0,offset=0,previous
  // Teacher forcing only. Capture the provider receipts and build links from
  // the actual outputs before binding any consumer, including knowledge-get.
  const checked=await tx.predict({begin:()=>enc=>{
    if(previous!==undefined){
      align(trace[previous],tx.observations.slice(offset),links,selected.has(previous)?trial.at(-1).type:null)
      offset=tx.observations.length
    }
    while(removed.has(i)){
      for(const w of trace[i])links.set(w.id,null)
      i++
    }
    if(i===original.calls.length){
      targets.push(wireTarget(active.lib.config,enc,null))
      return null
    }
    const edit=selected.get(i)
    let call
    if(edit){
      requireThat(Object.entries(edit.args).every(([k,id])=>offered.has(id)||edit.removed===1&&id===edit[k]),'endpoint outside current reading')
      call={type:active.host.endpointHints?arrow:connect,args:{...edit.args}}
      positions.push({edit,position:trial.length})
    }else{
      const old=original.calls[i],args={}
      for(const [k,v] of Object.entries(old.args)){
        args[k]=remap(links,v)
        if(args[k]!==v)patched.push({step:i,slot:k,old:v,id:args[k]})
      }
      call={...old,args}
    }
    targets.push(wireTarget(active.lib.config,enc,call))
    trial.push(call)
    previous=i++
    return call
  }})
  if(checked.error||checked.partial||checked.interrupted||checked.cancelled)
    throw Error(checked.interrupted||checked.error||'partial replay')
  requireThat(checked.decisions===trial.length+1&&trial.length===original.calls.length-removed.size,'missing stop')
  for(const {edit,position} of positions)checkPair(edit,checked.receipts?.[position])

  // Use the caller's unmodified encoder to obtain the final targets. Its
  // unsummarized reply is what will actually enter the next turn's history.
  const result=await execute(state,syntax,trial)
  requireThat(equal(result.calls,trial)&&equal(result.targets,targets),'encoder labels differ')
  requireThat(equal(result.observations,checked.observations),'encoder trace differs')
  for(const key of ['scene','focus','pending','back','forward','index','last','names','world','interviewView','interviewHistory']){
    requireThat(equal(result.session[key],original.session[key]),'changed '+key)
  }
  // SOPWorldInstance stores its wires privately. Comparing the instance's
  // enumerable properties alone would miss changes to these two worlds.
  for(const key of ['current','interview']){
    const a=original.session[key],b=result.session[key]
    requireThat(a===b||a&&b&&equal([...a],[...b]),'changed '+key+' wires')
  }
  for(const key of ['response','interviewQuestion','changed','reply','svg']){
    requireThat(equal(result[key],original[key]),'changed '+key)
  }
  return {result,patched}
}

// Insert after any optional segment relabeling, with the menu already enabled.
// The plain order74 path keeps its original literal pointers.
export async function connected(active,state,syntax,calls,original,execute){
  const attempts=[],proposals=[],reasons={}
  const reject=(steps,failure)=>{
    reasons[failure]=(reasons[failure]??0)+1
    attempts.push({steps,failure})
  }
  const finish=(result,changes=[],patched=[])=>{
    const audit={labels:hash(result.calls),originalLabels:hash(calls),proposed:proposals.length,
      changes,patched,attempts,reasons}
    if(original.audit)audit.prior=original.audit
    return {...result,audit}
  }
  const arrows=calls.flatMap((c,i)=>c.type===arrow?[i]:[])
  if(!arrows.length)return finish(original)
  requireThat(equal(calls,original.calls),'incorrect input plan')
  let trace
  try{trace=groups(calls,original.observations)}
  catch(error){reject(arrows,reason(error));return finish(original)}
  for(const step of arrows){
    try{proposals.push(candidate(step,calls,trace,active.host.endpointHints))}
    catch(error){reject([step],reason(error))}
  }
  if(!proposals.length)return finish(original)
  requireThat(active.host.connectHints&&active.lib.config.ops.includes(connect)||
    active.host.endpointHints&&active.lib.config.currentSlots,'missing connect contract')
  requireThat(active.host.partialResults,'connection receipts required')
  const previous=active.host.segmentValues
  try{
    if(original.audit?.offered!==undefined)active.host.segmentValues=true
    const attempt=async changes=>{
      try{return await replay(active,state,syntax,original,trace,changes,execute)}
      catch(error){reject(changes.map(t=>t.step),reason(error))}
    }
    const full=await attempt(proposals)
    if(full)return finish(full.result,proposals,full.patched)
    // Leave an unsafe triple unchanged and retain independently verified ones.
    const kept=[]
    let best
    if(proposals.length>1)for(const change of proposals){
      const trial=await attempt([...kept,change])
      if(trial){kept.push(change);best=trial}
    }
    return best?finish(best.result,kept,best.patched):finish(original)
  }finally{active.host.segmentValues=previous}
}
