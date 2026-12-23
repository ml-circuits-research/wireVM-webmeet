import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {groups} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/capacity117/offered.mjs'
import {scope,circuit} from './syntax.mjs'

const find='tool.draw-find'
const supported=new Set(['tool.draw-set','tool.draw-rename','tool.draw-scale','tool.draw-arrow','tool.draw-node'])

function evidence(ctx,role,pointer,receipt){
  const resolution=receipt.resolution
  const coordinates=resolution?.consumed??[]
  const checked=coordinates.every(i=>Number.isInteger(i)&&i>=0&&i<ctx.size)
  const selected=ctx.fromPointer(pointer)
  const ids=[...new Set([...selected,...checked?ctx.fromPositions(coordinates):[]])]
  // The catalog directions supplied to a scale have no textual pointer.
  // Explicit strong consumed evidence can identify their SOP owner.
  const measured=role==='direction'&&coordinates.length&&resolution?.rule==='size'&&
    resolution.confidence==='strong'&&!resolution.guessed
  const weak=!checked||!selected.length&&!measured||!!resolution?.overrode||
    resolution?.decision==='ask'||resolution?.confidence==='weak'
  return {role,pointer,ids,weak,coordinates,direct:selected}
}

function visibleTarget(receipt,records,call){
  const views=receipt.rows.map(id=>records.get(id)).filter(w=>w?.type==='draw.view')
  if(views.length!==1)return
  const view=views[0],id=get(view,'object')
  if(call.type==='tool.draw-arrow'){
    if(get(view,'from')!==call.args.from||get(view,'to')!==call.args.to)return
  }else if(call.type==='tool.draw-node'){
    if(!receipt.rows.some(key=>key===id&&records.get(key)?.type==='draw.node'))return
  }else if(call.args.target!==id)return
  return id
}

// A link by matching object ID does not establish the neural provenance of
// a reference. Count it only if one successful local lookup can supply it.
export function inspectPart(ctx,step,stepIndex,transactionError){
  const found=new Map(),events=[]
  const records=new Map((step.observations??[]).map(w=>[w.id,w]))
  const subject=(name,key)=>{
    const links=found.get(key)??[]
    return links.length===1?{...links[0],role:name,object:key}:
      {role:name,object:key,ids:[],lookups:links.map(m=>m.lookup)}
  }
  for(const rc of step.receipts??[]){
    const call=step.calls[rc.position-1]
    if(!call){assert(rc.issue||rc.status==='incomplete');continue}
    assert.equal(rc.type,call.type)
    const {type,args}=call
    if(type===find&&rc.status==='found'&&!rc.issue&&rc.matches?.length===1){
      const id=rc.matches[0],list=found.get(id)??[]
      list.push({...evidence(ctx,'lookup',args.query,rc),lookup:rc.position})
      found.set(id,list)
    }
    if(rc.status!=='changed'||rc.issue||!type.startsWith('tool.draw-'))continue
    const event={circuit:stepIndex+1,position:rc.position,type,active:!transactionError&&!step.error&&!step.cancelled,
      localClauses:ctx.marked.clauses.map(m=>m.id),localRelations:ctx.marked.relations.map(m=>m.id)}
    events.push(event)
    if(!supported.has(type)){
      event.kind='unsupportedOperation'
      continue
    }
    const target=visibleTarget(rc,records,call)
    let roles
    if(type==='tool.draw-arrow'){
      roles=[subject('from',args.from),subject('to',args.to)]
    }else if(type==='tool.draw-node'){
      roles=[evidence(ctx,'name',args.name,rc)]
    }else{
      const role=type==='tool.draw-rename'?'name':type==='tool.draw-set'?'value':'direction'
      roles=[subject('target',args.target),evidence(ctx,role,args[role],rc)]
    }
    const result=scope(ctx.graph,ctx.marked,roles)
    Object.assign(event,result,{target,override:!!rc.resolution?.overrode})
    if(!target||event.override){
      event.provisional=event.kind
      event.kind='unclear'
    }
    event.bound=event.kind==='sameFiniteClause'
    event.strict=event.bound&&roles.length>=2&&event.isolatedImperative
  }
  return events
}

// This tests an observable edit on the single attributed object. Changes to
// a future step or a different object never establish a prevented loss.
export function visibleChange(before,after,event){
  if(!event?.active||!event.target)return false
  const a=before.objects.find(o=>o.id===event.target),b=after.objects.find(o=>o.id===event.target)
  if(!b||same(a,b))return false
  if(event.type==='tool.draw-node')return !a&&b.kind==='node'
  if(event.type==='tool.draw-arrow')return !a&&b.kind==='edge'
  return !!a&&a.kind===b.kind
}

export function observe(host,q,r,x,network,hasMark){
  const row={status:x.status,observed:x.observed}
  if(!x.observed)return row
  row.changed=network?!x.unchanged:x.changed
  row.exact=x.exactBoard
  row.complete=network?x.completeSemantic:x.complete
  if(!hasMark)return row
  const {result}=groups(q.whole,r.regions)
  assert.equal(result.length,r.steps.length)
  const parts=result.map(group=>circuit(host,group))
  const events=r.steps.flatMap((step,i)=>inspectPart(parts[i],step,i,r.error))
  row.events=events
  const writes=events.filter(e=>e.active)
  for(const e of writes)e.visible=visibleChange(q.scene,r.scene,e)
  row.anyInPart=writes.some(e=>e.localClauses.length)
  row.sameFinite=writes.some(e=>e.visible&&e.bound)
  row.strict=writes.some(e=>e.visible&&e.strict)
  row.singleBound=row.changed&&writes.length===1&&row.sameFinite
  row.singleStrict=row.changed&&writes.length===1&&row.strict
  row.partMarks=parts.map(s=>s.marked)
  return row
}
