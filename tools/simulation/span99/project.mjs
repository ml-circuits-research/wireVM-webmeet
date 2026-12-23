// A projection of a validated SOP reading at *supplied* source entry offsets.
// There is no boundary predictor here. No lexical content is examined.
const refs=w=>w.slots.filter(([,kind])=>kind==='ref')
const has=(w,key)=>w.slots.some(([k])=>k===key)
const atom=(w,key)=>w.slots.find(([k,kind])=>k===key&&kind==='atom')?.[2]
const clause=w=>w.type==='syntax.clause'
const coordination=w=>w.type==='syntax.coordination'
const relation=w=>w.type==='syntax.relation'
const distinct=items=>[...new Set(items)]
const range=(a,b)=>Array.from({length:b-a},(_,i)=>a+i)
const nested=reading=>reading?.sourceOrder||reading?.[0]?.type?[reading]:reading
class Unsafe extends Error {}
function requireThat(test,reason){
  if(!test)throw new Unsafe(reason)
}

function describe(rows,offset){
  const tokens=rows.sourceOrder
  requireThat(tokens?.length,'missing coordinates')
  const graph=new Map(rows.map(w=>[w.id,w]))
  const places=new Map(rows.map(w=>[w.id,[]]))
  requireThat(graph.size===rows.length&&rows.some(clause),'invalid syntax graph')
  for(const w of rows){
    requireThat(clause(w)||coordination(w)||relation(w)||w.type==='syntax.nominal','non-syntax input')
    const links=refs(w)
    requireThat(links.every(([,,k])=>graph.has(k)&&k!==w.id),'open reference')
    if(coordination(w)){
      const targets=links.map(t=>t[2])
      requireThat(targets.length>1&&new Set(targets).size===targets.length&&
        new Set(targets.map(k=>graph.get(k).type)).size===1,'invalid coordination')
    }
  }
  let cursor=0
  for(const [j,t] of tokens.entries()){
    requireThat(t.first===cursor&&Number.isSafeInteger(t.last)&&t.last>=cursor&&
      t.wires?.length&&t.wires.every(k=>graph.has(k)),'invalid coordinates')
    cursor=t.last+1
    for(const k of t.wires)places.get(k).push(j)
  }
  for(const w of rows)if(w.slots.some(([,kind])=>kind==='str'))
    requireThat(places.get(w.id).length,'unplaced syntax evidence')
  return {rows,tokens,graph,places,offset}
}

function inspect(reading,mode){
  if(mode!=='tight'&&mode!=='shared')throw Error('Unknown span99 projection')
  const groups=[]
  let length=0
  for(const rows of reading){
    groups.push(describe(rows,length))
    length+=rows.sourceOrder.length
  }
  requireThat(length,'empty reading')
  const mask=Array(length).fill(true)
  mask[0]=false
  let first=length,last=-1
  for(const {graph,places,offset,tokens} of groups){
    for(const [i,t] of tokens.entries()){
      if(t.wires.some(k=>!coordination(graph.get(k)))){
        first=Math.min(first,i+offset)
        last=Math.max(last,i+offset)
      }
    }
    // Literal spans (including compounds) are each a single source entry.
    // A single nominal is indivisible too, independently of its spelling.
    for(const [k,indices] of places){
      const w=graph.get(k)
      if(indices.length<2||w.type!=='syntax.nominal'&&(mode==='shared'||coordination(w)))continue
      for(let j=indices[0]+1;j<=indices.at(-1);j++)mask[offset+j]=false
    }
  }
  for(let j=0;j<length;j++)if(j<=first||j>last)mask[j]=false
  return {groups,length,mask}
}

// This inexpensive mask only checks necessary conditions. A vector of cuts
// can still be rejected as a whole during graph closure.
export function cutMask(reading,{mode='tight'}={}){
  const input=nested(reading)
  try{return inspect(input,mode).mask}
  catch(e){
    if(!(e instanceof Unsafe))throw e
    return Array(input.reduce((n,r)=>n+(r.sourceOrder?.length??0),0)).fill(false)
  }
}
export function admissibleCuts(reading,options){
  return cutMask(reading,options).flatMap((ok,i)=>ok?[i]:[])
}

