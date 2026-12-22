// Offline label conversion. Never imported by policy or inference. A proposal
// comes exclusively from adjacent typed calls that already ran successfully.
import {createHash} from 'node:crypto'
import {isDeepStrictEqual as equal} from 'node:util'
import {presentedReply} from '../../../models/common/committed-replies.mjs'
import {evidence,request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {activeMemory} from '../../../wireVMTools/common/state.mjs'
import {record,summarize} from '../../../wireVMTools/common/receipts.mjs'
import {all,get,perception} from '../../../wireVMTools/common/wires.mjs'
import {targetOperations,targetValue} from '../../../wireVMTools/diagram/target-menu.mjs'

const find='tool.draw-find'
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

// A component is usable only when it owns exactly one finite clause. Remove
// top-level coordination of clauses and explicit ellipsis links only. Retain
// all nominal coordination, relations and shared attachments, so unclear or
// cross-clause evidence cannot be folded into an edit.
function owners(inputs){
  const wires=new Map(inputs.filter(w=>w.type.startsWith('syntax.')).map(w=>[w.id,w]))
  const finite=w=>w?.type==='syntax.clause'&&get(w,'form')!=='nonfinite'
  const refs=w=>w.slots.filter(([,kind])=>kind==='ref')
  const owned=new Set([...wires.values()].flatMap(w=>refs(w).map(t=>t[2])))
  const links=new Map([...wires.keys()].map(id=>[id,[]]))
  for(const w of wires.values()){
    if(w.type==='syntax.coordination'&&!owned.has(w.id)&&all(w,'conjunct').length>=2&&
        all(w,'conjunct').every(k=>finite(wires.get(k))))continue
    for(const [role,,id] of refs(w)){
      const target=wires.get(id)
      requireThat(target,'unbound syntax')
      if(role==='ellipsis'&&get(w,'form')==='fragment'&&finite(target))continue
      links.get(id).push(w.id)
      links.get(w.id).push(id)
    }
  }
  const result=new Map()
  for(const id of wires.keys()){
    if(result.has(id))continue
    const component=new Set([id]),clauses=[]
    for(const k of component){
      if(finite(wires.get(k)))clauses.push(k)
      for(const other of links.get(k))component.add(other)
    }
    for(const k of component)result.set(k,clauses)
  }
  return result
}

function proofs(active,state,syntax){
  const inputs=perception(active.host,syntax,state.index)
  const wires=new Map(inputs.map(w=>[w.id,w]))
  const offered=new Set(wires.keys()),publicIds=new Set(active.lib.config.public.map(w=>w.id))
  const owner=owners(inputs)
  return (op,args)=>{
    const clause={},evidence={}
    requireThat(targetValue(op,'target',wires.get(args.target),offered,wires),'target outside current reading')
    for(const [role,id] of Object.entries(args)){
      if(publicIds.has(id))continue
      const w=wires.get(id)
      requireThat(w?.type==='vm.value','nonliteral '+role)
      const src=wires.get(get(w,'source'))
      requireThat(src&&get(w,'source')&&all(w,'source').length===1,'unknown source')
      const ids=src.type==='vm.evidence'?all(src,'source'):[src.id]
      requireThat(ids.length&&ids.every(k=>owner.get(k)?.length),'unattached '+role)
      const clauses=[...new Set(ids.flatMap(k=>owner.get(k)))]
      requireThat(clauses.length===1,'multiple clauses for '+role)
      clause[role]=clauses
      evidence[role]=ids
    }
    const [id]=clause.target
    requireThat(Object.values(clause).every(c=>c[0]===id),'different clauses')
    return {clause:{id,...clause},evidence}
  }
}

function candidate(step,calls,trace,proof){
  const {type,args}=calls[step],{target}=args
  requireThat(calls[step-1]?.type===find,'no adjacent lookup')
  const [lookup,outcome]=trace[step-1]
  requireThat(trace[step-1].length===2&&outcome.type==='draw.outcome'&&
    get(outcome,'by')===lookup.id,'missing lookup receipt')
  requireThat(get(outcome,'status')==='found'&&all(outcome,'object').length===1,'nonunique lookup')
  requireThat(!get(outcome,'guessed'),'guessed lookup')
  requireThat(get(outcome,'object')===target,'unrelated lookup')
  const [edit,...rows]=trace[step]
  const result=rows.find(w=>w.type==='draw.result'&&get(w,'by')===edit.id)
  requireThat(get(edit,'target')===target&&result&&get(result,'status')==='changed'&&
    equal(all(result,'object'),[target])&&rows.some(w=>w.type==='draw.view'&&get(w,'object')===target)&&
    rows.some(w=>w.type==='draw.focus'&&get(w,'object')===target),'different executed target')
  const query=calls[step-1].args.query
  requireThat(query&&get(lookup,'query')===query,'different executed query')
  let available=true
  for(let i=step+1;i<calls.length;i++){
    const refs=Object.values(calls[i].args)
    requireThat(!refs.includes(lookup.id)&&!refs.includes(outcome.id),'lookup result reused')
    if(available&&calls[i].type===find&&trace[i][1]?.type==='draw.outcome'){
      const next=trace[i][1]
      if(get(next,'status')==='found'&&equal(all(next,'object'),[target]))available=false
    }
    requireThat(!available||!refs.includes(target),'lookup target reused')
  }
  const replacement={...args,target:query}
  return {step,removed:1,target,args:replacement,...proof(type,replacement)}
}

// Preserve references to existing objects by identity. Only references to
// emitted wires can move. Their producers are paired by typed output order.
function remap(links,id){
  if(!links.has(id))return id
  const next=links.get(id)
  requireThat(next!==null,'reference to removed lookup')
  return next
}
function align(before,after,links,change){
  requireThat(before.length===after.length,'output count')
  for(let i=0;i<before.length;i++){
    const a=before[i],b=after[i]
    requireThat(b.type===a.type,'output kind')
    requireThat(!links.has(a.id),'duplicate producer')
    links.set(a.id,b.id)
  }
  for(let i=0;i<before.length;i++){
    const slots=before[i].slots.map(([k,t,v])=>[k,t,t!=='ref'?v:
      i===0&&k==='target'&&change?change.args.target:remap(links,v)])
    requireThat(equal(slots,after[i].slots),'changed output '+before[i].type)
  }
}

function checkTarget(change,outcome,receipt){
  const proof=receipt?.resolution
  requireThat(proof?.rule==='target','missing target proof')
  const {id,result,query}=proof.target
  requireThat(id===change.args.target&&query===proof.hint.target&&result.status==='found'&&
    !result.guessed&&equal(result.objects,[change.target])&&proof.resolved.target===change.target&&
    equal(result.basis,all(outcome,'basis'))&&equal(result.skipped??[],all(outcome,'skipped')),
    'changed target proof')
}

function checkSession(a,b){
  for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
    if(key==='current'||key==='interview'){
      // Persistent graphs store their wire collections in private fields.
      requireThat(a[key]===b[key]||a[key]&&b[key]&&equal([...a[key]],[...b[key]]),'changed '+key+' wires')
    }else requireThat(equal(a[key],b[key]),'changed '+key)
  }
}

