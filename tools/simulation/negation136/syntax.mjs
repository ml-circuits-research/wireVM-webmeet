// Structural observations only. Values of verbs, negators and other words
// never enter the ownership graph or the scope decision.
import assert from 'node:assert/strict'
import {get,all,perception} from '../../../wireVMTools/common/wires.mjs'

const clause='syntax.clause', relation='syntax.relation'
const refs=w=>w.slots.filter(([,kind])=>kind==='ref')
const unique=xs=>[...new Set(xs)]
const has=(w,k)=>w.slots.some(([key])=>key===k)

export function marks(rows,source){
  const marked=rows.filter(w=>has(w,'negation')).map(w=>{
    assert([clause,relation].includes(w.type))
    const slots=all(w,'negation')
    // Exact coordinate identity only. No surface cue can create a mark.
    const slotsAt=slots.map(value=>source.flatMap((p,i)=>p.wires.includes(w.id)&&p.value===value?[i]:[]))
    return {id:w.id,type:w.type,form:get(w,'form')||null,slots:slots.length,slotsAt,
      predicate:has(w,'verb'),ellipsis:has(w,'ellipsis')}
  })
  return {clauses:marked.filter(w=>w.type===clause),relations:marked.filter(w=>w.type===relation)}
}

export function ownership(rows){
  const index=new Map(rows.map(w=>[w.id,w]))
  assert.equal(index.size,rows.length)
  const parents=new Map(),links=new Map()
  for(const w of rows){
    parents.set(w.id,new Set())
    links.set(w.id,new Set())
  }
  const attach=(child,parent)=>{
    if(index.get(child).type!==clause)parents.get(child).add(parent)
  }
  for(const w of rows){
    for(const [role,,to] of refs(w)){
      assert(index.has(to),'Unbound syntax wire')
      links.get(w.id).add(to)
      links.get(to).add(w.id)
      if(w.type===clause&&(role==='subject'||role==='complement'))attach(to,w.id)
      if(w.type==='syntax.coordination'&&role==='conjunct')attach(to,w.id)
      if(w.type===relation&&role==='from')attach(w.id,to)
      if(w.type===relation&&role==='to')attach(to,w.id)
    }
  }
  function walk(edges,seeds){
    const found=new Set(seeds)
    for(const item of found)for(const id of edges.get(item))found.add(id)
    return [...found]
  }
  const owners=ids=>{
    if(!ids?.length||ids.some(id=>!index.has(id)))return {uncertain:true,owners:[]}
    const paths=ids.map(id=>walk(parents,[id]))
    const clauses=path=>path.filter(id=>index.get(id).type===clause)
    const uncertain=paths.some(p=>clauses(p).length!==1||
      p.some(id=>get(index.get(id),'attachment')==='ambiguous'))
    return {uncertain,owners:unique(paths.flatMap(clauses))}
  }
  return {index,owners,connected:id=>walk(links,[id])}
}

export function scope(graph,marked,roles){
  const {clauses,relations}=marked
  const markedIds=clauses.map(w=>w.id)
  const bindings=roles.map(role=>({...role,...graph.owners(role.ids)}))
  const found=unique(bindings.flatMap(b=>b.owners))
  const observed=found.filter(id=>markedIds.includes(id))
  const evidence={bindings,owners:found,markedOwners:observed}
  const result=(kind,details={})=>({...evidence,kind,...details})
  if(!clauses.length)return result(relations.length?'relationOnly':'noLocalMark')
  if(!bindings.length||bindings.some(b=>b.uncertain||b.weak||b.owners.length!==1))return result('unclear')
  if(!observed.length){
    const linked=found.some(owner=>graph.connected(owner).some(id=>markedIds.includes(id)))
    return result(linked?'otherLinkedClause':'otherDisconnectedClause')
  }
  if(found.length!==1)return result('mixedOwners')
  const owner=found[0],mark=clauses.find(w=>w.id===owner)
  const component=graph.connected(owner)
  const related=component.filter(id=>graph.index.get(id).type===clause)
  if(mark.slots!==1||mark.slotsAt[0].length!==1||!mark.predicate||mark.ellipsis||
     relations.some(w=>component.includes(w.id)))return result('ambiguousMark')
  if(!['imperative','declarative','interrogative'].includes(mark.form))return result('fragmentOrNonfinite')
  // An imperative form alone is insufficient if attached to another clause.
  return result('sameFiniteClause',{form:mark.form,related,
    isolatedImperative:mark.form==='imperative'&&related.length===1})
}

// Recreate the recorded current value references from typed SOP. No host
// aliases, board labels, accepted surface paraphrases or value guessing.
export function circuit(host,units){
  const fields=perception(host,units,0)
  const source=units.flatMap((unit,i)=>unit.sourceOrder.map(p=>({value:p.value,
    wires:p.wires.map(id=>'u'+i+'.'+id)})))
  const syntax=fields.filter(w=>w.type.startsWith('syntax.'))
  const graph=ownership(syntax),marked=marks(syntax,source)
  const index=new Map(fields.map(w=>[w.id,w]))
  const fromPointer=key=>{
    const w=index.get(key)
    if(w?.type!=='vm.value')return []
    const origin=index.get(get(w,'source'))
    if(!origin)return []
    return origin.type==='vm.evidence'?all(origin,'source'):[origin.id]
  }
  const fromPositions=positions=>unique(positions.flatMap(i=>source[i]?.wires??[]))
  return {graph,marked,fromPointer,fromPositions,size:source.length}
}

export function planned(graph,marked,source,items){
  if(items?.length!==2)return {kind:'missingAnchors'}
  const roles=items.map(({role,matches})=>{
    if(matches.length!==1)return {role,ids:[]}
    const {start,end}=matches[0]
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<start||end>=source.length)
      return {role,ids:[]}
    return {role,start,end,ids:unique(source.slice(start,end+1).flatMap(p=>p.wires))}
  })
  return scope(graph,marked,roles)
}