// Structural wires without lexical positions inherit the locations of
// their dependents. A connector across branches stays in the audit graph.
function structure({rows,tokens,graph,places,offset},assignment){
  const direct=k=>distinct(places.get(k).map(j=>assignment[j]))
  const owners=new Map(rows.map(w=>[w.id,new Set(direct(w.id))]))
  const links=k=>refs(graph.get(k)).map(t=>t[2])
  const children=k=>distinct(links(k).flatMap(to=>[...owners.get(to)]))
  let changed=true
  while(changed){
    changed=false
    for(const w of rows){
      if(places.get(w.id).length)continue
      const set=owners.get(w.id)
      // An inherited predicate supports a fragment without owning its
      // lexical position. Its actual head is retained by reference closure.
      for(const [role,,to] of refs(w)){
        if(role==='ellipsis')continue
        for(const i of owners.get(to))if(!set.has(i)){set.add(i);changed=true}
      }
    }
  }
  const connectors=new Map()
  for(const w of rows){
    const units=children(w.id)
    if(units.length<2)continue
    const targets=links(w.id)
    const separates=targets.every(k=>owners.get(k).size===1)
    const separator=relation(w)&&!has(w,'negation')&&!has(w,'attachment')&&
      (!places.get(w.id).length||targets.every(k=>clause(graph.get(k))))
    if(!separates||!coordination(w)&&!separator)continue
    const indices=places.get(w.id)
    requireThat(indices.every(j=>tokens[j].wires.length===1&&!tokens[j].literal&&
      units.includes(assignment[j])),'indivisible connector')
    connectors.set(w.id,{wire:w,parts:indices.map(j=>tokens[j]),offsets:indices.map(j=>offset+j),
      units:units.sort((x,y)=>x-y),changes:[]})
  }
  return {owners,links,connectors}
}

function branch(data,info,part,mode){
  const {rows,tokens,places,offset,graph}=data
  const {assignment,owners,connectors,links}=info
  const shared=mode==='shared'
  const here=k=>owners.get(k).has(part)
  const local=k=>!connectors.has(k)&&here(k)
  const ids=new Set(rows.filter(w=>local(w.id)).map(w=>w.id))
  const detached=[]
  const witnessed=k=>local(k)||connectors.has(k)&&links(k).some(local)
  const anchored=()=>[...ids].some(k=>clause(graph.get(k)))
  if(shared){
    for(const w of rows){
      if(relation(w)&&atom(w,'attachment')==='ambiguous'&&links(w.id).some(local)&&
         [...owners.get(w.id)].some(j=>Math.abs(j-part)===1))ids.add(w.id)
    }
    if(!anchored()){
      const governors=rows.filter(w=>clause(w)&&links(w.id).some(witnessed))
      if(governors.length===1)ids.add(governors[0].id)
    }
  }
  const projected=new Map()
  for(const k of ids){
    requireThat(!connectors.has(k),'connector shares a primary coordinate')
    const w=graph.get(k)
    for(const j of places.get(k)){
      requireThat(assignment[j]===part||shared&&Math.abs(assignment[j]-part)===1,'nonlocal support')
      for(const other of tokens[j].wires)ids.add(other)
    }
    const sibling=clause(w)&&refs(w).some(([role,,to])=>role==='complement'&&witnessed(to))
    const slots=[]
    for(const slot of w.slots){
      const [role,kind,to]=slot
      if(kind!=='ref'){slots.push(slot);continue}
      // Scope only optional peer complements or the foreign complements of
      // a shared head. Subjects, ellipsis and both relation ends stay bound.
      if(clause(w)&&role==='complement'&&!witnessed(to)&&(sibling||!here(k))){
        detached.push({owner:k,slot})
        continue
      }
      let id=to
      if(connectors.has(to)){
        const join=connectors.get(to)
        const candidates=links(to).filter(local)
        requireThat(coordination(join.wire)&&candidates.length===1&&
          graph.get(candidates[0]).type==='syntax.nominal','unrepresentable connector reference')
        id=candidates[0]
        join.changes.push({unit:part,owner:k,role,to:id})
      }
      if(!local(id)&&clause(graph.get(id))&&role!=='ellipsis'&&anchored()&&
        atom(graph.get(id),'form')!=='nonfinite')throw new Unsafe('other finite predicate required')
      ids.add(id)
      slots.push(to===id?slot:[role,kind,id])
    }
    projected.set(k,{...w,slots})
  }
  const unit=rows.filter(w=>ids.has(w.id)).map(w=>projected.get(w.id))
  requireThat(unit.some(clause)&&unit.every(w=>refs(w).every(([,,id])=>ids.has(id))),'no closed clause')
  let cursor=0,previous
  const entries=[],primary=[],support=[],joins=[]
  unit.sourceOrder=[]
  for(const [j,t] of tokens.entries()){
    if(assignment[j]===part&&connectors.has(t.wires[0]))joins.push(offset+j)
    if(!t.wires.some(k=>ids.has(k)))continue
    requireThat(t.wires.every(k=>ids.has(k)),'divided coordinate')
    const first=cursor
    cursor+=t.last-t.first+1
    // Never turn two nonadjacent originals into a new contiguous pointer.
    const gap=previous!==undefined&&previous+1!==j
    unit.sourceOrder.push({...t,first,last:cursor-1,...gap?{boundary:true}:{}})
    previous=j
    entries.push(offset+j)
    if(assignment[j]===part)primary.push(offset+j)
    else support.push(offset+j)
  }
  requireThat(primary.length,'no primary evidence')
  return {unit,entries,primary,support,joins,detached}
}

