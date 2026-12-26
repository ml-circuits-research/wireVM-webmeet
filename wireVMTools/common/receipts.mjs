// Host observations describe a single attempted operation. A rejection supplies
// no editable address and cannot be mistaken for a successful tool result.
import {atom,str,wire,get,all} from './wires.mjs'
import {validateWire} from './sop-world-instance.mjs'
import profile from './rejection-profile.mjs'

export function rejection(position,{type,args},issue,status='failed',missing=[]){
  const row=wire('t'+position,'host.rejection',
    atom('position',position),str('operation',type),atom('status',status),str('issue',issue),
    ...Object.entries(args).map(([slot,key])=>str('argument',slot+'=$'+key)),
    ...missing.map(key=>str('unavailable',key)))
  validateWire(profile,row)
  return row
}

export function record(position,type,rows){
  const result=rows.find(w=>w.type==='draw.result')
  const lookup=rows.find(w=>w.type==='draw.outcome')
  const error=rows.find(w=>w.type==='host.rejection')
  const detail=error??result??lookup
  const status=detail?get(detail,'status'):'done'
  const action={position,type,status,rows:rows.map(w=>w.id)}
  if(error)action.issue=get(error,'issue')
  if(result)action.description=get(result,'text')
  if(lookup){
    action.matches=all(lookup,'object')
    action.basis=all(lookup,'basis')
  }
  return action
}

const name=type=>type.replace('tool.draw-','').replace('tool.','').replaceAll('-',' ')
export function describeReceipt(r){
  if(r.resolution?.decision==='ask')return r.issue
  if(!r.issue&&r.resolution?.disclosure){
    const {source,label}=r.resolution.disclosure
    return 'I took “'+source+'” to mean '+label+'.'
  }
  // Undo or redo with nothing to go back to, a layout with nothing to lay out, in words for a visitor. The policy reads the tool's own short reason.
  if(r.issue==='Empty history')return 'There is nothing to '+name(r.type)+'.'
  if(r.issue==='Not enough nodes')return 'The drawing has fewer than two nodes, so there is nothing to arrange or connect.'
  if(r.issue)return 'Could not '+name(r.type)+' ('+r.position+'). '+r.issue
  if(r.stated)return ''
  if(r.status==='missing')return 'I found nothing on the drawing that fits that.'
  if(r.status==='ambiguous')return 'More than one thing on the drawing fits that.'
  if(r.status==='conflict')return 'What that says of the thing does not fit any one on the drawing.'
  return r.description??''
}

// What the visitor reads where every call of a part failed. A refusal in the tool's own words stands as it is,
// once, without the name of the call; a call that the policy repeated after it adds nothing. With Auto-draw off a
// statement was answered "Could not node (1). Auto-draw is off, …" and then "Could not node (2). Stopped at
// request 2. It repeats the rejected request 1." (owner, 25 December: the replies read badly).
export function failedLines(receipts){
  const said=new Set(),own=receipts.some(r=>r.issue&&r.status!=='skipped')
  return receipts.map(r=>{
    if(r.resolution?.decision==='refuse'){
      if(said.has(r.issue))return ''
      said.add(r.issue)
      return r.issue
    }
    return own&&r.status==='skipped'?'':describeReceipt(r)
  }).filter(Boolean)
}

// Presentation follows the actual calls. The caller keeps a separate copy of
// the approved tool answers, including any follow-up question, for history.
export function summarize(result,receipts){
  if(result.knowledgeReads){
    const {unfinished,empty}=result.knowledgeReads
    const answers=new Map(result.observations.filter(w=>w.type==='knowledge.answer').map(w=>[w.id,get(w,'text')]))
    for(const entry of receipts){
      if(entry.type==='tool.knowledge-find'&&entry.rows.some(id=>unfinished.includes(id))){
        entry.status='incomplete'
        entry.issue='The lookup has no answer.'
      }
      if(entry.type.startsWith('tool.knowledge-')&&!entry.issue){
        const text=entry.rows.map(id=>answers.get(id)??empty?.get(id)).find(Boolean)
        if(text)entry.description=text
      }
    }
  }
  // The next answer already says what was not found, or asks which of several is meant.
  for(const [i,r] of receipts.entries()){
    const next=receipts[i+1]
    if(next?.type==='tool.draw-ask'&&!next.issue&&(r.status==='missing'&&next.status==='unchanged'||r.status==='ambiguous'))r.stated=true
  }
  const failed=receipts.filter(r=>r.issue)
  // What the visitor reads. Where something was done, a call that the policy repeated after its refusal adds
  // nothing to what the refusal said. A refusal that the tool worded itself stands without the name of the call:
  // "An arrow from “Kiln” to “Crating” is already on the drawing."
  const worked=receipts.some(r=>!r.issue)
  const shown=r=>worked&&r.status==='skipped'?'':r.issue&&r.resolution?.decision==='refuse'?r.issue:describeReceipt(r)
  // A refusal in the tool's own words is said once, however many calls it refused.
  const refusals=new Set()
  const reports=receipts.map(r=>{
    const line=shown(r)
    if(!r.issue||r.resolution?.decision!=='refuse')return line
    if(refusals.has(line))return ''
    refusals.add(line)
    return line
  }).filter(Boolean)
  if((failed.length||reports.length>1||receipts.some(r=>r.resolution?.disclosure))&&reports.length){
    const question=result.interviewQuestion
    const other=result.response?.split('\n').filter(t=>t!==question&&!reports.includes(t))??[]
    if(!result.knowledgeReads&&result.observations.some(w=>w.type==='knowledge.answer'))reports.push(...other)
    if(question)reports.push(question)
    result.response=reports.join('\n')
  }
  return {...result,receipts,partial:failed.length>0}
}
