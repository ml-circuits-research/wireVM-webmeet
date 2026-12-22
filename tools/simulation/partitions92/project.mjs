// Optional development projection. Input is the existing syntax v3 circuit.
// The only permitted shared material is the complete, explicit governor of
// coordinated branches. All earlier 3a boundaries stay in source order.
import {syntaxCircuits} from '../../../models/common/circuits.mjs'

const refs=w=>w.slots.filter(([,kind])=>kind==='ref')
const role=(w,k)=>refs(w).find(([key])=>key===k)?.[2]
const clause=w=>w.type==='syntax.clause'
const relation=w=>w.type==='syntax.relation'
const nominal=w=>w.type==='syntax.nominal'
const form=w=>w.slots.find(([k])=>k==='form')?.[2]
const same=(xs,ys)=>xs.length===ys.length&&xs.every((x,i)=>x===ys[i])

function positions(origin,unit){
  // An inherited ellipsis can insert a coordinate from a different circuit.
  // Leave that projection intact instead of estimating its offset.
  const ids=new Set(unit.map(w=>w.id))
  const original=origin.sourceOrder.filter(t=>ids.has(t.wires[0]))
  if(unit.sourceOrder.length!==original.length)return
  for(const [i,t] of unit.sourceOrder.entries()){
    const u=original[i]
    if(!same(t.wires,u.wires)||u.last-u.first!==t.last-t.first)return
  }
  return original
}

function branches(unit,source,join){
  const children=refs(join).filter(([key])=>key==='conjunct').map(t=>t[2])
  if(children.length<2||new Set(children).size!==children.length)return
  const graph=new Map(unit.map(w=>[w.id,w]))
  const heads=children.map(id=>graph.get(id))
  const owners=unit.flatMap(w=>refs(w).filter(t=>t[2]===join.id).map(([key])=>({w,key})))
  // Remove the coordination and only those edges that lead from a branch
  // to the common governor. No other crossed attachment may be dropped.
  let governor,family
  if(!owners.length&&heads.every(relation)){
    const parents=new Set(heads.map(w=>role(w,'from')))
    if(parents.size!==1)return
    governor=role(heads[0],'from')
    family='sharedRelation'
  }else if(owners.length===1){
    const [{w,key}]=owners
    governor=w.id
    if(clause(w)&&key==='complement'&&heads.every(nominal))family='nominalComplement'
    else if(relation(w)&&key==='to'&&heads.every(nominal))family='nominalRelation'
    else if(relation(w)&&key==='to'&&heads.every(clause))family='clauseRelation'
    else return
  }else return
  const edges=new Map(unit.map(w=>[w.id,[]]))
  for(const w of unit){
    if(w===join)continue
    for(const [key,,to] of refs(w)){
      if(to===join.id||family==='sharedRelation'&&children.includes(w.id)&&key==='from')continue
      edges.get(w.id).push(to)
      edges.get(to).push(w.id)
    }
  }
  function component(id){
    const ids=new Set([id])
    for(const k of ids)for(const other of edges.get(k))ids.add(other)
    return ids
  }
  const prefix=component(governor)
  const groups=children.map(component)
  const bucket=new Map([[join.id,'join']])
  for(const [i,ids] of [prefix,...groups].entries()){
    for(const id of ids){
      if(bucket.has(id))return
      bucket.set(id,i)
    }
  }
  if(bucket.size!==unit.length)return
  if(!unit.some(w=>prefix.has(w.id)&&clause(w)&&form(w)!=='nonfinite'))return
  // Source coordinates must consist of a shared prefix, then ordered branches.
  // A literal spanning different branches or a trailing modifier of the
  // governor makes the projection unsafe, even on a well-connected graph.
  const starts=[],ends=[],conjunctions=[]
  let previous=0
  for(const [i,t] of source.entries()){
    const group=bucket.get(t.wires[0])
    if(t.wires.some(id=>bucket.get(id)!==group))return
    if(group==='join'){
      if(previous===0||previous===groups.length)return
      conjunctions.push(t)
      continue
    }
    if(group<previous||group>previous+1)return
    if(group){
      starts[group-1]??=i
      ends[group-1]=i
    }
    previous=group
  }
  if(previous!==groups.length)return
  const attached=groups.map(ids=>[...ids].some(k=>relation(graph.get(k))||clause(graph.get(k))))
  const gaps=starts.slice(1).map((start,j)=>({
    lo:source[ends[j]].last+1,hi:source[start].first
  }))
  const detail={family,wire:join.id,governor,children,shared:[...prefix],attached,gaps,
    commonForms:unit.filter(w=>prefix.has(w.id)&&clause(w)).map(form),
    memberForms:heads.map(w=>form(w)??w.type)}
  const build=()=>groups.map((ids,j)=>{
    const include=id=>prefix.has(id)||ids.has(id)
    const rows=unit.filter(w=>include(w.id)).map(w=>{
      if(w.id!==governor||family==='sharedRelation')return w
      return {...w,slots:w.slots.map(([key,kind,v])=>
        [key,kind,kind==='ref'&&v===join.id?children[j]:v])}
    })
    let offset=0
    rows.sourceOrder=source.filter(t=>include(t.wires[0])).map(t=>{
      const first=offset
      offset+=t.last-t.first+1
      return {...t,first,last:offset-1}
    })
    if(!rows.sourceOrder.length||rows.some(w=>refs(w).some(t=>!include(t[2]))))throw Error('Open branch')
    return rows
  })
  return {detail,join,conjunctions,build}
}

function refine(base,variant){
  const {origin}=base
  const units=[],joins=[],choices=[],applied=[],indices=[]
  for(const [index,unit] of base.units.entries()){
    const start=units.length
    const source=origin.sourceOrder?.length&&unit.sourceOrder?.length&&positions(origin,unit)
    const eligible=[]
    if(source)for(const w of unit){
      if(w.type!=='syntax.coordination')continue
      const division=branches(unit,source,w)
      if(!division)continue
      const {family,attached}=division.detail
      choices.push({base:index,...division.detail})
      // A bare list has no structural evidence that each item carries an
      // instruction. The list-inclusive option is for diagnostics only.
      if(variant!=='lists'&&!attached.some(Boolean))continue
      if(variant==='nominal92'&&family!=='nominalComplement')continue
      eligible.push(division)
    }
    // Nested alternatives do not justify multiplying every combination.
    if(eligible.length!==1)units.push(unit)
    else{
      const [division]=eligible,expanded=division.build()
      units.push(...expanded)
      joins.push({wire:division.join,parts:division.conjunctions,
        units:expanded.map((_,j)=>start+j),governor:division.detail.governor})
      applied.push({base:index,...division.detail})
    }
    indices.push(Array.from({length:units.length-start},(_,j)=>start+j))
  }
  for(const link of base.joins)joins.push({...link,units:link.units.flatMap(index=>indices[index])})
  return {origin,units,joins,choices,applied}
}

export function partition(readings,variant){
  if(!['nominal92','parallel92','lists'].includes(variant))throw Error('Unknown partition study')
  const {original}=syntaxCircuits(readings)
  const refined=original.map(base=>refine(base,variant))
  return {original:refined,parts:refined.flatMap(item=>item.units.map(rows=>[rows]))}
}
export const nominal92=readings=>partition(readings,'nominal92')
export const parallel92=readings=>partition(readings,'parallel92')