function projectGroup(data,assignment,spans,parts,mode){
  const {rows,offset}=data
  const positions=distinct(assignment)
  if(positions.length===1){
    const i=positions[0]
    parts[i].push(rows)
    spans[i].primary.push(...range(offset,offset+assignment.length))
    return {origin:rows,units:[rows],joins:[],positions}
  }
  const info={...structure(data,assignment),assignment}
  const branches=positions.map(i=>branch(data,info,i,mode))
  const seen=new Set([...info.connectors.keys(),...branches.flatMap(b=>b.unit.map(w=>w.id))])
  requireThat(rows.every(w=>seen.has(w.id)),'unrepresented syntax wire')
  const copied=new Set(branches.flatMap(b=>b.support))
  for(const [j,b] of branches.entries()){
    const i=positions[j],summary=spans[i]
    requireThat(b.primary.some(n=>!copied.has(n)),'no exclusive lexical anchor')
    parts[i].push(b.unit)
    for(const key of ['primary','support','joins'])summary[key].push(...b[key])
  }
  // As with syntaxCircuits, a join indexes the units of its own input row
  // array. positions maps those indices back to the full visitor message.
  const joins=[...info.connectors.values()].map(link=>({...link,
    units:link.units.map(i=>positions.indexOf(i)),
    changes:link.changes.map(c=>({...c,unit:positions.indexOf(c.unit)}))}))
  const details=branches.map(({unit,...b})=>b)
  return {origin:rows,units:branches.map(b=>b.unit),joins,positions,details}
}

export function projectCuts(reading,cuts,{mode='tight'}={}){
  const input=nested(reading),supplied=Array.from(cuts)
  const original=input.map(origin=>({origin,units:[origin],joins:[],positions:[0]}))
  const whole=(accepted,reason,length)=>({parts:[input],original,cuts:supplied,mode,accepted,reason,
    spans:[{start:0,end:length,primary:range(0,length),support:[],joins:[]}]})
  const length=input.reduce((n,r)=>n+(r.sourceOrder?.length??0),0)
  try{
    const {mask,groups}=inspect(input,mode)
    if(!supplied.length)return whole(true,null,length)
    let previous=0
    for(const i of supplied){
      requireThat(Number.isSafeInteger(i)&&i>previous&&i<length,'invalid cut vector')
      requireThat(mask[i],'indivisible source range')
      previous=i
    }
    const spans=[0,...supplied].map((start,i)=>({start,end:supplied[i]??length,primary:[],support:[],joins:[]}))
    const parts=spans.map(()=>[])
    const assignment=spans.flatMap(({start,end},i)=>Array(end-start).fill(i))
    const projected=groups.map(g=>projectGroup(g,assignment.slice(g.offset,g.offset+g.tokens.length),spans,parts,mode))
    for(const s of spans){
      const assigned=[...s.primary,...s.joins]
      requireThat(assigned.length===s.end-s.start&&new Set(assigned).size===assigned.length,'primary evidence loss')
    }
    return {parts,original:projected,cuts:supplied,mode,accepted:true,reason:null,spans}
  }catch(error){
    if(!(error instanceof Unsafe))throw error
    return whole(false,error.message,length)
  }
}
