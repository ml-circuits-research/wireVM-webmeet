// An optional argument resolver inside an already selected drawing tool.
// This module has no dispatcher, executor, reader, board writes or fallback.
import {all,get,handle} from '../../../wireVMTools/common/wires.mjs'
import book from '../../../wireVMTools/diagram/parameters/book.mjs'
import {field,folded,occurrences,objectMentions,words} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {arrowParameters} from '../../../wireVMTools/diagram/parameters/arrow.mjs'
import {completeLabel} from '../../../wireVMTools/diagram/parameters/label.mjs'

const unique=values=>[...new Set(values)]
const ids=part=>part.wires.map(k=>'u'+part.sentence+'.'+k)
const indices=span=>span.map(p=>p.index)
const describe=span=>({indices:indices(span),wires:unique(span.flatMap(ids)),text:words(span)})
const touches=(a,b)=>a.some(p=>b.includes(p))
const same=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x))
const node=(scene,mem,id)=>mem.get(id)?.type==='draw.node'&&scene.objects.find(o=>o.kind==='node'&&o.id===id)

// The pointer, every source wire and the occurrence must belong to this turn.
// A merged value with several mentions doesn't identify a single attachment.
function occurrence(pointer,value,scope,{mem,evidence}){
  const current=mem.get('user'),v=mem.get(pointer)
  if(current?.type!=='channel.turn'||!evidence.has('user')||!evidence.has(pointer)||
     v?.type!=='vm.value'||get(v,'text')!==value)return
  const w=mem.get(get(v,'source'))
  if(!w||!evidence.has(w.id)||w.type==='vm.evidence'&&get(w,'turn')!=='user')return
  const sources=w.type==='vm.evidence'?all(w,'source'):[w.id]
  const members=new Set(all(current,'member'))
  if(!sources.length||sources.some(k=>!members.has(k)||!evidence.has(k)||!mem.has(k)))return
  const hits=occurrences(scope.parts,value).filter(span=>same(unique(span.flatMap(ids)),sources))
  if(hits.length===1&&words(hits[0])===value)return hits[0]
}

// A prior successful lookup is allowed to locate its own operand. It cannot
// contribute a different object, even when both selected IDs are identical.
function operands(scene,scope,selected){
  const mentions=objectMentions(scope.parts,scene)
  const spans=mentions.filter(m=>selected.includes(m.id)).map(m=>({...m,via:'label'}))
  const other=[]
  for(const {id,query} of scope.references){
    for(const span of occurrences(scope.parts,query)){
      if(!selected.includes(id)){
        other.push(span)
        continue
      }
      if(mentions.some(m=>m.id!==id&&touches(m.span,span)))continue
      const found=spans.find(m=>m.id===id&&same(span,m.span))
      if(!found)spans.push({id,span,via:'lookup'})
      else if(found.via==='label')found.via='label and lookup'
    }
  }
  const anchors=spans.filter(m=>!spans.some(other=>m.id===other.id&&other.span.length>m.span.length&&
    m.span.every(p=>other.span.includes(p))))
  return {mentions,anchors,other}
}

// A comma can split one instruction into several surface segments. Rejoin
// only through actual SOP links. Never cross coordination or two finite heads.
function regions(scope,{mem,evidence}){
  const turn=mem.get('user')
  if(turn?.type!=='channel.turn'||!evidence.has(turn.id))return []
  const links=new Map(all(turn,'member').filter(id=>evidence.has(id)&&
    mem.get(id)?.type!=='syntax.coordination').map(id=>[id,[]]))
  for(const [id,edges] of links){
    const row=mem.get(id)
    if(!row?.type.startsWith('syntax.'))return []
    for(const [,kind,other] of row.slots)if(kind==='ref'&&links.has(other)){
      edges.push(other)
      links.get(other).push(id)
    }
  }
  const results=[],seen=new Set()
  for(const id of links.keys()){
    if(seen.has(id))continue
    const component=new Set([id])
    for(const member of component){
      seen.add(member)
      for(const other of links.get(member))component.add(other)
    }
    const clauses=[...component].map(k=>mem.get(k)).filter(w=>w.type==='syntax.clause')
    if(clauses.filter(w=>get(w,'form')!=='nonfinite').length>1)continue
    const local=scope.parts.filter(p=>ids(p).every(k=>component.has(k)))
    if(!local.length||local.some((p,i)=>p.index!==local[0].index+i||p.sentence!==local[0].sentence))continue
    results.push(local)
  }
  return results
}