function checkAnswer(active,a,b){
  const context={activeMemory,get,evidence,catalog:active.host.public}
  const before=presentedReply(a,context),after=presentedReply(b,context)
  // A removed read must also disappear from the operation log. Only the
  // answer and the visitor-facing fact citations enter this equality.
  for(const key of ['body','text','knowledge','citations','speech'])
    requireThat(equal(before[key],after[key]),'changed presented '+key)
}

async function replay(active,state,syntax,original,trace,changes,execute){
  const selected=new Map(changes.map(c=>[c.step,c]))
  const removed=new Set(changes.map(c=>c.step-1))
  const tx=request(active,state,syntax),links=new Map(),trial=[],patched=[],steps=[],targets=[]
  let i=0,offset=0,previous
  // Teacher forcing only. A live executor, including its independent-call
  // receipts, checks the whole new plan on the original pre-turn state.
  const checked=await tx.predict({begin:()=>enc=>{
    if(previous!==undefined){
      align(trace[previous],tx.observations.slice(offset),links,selected.get(previous))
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
    const base=original.calls[i],edit=selected.get(i),args={}
    for(const [k,id] of Object.entries(edit?.args??base.args)){
      args[k]=remap(links,id)
      if(args[k]!==id)patched.push({step:i,slot:k,old:id,id:args[k]})
    }
    const call={...base,args}
    targets.push(wireTarget(active.lib.config,enc,call))
    trial.push(call)
    steps.push(i)
    previous=i++
    return call
  }})
  if(checked.error||checked.partial||checked.interrupted||checked.cancelled)
    throw Error(checked.interrupted||checked.error||'partial replay')
  requireThat(checked.decisions===trial.length+1&&trial.length===original.calls.length-removed.size,'missing stop')

  // Reconstruct the original user-facing receipts from the actual archived
  // observations. The old step() route omits this presentation layer.
  const old=summarize({...original},trace.map((rows,j)=>record(j+1,original.calls[j].type,rows)))
  requireThat(!old.partial&&checked.receipts.length===steps.length,'invalid receipts')
  for(const [position,step] of steps.entries()){
    const current=checked.receipts[position],prior=old.receipts[step]
    if(selected.has(step))checkTarget(selected.get(step),trace[step-1][1],current)
    const {resolution,intent,...body}=current
    const expected={...prior,position:position+1,rows:prior.rows.map(k=>remap(links,k))}
    requireThat(equal(body,expected),'changed receipt')
  }
  checkSession(old.session,checked.session)
  checkAnswer(active,old,checked)

  // Check the encoder too, including its unsummarized next-turn reply.
  const result=await execute(state,syntax,trial)
  requireThat(equal(result.calls,trial)&&equal(result.targets,targets),'encoder labels differ')
  requireThat(equal(result.observations,checked.observations),'encoder trace differs')
  checkSession(original.session,result.session)
  for(const key of ['response','interviewQuestion','changed','reply','svg'])
    requireThat(equal(result[key],original[key]),'changed '+key)
  checkAnswer(active,original,result)
  return {result,patched}
}

export async function targeted(active,state,syntax,calls,original,execute){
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
  const edits=calls.flatMap((c,i)=>targetOperations.includes(c.type)?[i]:[])
  if(!edits.length)return finish(original)
  requireThat(equal(calls,original.calls),'incorrect input plan')
  requireThat(active.host.targetHints&&active.lib.config.currentSlots&&active.host.partialResults,
    'missing edit target contract')
  let trace,proof
  try{
    trace=groups(calls,original.observations)
    proof=proofs(active,state,syntax)
  }catch(error){reject(edits,reason(error));return finish(original)}
  for(const step of edits){
    try{proposals.push(candidate(step,calls,trace,proof))}
    catch(error){reject([step],reason(error))}
  }
  if(!proposals.length)return finish(original)
  const attempt=async changes=>{
    try{return await replay(active,state,syntax,original,trace,changes,execute)}
    catch(error){reject(changes.map(t=>t.step),reason(error))}
  }
  const full=await attempt(proposals)
  if(full)return finish(full.result,proposals,full.patched)
  const kept=[]
  let best
  if(proposals.length>1)for(const change of proposals){
    const trial=await attempt([...kept,change])
    if(trial){kept.push(change);best=trial}
  }
  return best?finish(best.result,kept,best.patched):finish(original)
}
