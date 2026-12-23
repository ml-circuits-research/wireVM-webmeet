// Offline paired supervision only. These functions never choose operations or addresses.
import assert from 'node:assert/strict'
import {allowedPointer,wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'

export function coordinates(full,bare){
  // Source coordinates come from the two independently validated SOP readings.
  // Rerunning syntax can regroup words. An exact suffix is needed for this proof.
  const cut=full.length-bare.length
  if(cut<=0||!bare.length)return null
  const delta=full[cut].first
  for(const [i,b] of bare.entries()){
    const a=full[cut+i]
    if(a.value!==b.value||a.first!==b.first+delta||a.last!==b.last+delta||
      a.literal!==b.literal||a.symbol!==b.symbol)return null
  }
  return {cut,delta}
}

export function occurrences(order,cut){
  // Exact, contiguous SOP coordinates of every possible surface. An occurrence
  // can serve several equivalent typed wires. No case folding or fuzzy matching.
  const groups=new Map()
  for(let i=0;i<order.length;i++){
    let value=''
    for(let j=i;j<order.length;j++){
      const part=order[j]
      if(j>i&&(part.boundary||part.symbol))break
      value+=j===i?part.value:' '+part.value
      if(!groups.has(value))groups.set(value,{body:[],outside:[]})
      const spans=groups.get(value)
      if(i<cut)spans.outside.push([i,j])
      else spans.body.push([i-cut,j-cut])
      if(part.symbol)break
    }
  }
  return groups
}

export function capture(config,enc,call){
  const target=wireTarget(config,enc,call)
  const [limit,op]=target
  const slots=config.slots[op].map((_,slot)=>{
    const domain=[]
    for(let i=0;i<enc.handles.length-1;i++){
      if(allowedPointer(config,op,slot,enc.types,i)){
        assert(enc.handles[i])
        domain.push(i)
      }
    }
    assert(domain.includes(target[2+slot]))
    return domain
  })
  return {target,op,limit,slots}
}

export function identity(config,tx,order,cut,first){
  const {enc}=tx
  const constants=config.public.length
  const start=constants+enc.worldCount
  const end=constants+first
  const literals=new Map(tx.inputWires.filter(w=>w.type==='vm.value').map(w=>[w.id,get(w,'text')]))
  const spans=occurrences(order,cut)
  return address=>{
    const key=enc.handles[address],kind=enc.types[address]
    assert(key&&kind>0)
    if(address<constants)return {key,kind,origin:'catalog',at:address}
    if(address<start)return {key,kind,origin:'world',at:address-constants}
    if(address>=end)return {key,kind,origin:'result',at:address-end}
    if(literals.has(key)){
      const actual=spans.get(literals.get(key))
      assert(actual,'Missing SOP coordinates for a current literal')
      return {key,kind,origin:'literal',...actual}
    }
    // No matching of anonymous syntax or SOP wire numbers across readings.
    if(key==='user')return {key,kind,origin:'speaker'}
    return null
  }
}

export function domain(bare,full,identifyBare,identifyFull,goldBare,goldFull){
  const identity=item=>item&&JSON.stringify([item.origin,item.kind,item.key,item.at,item.body])
  const byKey=new Map()
  const fullOnly=new Set(full),bareOnly=[],pairs=[],shared=[]
  for(const n of full){
    const item=identifyFull(n)
    if(!item)continue
    const key=identity(item)
    assert(!byKey.has(key),'A full address is ambiguous')
    byKey.set(key,{index:n,item})
  }
  for(const m of bare){
    const item=identifyBare(m)
    const hit=item&&byKey.get(identity(item))
    if(!hit){bareOnly.push(m);continue}
    const n=hit.index
    assert(fullOnly.delete(n),'A bare address maps twice')
    pairs.push([m,n])
    if(hit.item.outside?.length)shared.push({bare:m,full:n,body:item.body,outside:hit.item.outside})
  }
  const gold=pairs.findIndex(([m,n])=>m===goldBare&&n===goldFull)
  const sharedGold=shared.some(x=>x.bare===goldBare)
  const ambiguous=gold>=0&&identifyBare(goldBare).body?.length>1
  const reason=gold<0?'different-gold':sharedGold?'shared-gold':ambiguous?'repeated-gold':null
  return {pairs,bareOnly,fullOnly:[...fullOnly],shared,gold,reason,complete:bareOnly.length===0}
}

export function align(config,whole,short,span){
  const f=identity(config,whole.tx,whole.order,span.cut,whole.steps[0].limit)
  const b=identity(config,short.tx,short.order,0,short.steps[0].limit)
  assert.equal(whole.steps.length,short.steps.length)
  const decisions=[]
  for(const [step,full] of whole.steps.entries()){
    const bare=short.steps[step]
    assert.equal(full.op,bare.op)
    const slots=full.slots.map((choices,slot)=>domain(bare.slots[slot],choices,b,f,
      bare.target[2+slot],full.target[2+slot]))
    const bad=slots.findIndex(x=>x.reason)
    if(bad>=0)return {error:slots[bad].reason,step,slot:bad}
    decisions.push({op:full.op,slots})
  }
  assert.equal(decisions.at(-1).op,0)
  return {decisions}
}