function orient(scene,a,scope,call,{record:log,keep,accept,ask}){
  const pair=[a.from,a.to]
  log.selectedPair=pair
  if(pair[0]===pair[1])return keep('duplicate endpoints require validation')
  if(pair.some(k=>!node(scene,call.mem,k))||a.from!==call.args.from||a.to!==call.args.to)
    return keep('unbound node pointers')
  const {mentions,anchors,other}=operands(scene,scope,pair)
  const both=regions(scope,call).filter(local=>
    pair.every(id=>anchors.some(m=>m.id===id&&m.span.every(p=>local.includes(p)))))
  if(both.length!==1)return keep('no unique local pair')
  const [local]=both
  const hits=anchors.filter(m=>touches(local,m.span))
  if(hits.length!==2||touches(hits[0].span,hits[1].span)||
     mentions.some(m=>!pair.includes(m.id)&&touches(local,m.span))||other.some(span=>touches(local,span)))
    return keep('competing local operands')
  log.segments=unique(local.map(p=>p.segment))
  if(log.segments.length===1)log.segment=log.segments[0]
  log.anchors=hits.map(({id,span,via})=>({id,via,...describe(span)}))
  const protectedParts=hits.flatMap(m=>m.span)
  const inside=protectedParts.filter(p=>!p.literal&&p.types.includes('syntax.relation')&&field(book.endRole,p.key))
  log.internalRelations=inside.map(p=>({...describe([p]),links:p.links}))
  log.skipped=local.filter(p=>!protectedParts.includes(p)).map(p=>p.value)
  const notes=scope.notes.map(n=>n.orientation??n)
  const references=hits.map(({id,span})=>({id,query:words(span)}))
  // Preserve the SOP text and original coordinates. Only expose directional
  // links external to an operand. For instance, the "from" inside an ordinal
  // describes the node's position, not the role it plays in this arrow.
  const parts=local.map(p=>inside.includes(p)?{...p,links:[]}:p)
  const context={parts,notes,references}
  let orientation
  try{
    orientation=arrowParameters(scene,a,context)
  }catch(error){
    if(!error.resolution)throw error
    return ask(error)
  }
  if(orientation.decision==='hint')return keep(orientation.reason)
  const chosen=local.filter(p=>orientation.consumed.includes(p.index))
  if(!chosen.length||touches(chosen,protectedParts))return keep('direction inside an operand')
  if(!same(pair,[orientation.resolved.from,orientation.resolved.to]))
    throw Error('Orientation cannot supply an endpoint')
  log.markers=chosen.map(p=>({...describe([p]),links:p.links}))
  log.skipped=local.filter(p=>!protectedParts.includes(p)&&!chosen.includes(p)).map(p=>p.value)
  return accept(orientation.resolved,chosen,orientation.reason)
}

