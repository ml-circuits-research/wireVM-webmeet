// Offline coverage only. Compare archived typed arguments with coordinates
// already supplied by soplang-nlu. The visitor text is never an input.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {pathToFileURL} from 'node:url'
import {sentences} from '../../../models/common/training/translate.mjs'
import {get,handle} from '../../../wireVMTools/common/wires.mjs'
import {seed} from '../../../models/common/encoder.mjs'

const independent=new Set(['imperative','declarative','interrogative'])
export const compare=(left,right)=>!left.length||!right.length?'unknown':
  Math.max(...left)<Math.min(...right)?'object':
  Math.max(...right)<Math.min(...left)?'value':'overlap'

// The same handle may occur more than once. Never pick its first occurrence
// to resolve an ambiguous order. Retain all exact matches and their owners.
function spans(source,pointer,ids){
  const hits=[]
  for(const [i,part] of source.entries()){
    let value=''
    const owners=new Set()
    for(let j=i;j<source.length;j++){
      const current=source[j]
      if(j>i&&(current.boundary||part.symbol||current.symbol))break
      value+=(j>i?' ':'')+current.value
      const key='literal.'+handle(value)
      if(!pointer.id.startsWith(key))break
      for(const id of current.wires)owners.add(ids.get(id))
      if(key!==pointer.id)continue
      assert.equal(seed('v'+value),pointer.atom)
      hits.push([i,j,[...owners].sort((a,b)=>a-b)])
    }
  }
  const verified=hits.filter(([, ,owners])=>owners.every(i=>pointer.owners.includes(i)))
  return {hits,verified}
}

function graphFor(rows,source){
  const ids=new Map(rows.map((w,i)=>[w.id,i]))
  const group=rows.map((_,i)=>i)
  function root(i){
    while(group[i]!==i)i=group[i]
    return i
  }
  const component=id=>{
    assert(ids.has(id))
    return root(ids.get(id))
  }
  for(const row of rows)for(const [,kind,value] of row.slots){
    if(kind==='ref')group[component(value)]=component(row.id)
  }
  const finite=rows.map(w=>w.type==='syntax.clause'&&independent.has(get(w,'form')))
  let next=0
  const components=source.map(p=>{
    assert(p.wires.length&&p.first===next&&p.last>=p.first)
    next=p.last+1
    return p.wires.map(component)
  })
  return {ids,finite,components}
}

// A marked boundary is a source boundary, not necessarily a full stop.
// A separate finite component is evidence for an unused preceding clause.
// Structural evidence alone cannot certify semantic unrelatedness.
function prefix(source,graph,first){
  const {ids,finite,components}=graph
  let detached,linked,unmarked,fragment,shared
  const before=new Set(),seen=new Set()
  for(let split=1;split<=first;split++){
    for(const id of source[split-1].wires)before.add(ids.get(id))
    for(const k of components[split-1])seen.add(k)
    const finiteHere=[...before].filter(i=>finite[i])
    const marked=!!source[split].boundary&&!source[split].symbol&&!source[split-1].symbol
    const right=source.slice(split)
    const sharedOwner=right.some(p=>p.wires.some(k=>before.has(ids.get(k))))
    const connected=components.slice(split).some(list=>list.some(c=>seen.has(c)))
    if(!finiteHere.length){
      if(marked&&!connected)fragment=split
      continue
    }
    if(!marked){
      if(!connected)unmarked=split
      continue
    }
    if(sharedOwner)shared=split
    else if(connected)linked=split
    else detached=split
  }
  if(detached)return ['detached',detached]
  if(unmarked)return ['unmarked',unmarked]
  if(linked)return ['linked',linked]
  if(shared)return ['shared',shared]
  if(fragment)return ['fragment',fragment]
  return ['none',0]
}

export function project({syntax,sourceOrder,pointers,liveTypes}){
  assert(sourceOrder.length)
  const [rows]=sentences(syntax,sourceOrder)
  assert.deepEqual(rows.map(w=>seed('v'+w.type)),liveTypes)
  const graph=graphFor(rows,sourceOrder)
  const matches=pointers.map(group=>group.map(p=>spans(sourceOrder,p,graph.ids)))
  const problems=new Set()
  for(const group of matches){
    if(!group.length)problems.add('missingPointer')
    for(const {hits,verified} of group){
      if(!hits.length)problems.add('noExactSpan')
      else if(hits.length!==verified.length)problems.add('partialOwnership')
      else if(hits.length>1)problems.add('repeatedSpan')
    }
  }
  const ranges=matches.map(group=>group.flatMap(x=>x.verified.map(([i,j])=>[i,j])))
  const all=ranges.flat(2)
  const common=all.length?prefix(sourceOrder,graph,Math.min(...all)):['unknown',null]
  const order=compare(...ranges.map(group=>group.flat()))
  if(order==='overlap')problems.add('overlap')
  const sources=matches.map(group=>group.map(x=>x.hits.map(([i,j])=>[i,j])))
  const shared=matches.some(group=>group.some(m=>m.hits.some(([i,j])=>
    sourceOrder.slice(i,j+1).some(p=>p.wires.length>1))))
  return {order,prior:common[0],cut:common[1],matches:sources,problems:[...problems],shared}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const lines=createInterface({input:process.stdin,crlfDelay:Infinity})
  for await(const line of lines){
    const work=JSON.parse(line)
    const result=work.map(project)
    process.stdout.write(JSON.stringify(result)+'\n')
  }
}
