// Use identical commands before the first changed name to localize direct
// effects. Later calls have a different live state and are never paired.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
import {trace} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/capacity117/trace.mjs'
import {hashObject} from './files.mjs'

const create='tool.draw-node'
const rename='tool.draw-rename'
const set='tool.draw-set'
const contrast=(x,y)=>x?(y?'both':'lost'):(y?'gained':'neither')
function events(q,p,r,v,enabled){
  const live=trace(q,r,v)
  const sequence=[],names=[],other=[]
  let seen=0
  const missing=[...live.uncertain]
  for(const [i,step] of r.steps.entries()){
    const receipts=new Map((step.receipts??[]).map(x=>[x.position,x]))
    const records=new Map((step.observations??[]).map(w=>[w.id,w]))
    for(const [j,call] of step.calls.entries()){
      const {args,type}=call
      const t=live.rows[seen++],receipt=receipts.get(j+1),res=receipt?.resolution
      assert(t.position===j+1&&t.circuit===i+1&&t.type===type)
      const changed=res?.rule==='name'&&!!res.overrode
      if(!enabled)assert(res?.rule!=='name','Name completion present in disabled arm')
      const event={at:seen,circuit:i+1,position:j+1,call,changed,
        outcome:hashObject([receipt?.status,receipt?.issue,(receipt?.rows??[]).map(id=>records.get(id))])}
      if(type===create){
        const {label:hint}=t.slots[0]
        const resolved=res?.rule==='name'?res.resolved?.name:hint
        if(res?.rule==='name'&&hint!==undefined)assert.equal(res.hint.name,hint)
        if(changed)assert.notEqual(resolved,hint)
        const target=a=>typeof a==='string'&&p.nodes.includes(a)
        const committed=!!(t.active&&t.created?.length)
        if(committed)assert(t.created.length===1&&t.created[0].label===resolved)
        const item={at:seen,circuit:t.circuit,position:t.position,pointer:args.name,hint,resolved,
          retry:t.retry,status:t.status,committed,created:t.created?.[0]?.label,
          available:hint!==undefined,assignedHint:target(hint),assignedResult:target(resolved),changed,
          membership:hint===undefined?'unknown':contrast(target(hint),target(resolved)),
          assignedAdded:committed&&target(t.created[0].label),evidence:res?.reason,strength:res?.confidence}
        names.push(item)
        event.node=item
      }else if(type===rename||type===set&&(args.property==='p.label'||res?.rule==='name')||res?.rule==='name'){
        other.push({at:seen,type,changed,status:t.status,hint:res?.hint,resolved:res?.resolved})
      }
      sequence.push(event)
    }
    sequence.push({circuit:i+1,end:hashObject([step.error,step.partial,step.interrupted,step.decisions])})
  }
  assert.equal(seen,live.rows.length)
  return {sequence,names,other,missing}
}

function first(n,b){
  const raw=n.sequence,completed=b.sequence
  for(let i=0;i<Math.max(raw.length,completed.length);i++){
    const l=raw[i],r=completed[i]
    if(!l||!r||!same(l.call,r.call)||l.circuit!==r.circuit||l.position!==r.position)
      return {kind:'differentProgram',index:i}
    if(r.changed){
      if(!r.node)return {kind:'otherNameRule',at:r.at}
      assert(l.node&&l.node.hint===r.node.hint)
      return {kind:'correction',at:r.at,circuit:r.circuit,position:r.position,
        membership:r.node.membership,committed:contrast(l.node.committed,r.node.committed),
        assignedAdded:contrast(l.node.assignedAdded,r.node.assignedAdded),
        sameLocalEffect:l.outcome===r.outcome}
    }
    if(l.end!==r.end||l.outcome!==r.outcome)return {kind:'otherOutcome',index:i}
  }
  return {kind:'noDifference'}
}

export function labels(q,p,runs,domains){
  const n=events(q,p,runs.N.actual,domains.N,false)
  const b=events(q,p,runs.B.actual,domains.B,true)
  const trim=({names,other,missing})=>({names,other,missing})
  return {N:trim(n),B:trim(b),first:first(n,b)}
}

const n=(list,test)=>list.filter(test).length
const freq=(list,key)=>{
  const result={}
  for(const r of list){
    const value=r[key]??'unrecorded'
    result[value]=(result[value]??0)+1
  }
  return result
}
export function nameCounts(rows){
  const paired=rows.filter(r=>r.labels)
  const result={paired:paired.length}
  for(const k of ['N','B']){
    const detail=paired.map(r=>r.labels[k])
    const calls=detail.flatMap(t=>t.names)
    const proposals=calls.filter(a=>!a.retry),changes=proposals.filter(a=>a.changed)
    const committed=changes.filter(a=>a.committed)
    const other=detail.flatMap(t=>t.other)
    result[k]={attempted:calls.length,retries:calls.length-proposals.length,proposals:proposals.length,
      unavailable:n(proposals,a=>!a.available),assignedHints:n(proposals,a=>a.assignedHint),
      assignedResolutions:n(proposals,a=>a.assignedResult),assignedAdditions:n(proposals,a=>a.assignedAdded),
      corrections:changes.length,correctedMembership:freq(changes,'membership'),
      committed:committed.length,committedMembership:freq(committed,'membership'),
      missingTrace:n(detail,a=>a.missing.length),otherLabelCommands:other.length,
      otherLabelCorrections:n(other,a=>a.changed),evidence:freq(changes,'evidence'),strength:freq(changes,'strength')}
  }
  const first=paired.map(r=>r.labels.first),corrections=first.filter(r=>r.kind==='correction')
  result.first={kind:freq(first,'kind'),membership:freq(corrections,'membership'),
    committed:freq(corrections,'committed'),assignedAdded:freq(corrections,'assignedAdded'),
    sameLocalEffect:n(corrections,t=>t.sameLocalEffect)}
  result.after={}
  for(const r of paired){
    const t=r.labels.first
    const key=t.kind==='correction'?'assignedAdded/'+t.assignedAdded:t.kind
    const g=result.after[key]??={paired:0,complete:{},unasked:{},sceneOrFocusDifferent:0,programDifferent:0}
    g.paired++
    for(const [flag,counter] of [['completeSemantic','complete'],['unasked','unasked']]){
      const category=contrast(r.N[flag],r.B[flag])
      g[counter][category]=(g[counter][category]??0)+1
    }
    if(r.B.result!==r.N.result)g.sceneOrFocusDifferent++
    if(r.B.program!==r.N.program)g.programDifferent++
  }
  return result
}
