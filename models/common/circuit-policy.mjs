// Each partition requests a complete prediction from the selected policy.
// Only its committed state can reach a later partition. The UI adopts the
// aggregate once, after its normal gesture and reset approval checks.
import {syntaxCircuits} from './circuits.mjs'
import {circuitLink} from './circuit-link.mjs'

const lines=items=>items.filter(Boolean).join('\n')
const lookup=(mapping,value)=>mapping.get(value)??value

// Reindex only the display trace. The executor, transcript and per-circuit
// log all retain the real local IDs and arguments, including failed calls.
function display(steps){
  const calls=[],receipts=[],observations=[]
  let produced=0
  for(const [i,r] of steps.entries()){
    const circuit=i+1,offset=calls.length
    const ids=new Map()
    const add=key=>ids.set(key,'t'+(offset+Number(key.slice(1))))
    for(let j=0;j<r.calls.length;j++)add('t'+(j+1))
    for(const w of r.observations){
      if(/^d[0-9]+$/.test(w.id))ids.set(w.id,'d'+(++produced))
      else if(w.type==='knowledge.answer'||w.type==='knowledge.batch'||w.type==='knowledge.fact'){
        const parts=w.id.split('.')
        parts[1]=lookup(ids,parts[1])
        ids.set(w.id,parts.join('.'))
      }else if(w.type==='host.rejection'&&!ids.has(w.id))ids.set(w.id,'incomplete.'+circuit+'.'+w.id)
    }
    const id=v=>lookup(ids,v)
    for(const c of r.calls){
      calls.push({...c,circuit,args:Object.fromEntries(Object.entries(c.args).map(([k,v])=>[k,id(v)]))})
    }
    for(const t of r.receipts??[])receipts.push({...t,circuit,local:t.position,
      position:t.position+offset,rows:t.rows.map(id)})
    for(const w of r.observations)observations.push({...w,id:id(w.id),slots:w.slots.map(
      ([k,t,v])=>[k,t,t==='ref'?id(v):v])})
  }
  return {calls,receipts,observations}
}

export function assembleCircuits(before,steps,links){
  if(!steps.length)throw Error('Missing circuit predictions')
  const committed=steps.filter(r=>!r.error&&!r.cancelled)
  const last=committed.at(-1)
  const ok=!!last
  let session=last?.session??before
  const trace=display(steps)
  const controls=trace.calls.some(c=>c.type==='tool.draw-undo'||c.type==='tool.draw-redo')
  const changed=committed.some(r=>r.changed)
  if(changed&&!controls)session={...session,back:[...before.back,[before.scene,before.focus]],forward:[]}
  const text=lines(steps.map(r=>r.error?r.response||r.error:r.presentation.text))
  const sources=steps.flatMap((r,i)=>(r.presentation?.sources??[]).map(s=>'Part '+(i+1)+' · '+s))
  const citations=committed.flatMap(r=>r.presentation.citations??[])
  const knowledge=committed.some(r=>r.presentation.knowledge)
  const spoken=committed.findLast(r=>r.reply)
  const presentation={text,sources,citations,knowledge,speech:spoken?.presentation.speech}
  const consent=committed.filter(r=>r.consent)
  const targets=consent.flatMap(r=>r.consent.targets??[])
  // There may be several exchanges in the transcript. Never append an
  // artificial exchange or an inferred visitor reply after composition.
  const circuits=steps.map(({calls,decisions,observations,receipts,response,error,partial,interrupted,
      replySyntax,interviewQuestion,session,presentation},i)=>({
    index:i+1,calls,decisions,observations,receipts,response,error,partial,interrupted,
    replySyntax,interviewQuestion,turn:session.index/2,presentation}))
  return {...trace,session,circuits,links,changed,presentation,reply:spoken?.reply,
    ...(ok?{}:{error:text||'All circuits failed'}),
    ...(consent.length?{consent:{type:consent.every(r=>r.consent.type==='bulk-delete')?'bulk-delete':'unknown',targets}}:{}),
    decisions:steps.reduce((n,r)=>n+r.decisions,0),
    partial:steps.some(r=>r.error||r.partial||r.cancelled||r.interrupted),
    interrupted:lines(steps.map(r=>r.interrupted))||undefined,
    interviewQuestion:last?.interviewQuestion,
    response:lines(steps.map(r=>r.response||r.error))}
}

export function installCircuits(model,project=syntaxCircuits,{link=false}={}){
  if(model.circuitPolicy)throw Error('Circuits already installed')
  const run=model.run.bind(model)
  model.circuitPolicy=true
  model.run=async(runtime,state,reading)=>{
    const {parts,original}=project(reading)
    if(parts.length<=1)return run(runtime,state,reading)
    const steps=[]
    let current=state,preceding
    for(const part of parts){
      // Keep the full, already formalized message available to a selected
      // tool. Only the current part supplies argument pointers to the model.
      const input=Object.assign([],part,{completeReading:reading})
      if(preceding)input.preceding=preceding
      const result=await run(runtime,current,input)
      if(link)preceding=circuitLink(preceding,result,steps.length+1)
      if(!result.decisions&&!result.error)throw Error('Missing policy decision')
      steps.push(result)
      if(!result.error&&!result.cancelled)current=result.session
    }
    return assembleCircuits(state,steps,original.map(p=>p.joins))
  }
}
