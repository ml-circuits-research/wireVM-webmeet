// Project a syntax v3 circuit into independent subgraphs in source order.
// This layer has no text input, menu, lexicon, board or model outputs.
// Relations bind their endpoints. Nominal coordination stays with its
// governing clause. Only top-level clause coordination may be separated.
import {all,get} from '../../wireVMTools/common/wires.mjs'

const refs=w=>w.slots.filter(([,kind])=>kind==='ref')
const finite=w=>w.type==='syntax.clause'&&get(w,'form')!=='nonfinite'
const inherited=new Set(['verb','auxiliary','negation'])

function projection(rows){
  const whole={units:[rows],joins:[],origin:rows}
  const tokens=rows.sourceOrder
  if(!tokens?.length||rows.filter(finite).length<2)return whole
  const graph=new Map(rows.map(w=>[w.id,w]))
  const parents=new Map(rows.map(w=>[w.id,w.id]))
  function root(id){
    if(!parents.has(id))throw Error('Unbound SOP reference')
    let p=id
    while(p!==parents.get(p))p=parents.get(p)
    while(id!==p){const next=parents.get(id);parents.set(id,p);id=next}
    return p
  }
  function unite(a,b){
    const first=root(a),second=root(b)
    if(first!==second)parents.set(second,first)
  }
  const owned=new Set(rows.flatMap(w=>refs(w).map(t=>t[2])))
  const joins=new Set(rows.filter(w=>w.type==='syntax.coordination'&&!owned.has(w.id)&&
    all(w,'conjunct').length>=2&&all(w,'conjunct').every(id=>finite(graph.get(id)))).map(w=>w.id))
  // A fragment may share its verb via the schema's explicit ellipsis link.
  // No words or roles are guessed when the link is missing.
  const inherits=new Map()
  for(const w of rows){
    if(joins.has(w.id))continue
    for(const [role,,to] of refs(w)){
      if(role==='ellipsis'&&get(w,'form')==='fragment'&&get(graph.get(to),'verb')){
        inherits.set(w.id,to)
        continue
      }
      unite(w.id,to)
    }
  }
  for(const t of tokens){
    if(!t.wires?.length||t.wires.some(id=>!graph.has(id)))throw Error('Missing SOP coordinate')
    if(t.wires.some(id=>joins.has(id))&&t.wires.length!==1)return whole
    for(const id of t.wires.slice(1))unite(t.wires[0],id)
  }
  const groups=new Map()
  for(const w of rows){
    if(joins.has(w.id))continue
    const id=root(w.id)
    if(!groups.has(id))groups.set(id,{ids:new Set(),lo:Infinity,hi:-1,clause:false})
    const cluster=groups.get(id)
    cluster.ids.add(w.id)
    cluster.clause||=finite(w)
  }
  for(const [i,t] of tokens.entries()){
    const group=groups.get(root(t.wires[0]))
    if(group){group.lo=Math.min(group.lo,i);group.hi=i}
  }
  const sorted=[...groups.values()].sort((a,b)=>a.lo-b.lo)
  const spans=[]
  // Do not tear apart crossing dependencies. An unattached phrase
  // remains in the surrounding unit, even on malformed readings.
  for(const g of sorted){
    const p=spans.at(-1)
    if(p&&(g.lo<=p.hi||!g.clause||!p.clause)){
      for(const id of g.ids)p.ids.add(id)
      p.hi=Math.max(p.hi,g.hi)
      p.clause||=g.clause
    }else spans.push(g)
  }
  if(spans.length<2)return whole
  const key=new Map()
  for(const [i,group] of spans.entries())for(const id of group.ids)key.set(id,i)
  for(const id of [...joins]){
    const targets=new Set(all(graph.get(id),'conjunct').map(k=>key.get(k)))
    if(targets.size===1){
      spans[[...targets][0]].ids.add(id)
      joins.delete(id)
    }
  }
  const links=[...joins].map(id=>({wire:graph.get(id),parts:tokens.filter(t=>t.wires.includes(id)),
    units:all(graph.get(id),'conjunct').map(k=>key.get(k))}))
  const units=[]
  for(const {ids} of spans){
    const parts=[]
    const unit=[]
    for(const w of rows){
      if(!ids.has(w.id))continue
      const parent=inherits.get(w.id)
      if(!parent||ids.has(parent)){unit.push(w);continue}
      const head=graph.get(parent)
      const shared=head.slots.filter(([role])=>inherited.has(role))
      const source=tokens.filter(t=>t.wires.includes(parent)&&shared.some(([,kind,v])=>kind==='str'&&v===t.value))
      if(!source.length)return whole
      for(const t of source)parts.push({...t,wires:[w.id]})
      unit.push({...w,slots:[['form','atom',get(head,'form')],...shared,...w.slots.filter(([k])=>k!=='form'&&k!=='ellipsis')]})
      links.push({ellipsis:w.id,head:parent,units:[key.get(parent),key.get(w.id)]})
    }
    for(const t of tokens)if(ids.has(t.wires[0]))parts.push(t)
    if(!parts.length||unit.some(w=>refs(w).some(([, ,id])=>!ids.has(id))))return whole
    let cursor=0
    unit.sourceOrder=parts.map(t=>{
      const first=cursor
      cursor+=t.last-t.first+1
      return {...t,first,last:cursor-1}
    })
    units.push(unit)
  }
  return {units,joins:links,origin:rows}
}

export function syntaxCircuits(readings){
  const original=readings.map(projection)
  const parts=original.flatMap(p=>p.units.map(rows=>[rows]))
  return {parts,original}
}
