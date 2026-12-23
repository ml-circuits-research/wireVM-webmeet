// Causal feature blocks only. No teacher call, assignment or subsequent
// scene is an input. No text, object ID or token identity becomes a feature.
import assert from 'node:assert/strict'
import {get,reading,perception} from '../../../wireVMTools/common/wires.mjs'
import {parse} from '../../../wireVMTools/common/parser.mjs'

export const decode=(syntax,order)=>reading(s=>parse(s,{ordered:true}),syntax,order)
const form=w=>w.type==='syntax.clause'?get(w,'form'):w.type
const add=(bag,key,n=1)=>{if(n)bag[key]=(bag[key]??0)+n}
const count=(rows,fn)=>rows.filter(fn).length

// Counts based on boundary92's structural vocabulary. Sum over all
// subgraphs observable inside the current request. Preserve endpoint types.
function syntax(groups){
  const bag={}
  let prior
  for(const rows of groups){
    const graph=new Map(rows.map(w=>[w.id,w]))
    for(const w of rows){
      assert(w.type.startsWith('syntax.'))
      const t=form(w)
      add(bag,'type/'+t)
      if(w.type==='syntax.clause'){
        if(prior)add(bag,'pair/'+prior+'/'+t)
        prior=t
      }
      for(const [role,kind,v] of w.slots){
        add(bag,'slot/'+w.type+'/'+role)
        if(kind==='ref')add(bag,'link/'+t+'/'+role+'/'+form(graph.get(v)))
      }
    }
    for(const p of rows.sourceOrder){
      add(bag,'positions')
      for(const key of ['literal','symbol','boundary'])if(p[key])add(bag,key)
      if(p.wires.length>1)add(bag,'shared')
    }
    for(const id of rows.sourceOrder[0].wires)add(bag,'first/'+form(graph.get(id)))
    for(const id of rows.sourceOrder.at(-1).wires)add(bag,'last/'+form(graph.get(id)))
  }
  return bag
}

function priorState(objects,focus,history){
  const bag={}
  for(const o of objects){
    add(bag,'objects/'+o.kind)
    if(o.id===focus)add(bag,'focus/'+o.kind)
  }
  for(const past of history){
    add(bag,'exchanges')
    for(const w of decode(past.syntax,past.sourceOrder))add(bag,'request/'+w.type)
    for(const w of parse(past.replySyntax,{ordered:true}))add(bag,'reply/'+w.type)
  }
  return bag
}

export function describe(host,groups,{objects,focus,history}){
  const names=new Set(objects.filter(o=>o.kind==='node').map(o=>o.label))
  const values=new Map(perception(host,groups,0).filter(w=>w.type==='vm.value')
    .map(w=>[w.id,get(w,'text')]))
  const match={},tokens=groups.flatMap(rows=>rows.sourceOrder.map(t=>t.value))
  const current=new Set(tokens)
  add(match,'values',values.size)
  add(match,'onBoard',count([...values.values()],s=>names.has(s)))
  add(match,'different',current.size)
  add(match,'repeat',tokens.length-current.size)
  add(match,'sharedWithHistory',count([...current],s=>history.some(h=>h.sourceOrder.some(t=>t.value===s))))
  const features={syntax:syntax(groups),world:priorState(objects,focus,history),match}
  return {features,values}
}

// For the alignment audit only. A change of local wire numbers is harmless.
export function canonical(groups){
  return groups.map(rows=>{
    const map=new Map(rows.map((w,i)=>[w.id,i]))
    return {wires:rows.map(w=>[w.type,...w.slots.map(([role,kind,v])=>
      [role,kind,kind==='ref'?map.get(v):v])]),
      order:rows.sourceOrder.map(({wires,...t})=>({...t,wires:wires.map(id=>map.get(id))}))}
  })
}
