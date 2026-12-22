// Experimental syntax-only projection. Retain all real 3a ellipsis links.
// Ownership is directed. Two roots may use the same dependent, and tokens of
// the common governor may occur before, inside or after the branches.
import {syntaxCircuits} from '../../../models/common/circuits.mjs'

const refs=w=>w.slots.filter(([,kind])=>kind==='ref')
const field=(w,key)=>w.slots.find(([k])=>k===key)?.[2]
const clause=w=>w.type==='syntax.clause'
const relation=w=>w.type==='syntax.relation'
const join=w=>w.type==='syntax.coordination'
const nominal=w=>w.type==='syntax.nominal'
const freeModifier=w=>clause(w)&&field(w,'form')==='fragment'&&!refs(w).length
const predicate=w=>clause(w)&&field(w,'form')!=='nonfinite'&&!freeModifier(w)
const ids=rows=>new Set(rows.map(w=>w.id))
const members=(w,role)=>refs(w).filter(([key])=>key===role).map(t=>t[2])
const marked=t=>t?.boundary&&!t.literal&&!t.symbol

function coordinates(rows,source){
  let cursor=0
  const all=ids(rows)
  rows.sourceOrder=[]
  for(const t of source){
    if(!t.wires.some(id=>all.has(id)))continue
    if(t.wires.some(id=>!all.has(id)))throw Error('A single source coordinate cannot be divided')
    const first=cursor
    cursor+=t.last-t.first+1
    rows.sourceOrder.push({...t,first,last:cursor-1})
  }
  return rows
}

// A disconnected modifier is evidence for every possible owner. Disconnected
// finite roots remain separate. A nonfinite branch alone has no independent
// predicate unless it participates in an explicit clause coordination.
function detached(rows){
  const links=new Map(rows.map(w=>[w.id,new Set()]))
  function connect(a,b){
    links.get(a).add(b)
    links.get(b).add(a)
  }
  for(const w of rows)for(const [,,id] of refs(w))connect(w.id,id)
  for(const t of rows.sourceOrder)for(const id of t.wires.slice(1))connect(t.wires[0],id)
  const reached=ids(rows.filter(predicate))
  for(const k of reached)for(const to of links.get(k))reached.add(to)
  return reached.size?ids(rows.filter(w=>!reached.has(w.id))):new Set()
}

function structure(unit,source,active){
  const byId=new Map(unit.map(w=>[w.id,w]))
  const children=new Map(unit.map(w=>[w.id,new Set()]))
  const incoming=new Map(unit.map(w=>[w.id,[]]))
  const outward=new Map()
  for(const w of unit)for(const [role,,to] of refs(w)){
    if(role==='from'&&relation(w)){
      children.get(to).add(w.id)
      if(!outward.has(to))outward.set(to,[])
      outward.get(to).push(w.id)
    }else if(role!=='ellipsis'){
      children.get(w.id).add(to)
      incoming.get(to).push({w,role})
    }
  }
  const descend=head=>{
    const found=new Set([head])
    for(const id of found)for(const child of children.get(id))found.add(child)
    return found
  }
  const locations=set=>source.filter(t=>t.wires.some(k=>set.has(k)))
  const options=[]
  function offer(family,heads,owner,connector){
    if(heads.length<2||heads.some(id=>!active.has(id))||new Set(heads).size!==heads.length)return
    const branches=heads.map(head=>{
      const scope=descend(head)
      const anchors=locations(scope)
      return {head,scope,start:anchors[0],end:anchors.at(-1),
        direct:locations(new Set([head]))[0]??anchors[0]}
    })
    if(branches.some(b=>!b.direct||b.scope.has(connector)||b.scope.has(owner)||
      heads.some(k=>b.head!==k&&b.scope.has(k))))return
    branches.sort((a,b)=>a.direct.first-b.direct.first)
    if(branches.some((b,i)=>i&&branches[i-1].direct.first===b.direct.first))return
    // A list of bare names supplies no separate predicate. For repeated roles
    // without a coordination wire, require a reader-supplied boundary too.
    if(!branches.some(b=>[...b.scope].some(k=>clause(byId.get(k))||
      relation(byId.get(k))&&(family!=='relationSiblings'||k!==b.head))))return
    if((family==='relationSiblings'||family==='complements')&&
      !branches.slice(1).every(b=>marked(b.start)))return
    const scope=new Set(branches.flatMap(b=>[...b.scope]))
    options.push({family,branches,owner,connector,scope})
  }
  const finite=unit.filter(w=>active.has(w.id)&&predicate(w)&&!incoming.get(w.id).length)
  offer('roots',finite.map(w=>w.id))
  for(const w of unit){
    if(!active.has(w.id))continue
    if(join(w)){
      const keys=members(w,'conjunct'),heads=keys.map(k=>byId.get(k))
      const parents=incoming.get(w.id)
      if(heads.every(clause)){
        if(!parents.length)offer('clauseRoots',keys,null,w.id)
        else if(parents.every(p=>relation(p.w)&&p.role==='to'))offer('clauseChildren',keys,null,w.id)
      }else if(heads.every(nominal)&&parents.length&&parents.every(p=>
        clause(p.w)&&p.role==='complement'||relation(p.w)&&p.role==='to')){
        offer('nominalChildren',keys,null,w.id)
      }else if(heads.every(relation)&&!parents.length&&new Set(heads.map(t=>field(t,'from'))).size===1){
        offer('relationChildren',keys,null,w.id)
      }
    }
    if(clause(w))offer('complements',members(w,'complement'),w.id)
    if(outward.has(w.id)){
      const peers=outward.get(w.id).filter(k=>!incoming.get(k).length)
      offer('relationSiblings',peers,w.id)
    }
  }
  // An outer division may itself contain a coordination. Refine only the
  // unique inner branch, never all combinations of the common prefix.
  options.sort((a,b)=>b.scope.size-a.scope.size)
  return {byId,descend,options}
}