function complete(c,scene,a,scope,call,{record:log,keep,accept}){
  const key=call.type==='tool.draw-set'?'value':'name'
  const hint=a[key],target=a.target
  if(call.type!=='tool.draw-node'){
    log.subject=target
    if(!node(scene,call.mem,target)||target!==call.args.target)return keep('unbound subject')
  }
  const seed=occurrence(call.args[key],hint,scope,call)
  if(!seed)return keep('no single current name occurrence')
  const {wires}=describe(seed)
  if(wires.length!==1||call.mem.get(wires[0])?.type!=='syntax.nominal')return keep('no single nominal')
  const group=scope.parts.filter(p=>ids(p).includes(wires[0]))
  const first=group[0]
  log.segment=first.segment
  log.seed=describe(seed)
  if(group.some((p,i)=>p.segment!==first.segment||p.index!==first.index+i||p.wires.length!==1||
      i&&p.boundary||p.symbol||p.literal&&p.literal!=='compound'))return keep('split or quoted name')
  const name=words(group)
  const pointer='literal.'+handle(name)
  if(!same(group,occurrence(pointer,name,scope,call)??[]))return keep('whole nominal unavailable')
  const used=new Set(scope.notes.flatMap(r=>r.consumed??[]))
  if(group.some(p=>used.has(p.index)))return keep('name already used')
  const {mentions,anchors,other}=operands(scene,scope,target?[target]:[])
  if(mentions.some(m=>touches(m.span,group))||anchors.some(m=>touches(m.span,group))||
      scene.objects.some(o=>folded(o.label)===folded(name)))return keep('occupied name or subject')
  log.offer={pointer,...describe(group)}
  if(name===hint)return accept(a,group,'whole offered nominal')
  // A relative clause can make the component larger than the selected
  // predicate. In that case stay in the original, narrower surface segment.
  const local=regions(scope,call).find(row=>row.includes(first))??
    scope.parts.filter(p=>p.segment===first.segment)
  const heads=unique(local.flatMap(ids)).map(k=>call.mem.get(k)).filter(w=>
    w?.type==='syntax.clause'&&get(w,'form')!=='nonfinite')
  if(heads.length>1)return keep('multiple local predicates')
  const labels=mentions.filter(m=>touches(local,m.span))
  const active=anchors.filter(m=>touches(local,m.span))
  if(labels.some(m=>m.id!==target)||target&&active.length>1||other.some(span=>touches(local,span)))
    return keep('competing local subjects')
  if(target&&!active.length){
    const prior=unique(scope.references.map(r=>r.id))
    if(prior.length!==1||prior[0]!==target)return keep('unbound subject')
    log.selectedLookup=target
  }
  log.segments=unique(local.map(p=>p.segment))
  log.anchors=active.map(({id,span,via})=>({id,via,...describe(span)}))
  log.skipped=local.filter(p=>!group.includes(p)&&!active.some(m=>m.span.includes(p))).map(p=>p.value)
  if(local.some(p=>!p.literal&&(p.roles.includes('negation')||book.negative.includes(p.key))))
    return keep('negated context')
  // Retain the editor's own complete-name decision if an independently
  // offered single nominal with this exact source confirms that boundary.
  const label=completeLabel(c,scene,a,{...scope,parts:local})
  const confirms=label?.decision==='rule'&&label.resolved.name===name&&
    same(label.consumed,indices(group))
  if(confirms&&group.every(p=>p.value[0]!==p.value[0].toLowerCase()||p.literal==='compound'))
    return accept({...a,[key]:name},group,'editor and offered nominal agree on title')
  // A noun group alone cannot establish that an article, shape or instruction
  // belongs in a title. Never append a separate clause, time or relation.
  if(group.some(p=>book.nameBoundary.includes(p.key)||book.nameOpen.includes(p.key)||
      book.nameLead.includes(p.key)||book.negative.includes(p.key)))return keep('possible instruction inside name')
  const before=local[local.indexOf(first)-1]
  const explicit=before&&!before.literal&&book.nameOpen.includes(before.key)&&
    before.links.some(l=>first.wires.includes(l.to))
  const typed=group.some(p=>[c.ink,c.book.shape,c.book.scale,book.steps].some(t=>Object.hasOwn(t,p.key)))
  if(typed&&!explicit)return keep('possible drawing property')
  const nominal=first.wires[0]
  const linked=local.some(p=>p.links.some(l=>l.to===nominal)&&
    active.some(m=>m.span.some(q=>p.links.some(l=>q.wires.includes(l.to)))))
  const standalone=scope.parts.filter(p=>p.segment===first.segment).every(p=>group.includes(p))&&
    first.value[0]!==first.value[0].toLowerCase()
  if(!explicit&&!linked&&!(standalone&&!target))return keep('no independent name boundary')
  if(seed.some(p=>p.literal==='compound')&&group.some(p=>!seed.includes(p)&&p.value[0]===p.value[0].toLowerCase()))
    return keep('possible modifier of a compound')
  return accept({...a,[key]:name},group,'complete typed nominal containing the selected name')
}

export function links99(c,scene,a,scope,call){
  if(!c.links99)return {resolved:a}
  if(c.links99!=='local-v1')throw Error('Unknown links99 arm')
  const {type,args}=call
  if(c.links99Operations&&!c.links99Operations.includes(type))return {resolved:a}
  const arrow=type==='tool.draw-arrow'
  if(!arrow&&type!=='tool.draw-node'&&type!=='tool.draw-rename'&&
      !(type==='tool.draw-set'&&a.property==='label'))return {resolved:a}
  const record={rule:arrow?'arrow':'name',arm:c.links99,type,args:{...args},hint:{...a},
    segment:null,guessed:false,consumed:[],used:[],skipped:[],confidence:'none',overrode:false}
  const keep=reason=>({resolved:a,resolution:{...record,decision:'hint',reason,resolved:{...a}}})
  const ask=error=>{
    const resolution={...record,...error.resolution,decision:'ask',overrode:false}
    throw Object.assign(Error(error.message),{resolution})
  }
  const accept=(resolved,span,reason)=>{
    const overrode=Object.entries(a).some(([k,v])=>resolved[k]!==v)
    const resolution={...record,reason,consumed:indices(span),used:span.map(p=>p.value),
      decision:overrode?'rule':'both',overrode,confidence:'strong',resolved:{...resolved}}
    return {resolved,resolution}
  }
  if(!scope?.parts?.length)return keep('missing SOP context')
  const log={record,keep,accept,ask}
  return arrow?orient(scene,a,scope,call,log):complete(c,scene,a,scope,call,log)
}
