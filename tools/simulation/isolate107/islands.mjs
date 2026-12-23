// Experimental SOP ownership. Connectivity, slot names and morphology types
// are public syntax. String contents, raw offsets, board and intent are absent.
import {get,all} from '../../../wireVMTools/common/wires.mjs'

const finite=new Set(['declarative','imperative','interrogative'])
const refs=w=>w.slots.filter(([,kind])=>kind==='ref')
const type=w=>w.type==='syntax.clause'?w.type+'.'+get(w,'form'):w.type
const bump=(map,key,n=1)=>{map[key]=(map[key]??0)+n}
const unchanged=reason=>({reason,groups:[]})

function describe(group,table){
  const counts=Object.create(null)
  for(const w of group.members){
    const self=type(w)
    bump(counts,self)
    for(const [role,kind,v] of w.slots){
      bump(counts,self+'.'+role)
      if(kind==='ref')bump(counts,self+'.'+role+'>'+type(table.get(v)))
    }
  }
  for(const part of group.parts){
    bump(counts,'pieces')
    if(part.literal)bump(counts,'literal')
    if(part.symbol)bump(counts,'symbol')
    if(part.wires.length>1)bump(counts,'shared')
  }
  return counts
}

// A boundary92 part made up of several previously separated readings may
// contain a contracted link. Only the intact closed graph is eligible.
export function islands(readings){
  if(readings.length!==1)return unchanged('multipleReadings')
  const [rows]=readings
  const tokens=rows.sourceOrder
  if(!tokens?.length)return unchanged('missingOrder')
  const table=new Map(rows.map(w=>[w.id,w]))
  if(table.size!==rows.length)return unchanged('duplicateWire')
  const edges=new Map(rows.map(w=>[w.id,new Set()]))
  for(const w of rows){
    if(!w.type.startsWith('syntax.'))return unchanged('notSyntax')
    for(const [, ,id] of refs(w)){
      if(!edges.has(id))return unchanged('openWire')
      edges.get(id).add(w.id)
      edges.get(w.id).add(id)
    }
  }
  const owner=new Map(),components=[]
  for(const w of rows){
    if(owner.has(w.id))continue
    const group={members:[],parts:[],lo:Infinity,hi:-1}
    const stack=new Set([w.id])
    for(const id of stack){
      const current=table.get(id)
      group.members.push(current)
      owner.set(id,group)
      for(const other of edges.get(id))stack.add(other)
    }
    const heads=group.members.filter(x=>x.type==='syntax.clause'&&finite.has(get(x,'form')))
    group.eligible=heads.length===1&&!group.members.some(x=>all(x,'ellipsis').length)
    components.push(group)
  }
  let cursor=0
  for(const [i,part] of tokens.entries()){
    if(part.first!==cursor||!Number.isInteger(part.last)||part.last<cursor||
       !part.wires?.length||part.wires.some(id=>!owner.has(id)))return unchanged('badCoordinates')
    cursor=part.last+1
    const group=owner.get(part.wires[0])
    if(part.wires.some(id=>owner.get(id)!==group))return unchanged('sharedCoordinate')
    group.parts.push(part)
    group.lo=Math.min(i,group.lo)
    group.hi=i
  }
  const spans=components.filter(g=>g.parts.length).sort((a,b)=>a.lo-b.lo)
  if(spans.some((g,i)=>i&&spans[i-1].hi>=g.lo))return unchanged('crossing')
  const selected=spans.filter(g=>g.eligible)
  if(selected.length<2)return unchanged('fewDetached')
  const byId=new Map(),features=selected.map(g=>describe(g,table))
  const groups=selected.map((group,i)=>{
    const x=Object.create(null)
    // Pool peers symmetrically. No position, orientation or order feature.
    for(const [j,values] of features.entries())for(const [key,n] of Object.entries(values))
      bump(x,(i===j?'own.':'peers.')+key,n)
    for(const w of group.members)byId.set('u0.'+w.id,i)
    return {lo:group.lo,hi:group.hi,features:x}
  })
  const separated=groups.map((g,i)=>groups.map((other,j)=>{
    if(i===j)return false
    const a=i<j?g:other,b=i<j?other:g
    for(let k=a.hi+1;k<=b.lo;k++)if(tokens[k].boundary&&!tokens[k].symbol&&!tokens[k-1].symbol)
      return true
    return false
  }))
  return {reason:'candidate',groups,byId,separated,other:components.length-selected.length}
}

// Use every incoming source. Referring to a shared surface through one
// vm.evidence node is an alternative reading and stays available to both.
export function provenance(graph,inputs){
  const multi=new Map(inputs.filter(w=>w.type==='vm.evidence').map(w=>[w.id,all(w,'source')]))
  const ownership=new Map()
  for(const w of inputs)if(w.type==='vm.value'){
    const links=all(w,'source').flatMap(id=>multi.get(id)??[id])
    const owners=new Set(links.map(id=>graph.byId.get(id)))
    const index=owners.size===1?Array.from(owners)[0]:undefined
    ownership.set(w.id,Number.isInteger(index)?index:null)
  }
  return ownership
}

export function chooseScope(scores,graph,mode){
  if(!['marked','all'].includes(mode))throw Error('Unknown literal scope experiment')
  if(scores.length!==graph.groups.length||scores.some(a=>a.length!==2||!a.every(Number.isFinite)))
    throw Error('Invalid literal scope scores')
  if(scores.some(([a,b])=>a===b))return {reason:'tie',remove:[]}
  const selected=scores.flatMap(([a,b],i)=>b>a?[i]:[])
  if(selected.length!==1)return {reason:selected.length?'multipleOwners':'noOwner',remove:[]}
  const [owner]=selected
  const remove=scores.flatMap((_,i)=>i!==owner&&(mode==='all'||graph.separated[owner][i])?[i]:[])
  return {reason:remove.length?'unique':'unmarked',owner,remove}
}

export function restrict(ownership,scope){
  const blocked=[]
  if(!scope.remove.length)return blocked
  // The proposed owner must actually provide at least one candidate.
  if(!Array.from(ownership.values()).includes(scope.owner))return blocked
  for(const [handle,index] of ownership)if(scope.remove.includes(index))blocked.push(handle)
  return blocked
}