function divide(unit,source,graph,proposal){
  const {family,branches,owner,connector}=proposal
  if(connector&&source.some(t=>t.wires.includes(connector)&&t.wires.length>1))return
  const roles=new Map(unit.map(w=>[w.id,[]]))
  for(const [i,b] of branches.entries())for(const id of b.scope)roles.get(id).push(i)
  const shared=new Set(),joint=[],ambiguous=[],crossed=[],unbound=[]
  for(const w of unit){
    if(w.id===connector)continue
    const uses=roles.get(w.id)
    if(uses.length!==1)shared.add(w.id)
    if(uses.length>1)joint.push(w.id)
    if(relation(w)&&field(w,'attachment')==='ambiguous'){
      ambiguous.push(w.id)
      for(const k of graph.descend(w.id))shared.add(k)
    }
    if(freeModifier(w))unbound.push(w.id)
  }
  // A dependent whose coordinates extend through a second root cannot be
  // assigned by proximity. Keep all of it and its descendants as evidence.
  for(const [id,uses] of roles){
    if(uses.length!==1||branches.some(b=>b.head===id))continue
    const places=source.filter(t=>t.wires.includes(id))
    if(!places.length)continue
    const [i]=uses
    if(places[0].first<branches[i-1]?.direct.first||places.at(-1).last>=branches[i+1]?.direct.first){
      crossed.push(id)
      for(const k of graph.descend(id))shared.add(k)
    }
  }
  const rewrites=branches.map(branch=>{
    const result=new Map()
    for(const w of unit){
      if(w.id===connector)continue
      const slots=w.slots.filter(([key,kind,id])=>!(family==='complements'&&w.id===owner&&
        key==='complement'&&kind==='ref'&&id!==branch.head))
        .map(([key,kind,id])=>[key,kind,kind==='ref'&&id===connector?branch.head:id])
      result.set(w.id,{...w,slots})
    }
    return result
  })
  // Sharing one uncertain reference may imply another. Compute the least
  // closed set, including every wire occupying a retained source coordinate.
  const coowners=new Map(unit.map(w=>[w.id,new Set()]))
  for(const t of source)for(const id of t.wires)for(const k of t.wires)coowners.get(id)?.add(k)
  const included=branches.map(({scope},i)=>{
    const use=new Set([...shared,...scope])
    for(const id of use){
      for(const [,,k] of refs(rewrites[i].get(id)))use.add(k)
      for(const k of coowners.get(id))use.add(k)
    }
    return use
  })
  const owners=id=>included.filter(set=>set.has(id)).length
  const parts=[]
  for(const [i,use] of included.entries()){
    const own=new Set([...use].filter(id=>owners(id)===1))
    const anchors=source.filter(t=>t.wires.some(id=>own.has(id)))
    if(!anchors.length||!own.has(branches[i].head))return
    const rows=coordinates([...rewrites[i].values()].filter(w=>use.has(w.id)),source)
    if(!rows.some(clause))return
    parts.push({rows,own,first:anchors[0].first,last:anchors.at(-1).last})
  }
  const gaps=parts.slice(1).map((p,i)=>{
    const lo=parts[i].last+1,hi=p.first
    // Overlap is not a free interval in the boundary audit. If a gap has
    // intervening shared context only the right branch start can match.
    const crossing=hi<lo
    const context=source.some(t=>t.first>=lo&&t.last<hi&&t.wires.some(id=>id!==connector))
    return {lo:crossing||context?hi:lo,hi,crossing,context}
  })
  const copied=unit.filter(w=>owners(w.id)>1).map(w=>w.id)
  return {parts,detail:{family,heads:branches.map(b=>b.head),owner,connector,gaps,
    copied,joint,ambiguous,unbound,crossed}}
}

