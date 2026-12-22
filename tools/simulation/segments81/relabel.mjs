// Offline only. Select a covering syntactic attachment of a verified value.
// Keep a replacement only if the same executor reproduces the same effects.
import {createHash} from 'node:crypto'
import {isDeepStrictEqual as equal} from 'node:util'
import {sourceSegments} from '../../../wireVMTools/common/source-segments.mjs'
import {handle,all,get} from '../../../wireVMTools/common/wires.mjs'

const digest=calls=>createHash('sha256').update(JSON.stringify(calls)).digest('hex')
const slots=new Map([['tool.draw-find','query'],['tool.draw-node','name'],
  ['tool.draw-rename','name'],['tool.draw-set','value']])

function choices(syntax,calls){
  const parts=syntax.flatMap(w=>w.sourceOrder)
  const spans=sourceSegments(syntax)
  const replace=[]
  for(const [step,{type,args}] of calls.entries()){
    const role=slots.get(type),old=args[role]
    if(!role||!old?.startsWith('literal.'))continue
    const offered=[]
    for(const span of spans.values()){
      let match
      for(let first=span.first;first<=span.last&&!match;first++){
        let value=''
        for(let last=first;last<=span.last;last++){
          value+=(value?' ':'')+parts[last].value
          if('literal.'+handle(value)===old){
            match={step,type,role,old,id:span.id,kind:span.kind,
              width:span.last-span.first+1,original:last-first+1}
            break
          }
        }
      }
      if(match)offered.push(match)
    }
    // An occurrence in another clause is not interchangeable. If the same
    // literal occurs twice, leave it intact unless the attachment is unique.
    const smallest=offered.sort((a,b)=>a.width-b.width)[0]
    if(smallest&&!offered.slice(1).some(x=>x.width===smallest.width))replace.push(smallest)
  }
  return {replace,offered:spans.size}
}

const outcomes=r=>r.observations.filter(w=>w.type==='draw.outcome').map(w=>[get(w,'status'),all(w,'object')])
function difference(original,r){
  if(!equal(original.session.scene,r.session.scene))return 'board'
  if(original.session.focus!==r.session.focus)return 'focus'
  if(!equal(original.session.pending,r.session.pending))return 'question'
  if(original.response!==r.response)return 'response'
  if(!equal(outcomes(original),outcomes(r)))return 'lookup'
  if(original.interviewQuestion!==r.interviewQuestion)return 'profile'
}

export async function segmented(active,state,syntax,calls,original,execute){
  const {replace,offered}=choices(syntax,calls)
  const attempts=[]
  const finish=(result,changes)=>{
    const labels=digest(result.calls)
    const audit={labels,originalLabels:digest(calls),offered,proposed:replace.length,changes,attempts}
    return {...result,audit}
  }
  async function replay(changes){
    const trial=structuredClone(calls)
    for(const {step,role,id} of changes)trial[step].args[role]=id
    let failure
    try{
      const actual=await execute(state,syntax,trial)
      failure=difference(original,actual)
      if(!failure)return actual
    }catch(e){failure=e.message.split('\n')[0].slice(0,150)}
    attempts.push({steps:changes.map(x=>x.step),failure})
  }
  const previous=active.host.segmentValues
  try{
    active.host.segmentValues=true
    const full=await replay(replace)
    if(full)return finish(full,replace)
    // Recover independent replacements when a particular tool refuses a
    // wider span. No made-up input, no altered action, no row is dropped.
    const kept=[]
    let valid
    if(replace.length>1)for(const candidate of replace){
      const actual=await replay([...kept,candidate])
      if(actual){kept.push(candidate);valid=actual}
    }
    if(valid)return finish(valid,kept)
    const baseline=await execute(state,syntax,calls)
    const error=difference(original,baseline)
    if(error)throw Error('Unchanged plan differs after adding segment pointers: '+error)
    return finish(baseline,[])
  }finally{active.host.segmentValues=previous}
}