function expand(unit,source,active){
  const graph=structure(unit,source,active)
  for(const option of graph.options){
    const split=divide(unit,source,graph,option)
    if(!split)continue
    const units=[],joins=[],details=[split.detail]
    for(const child of split.parts){
      const subset=ids(child.rows)
      const next=source.filter(t=>subset.has(t.wires[0]))
      const smaller=new Set([...child.own].filter(id=>active.has(id)))
      const branch=expand(child.rows,next,smaller)
      for(const link of branch.joins)joins.push({...link,units:link.units.map(i=>i+units.length)})
      units.push(...branch.units)
      details.push(...branch.details)
    }
    if(option.connector)joins.push({wire:graph.byId.get(option.connector),
      parts:source.filter(t=>t.wires.includes(option.connector)),units:units.map((_,i)=>i)})
    return {units,joins,details}
  }
  return {units:[unit],joins:[],details:[]}
}

// Scope uncertainty can also cross a boundary found by 3a itself. Complete
// references using the selected local projection, then the original graph.
// A verb inherited by ellipsis keeps its existing prepended coordinates.
function broadcast(origin,unit,uncertain){
  const present=new Map(unit.map(w=>[w.id,w]))
  if(uncertain.every(id=>present.has(id)))return unit
  const all=new Map(origin.map(w=>[w.id,present.get(w.id)??w]))
  const keep=new Set([...present.keys(),...uncertain])
  for(const id of keep){
    for(const [,,target] of refs(all.get(id)))keep.add(target)
    for(const t of origin.sourceOrder)if(t.wires.includes(id))for(const k of t.wires)keep.add(k)
  }
  const original=origin.sourceOrder.filter(t=>present.has(t.wires[0]))
  const inherited=unit.sourceOrder.slice(0,Math.max(0,unit.sourceOrder.length-original.length))
  return coordinates([...all.values()].filter(w=>keep.has(w.id)),[...inherited,...origin.sourceOrder])
}

function overlap(base){
  const {origin}=base
  const units=[],joins=[],details=[],mapping=[],retired=[]
  if(!origin.sourceOrder?.length)return {...base,overlap:{details,retired,unbound:[],ambiguous:[]}}
  const ambiguous=origin.filter(w=>relation(w)&&field(w,'attachment')==='ambiguous').map(w=>w.id)
  const loose=detached(origin)
  for(const [i,unit] of base.units.entries()){
    const start=units.length
    const initial=ids(unit)
    const active=new Set([...initial].filter(id=>!loose.has(id)))
    const source=origin.sourceOrder.filter(t=>initial.has(t.wires[0]))
    if(!active.size&&loose.size)retired.push(i)
    else if(base.joins.some(j=>j.ellipsis&&j.units.includes(i))||source.length!==unit.sourceOrder.length){
      units.push(unit)
    }else{
      const scope=origin.filter(w=>initial.has(w.id)||loose.has(w.id))
      const cols=origin.sourceOrder.filter(t=>initial.has(t.wires[0])||loose.has(t.wires[0]))
      const item=expand(coordinates(scope,cols),cols,active)
      for(const join of item.joins)joins.push({...join,units:join.units.map(j=>start+j)})
      units.push(...item.units)
      details.push(...item.details.map(detail=>({base:i,...detail})))
    }
    mapping.push(Array.from({length:units.length-start},(_,k)=>start+k))
  }
  if(!units.length)return {...base,overlap:{details:[],retired:[],unbound:[],ambiguous}}
  for(const link of base.joins)joins.push({...link,units:link.units.flatMap(i=>mapping[i])})
  const uncertain=[...loose,...ambiguous]
  return {origin,units:units.map(u=>broadcast(origin,u,uncertain)),joins,
    overlap:{details,retired,unbound:[...loose],ambiguous}}
}

export function shared93(readings){
  const original=syntaxCircuits(readings).original.map(overlap)
  return {original,parts:original.flatMap(p=>p.units.map(unit=>[unit]))}
}
