// Offline identity audit. No label, source text or target is exposed to
// boundary92 or passed into an additional execution.
import assert from 'node:assert/strict'
import {allowedPointer} from '../../../wireVMTools/common/policy-contract.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'

const normalized=s=>s.normalize('NFC').replace(/\s+/gu,' ').trim()
const folded=s=>normalized(s).toLowerCase()
export function literalPresence(say,label){
  if(typeof say!=='string'||!say.trim())return 'noMessage'
  // Byte-equivalent or normalized containment alone does not identify a word.
  if(say.includes(label))return 'exact'
  if(normalized(say).includes(normalized(label)))return 'normalized'
  return folded(say).includes(folded(label))?'case':'absent'
}

export function addresses(config,tx){
  const op=config.ops.indexOf('tool.draw-node'),slot=config.slots[op].indexOf('name')
  assert(op>0&&slot>=0)
  const {handles,types}=tx.enc,positions=new Map(handles.map((v,j)=>[v,j]))
  const current=new Map(),blocked=new Set(),catalog=new Set()
  for(const [i,w] of config.public.entries()){
    if(w.type==='vm.value'&&allowedPointer(config,op,slot,types,i))catalog.add(get(w,'text'))
  }
  for(const w of tx.inputWires){
    if(w.type!=='vm.value')continue
    const name=get(w,'text'),i=positions.get(w.id)
    if(i===undefined||i<config.public.length+tx.enc.worldCount||i>=handles.length-1||
       !allowedPointer(config,op,slot,types,i))blocked.add(name)
    else{
      assert.equal(config.classes[types[i]],'vm.value')
      assert(!current.has(name))
      current.set(name,i)
    }
  }
  return {current,blocked,catalog}
}

function shape(order,start,end,graph){
  const within=new Set(order.slice(start,end+1).flatMap(t=>t.wires))
  const nodes=order.slice(start,end+1).map(t=>t.wires.map(id=>graph.get(id).type).sort().join('+'))
  const roles=new Set()
  for(const id of within){
    const w=graph.get(id)
    for(const [key,kind,other] of w.slots)if(kind==='ref'&&within.has(other))
      roles.add(w.type+'.'+key+'>'+graph.get(other).type)
  }
  return {types:nodes.join('/'),roles:[...roles].sort()}
}

// All contiguous spans of one projected SOP unit. No grammar, word list,
// label length cap, or lookup of requested operations defines this universe.
export function spans(groups,addresses){
  const exact=new Map(),extras=new Map(),loose=new Map(),normalizedValues=new Set(),foldedValues=new Set()
  for(const [part,rows] of groups.entries()){
    const tokens=rows.sourceOrder,graph=new Map(rows.map(w=>[w.id,w]))
    for(let i=0;i<tokens.length;i++){
      let value='',closed=false
      for(let j=i;j<tokens.length;j++){
        const t=tokens[j]
        if(t.symbol||j>i&&t.boundary)closed=true
        value+=(j===i?'':' ')+t.value
        const width=j-i+1
        if(closed&&width>1){
          if(!loose.has(value))loose.set(value,width)
          continue
        }
        foldedValues.add(folded(value))
        normalizedValues.add(normalized(value))
        const prior=exact.get(value)
        if(prior&&prior.width<=width)continue
        exact.set(value,{part,first:i,last:j,width,structure:()=>shape(tokens,i,j,graph)})
        if(!addresses.has(value))extras.set(value,width)
      }
    }
  }
  const costs={}
  for(const width of extras.values())costs[width]=(costs[width]??0)+1
  return {exact,loose,normalizedValues,foldedValues,costs}
}

export function projection(groups,observed){
  const {current,blocked,catalog}=observed
  const {exact,loose,normalizedValues,foldedValues,costs}=spans(groups,current)
  const aliases=new Set([...current.keys()].map(folded))
  return {
    units:groups.length,addresses:current.size,costs,
    measure(label){
      const candidate=current.get(label)
      const occurrence=exact.get(label)
      const sop=occurrence?'exact':loose.has(label)?'blocked':
        normalizedValues.has(normalized(label))?'normalized':foldedValues.has(folded(label))?'case':'absent'
      return {address:candidate??null,legal:candidate!==undefined,blocked:blocked.has(label),
        catalog:catalog.has(label),caseAlternative:candidate===undefined&&aliases.has(folded(label)),
        sop,...(occurrence?{width:occurrence.width,unit:occurrence.part,first:occurrence.first,
          last:occurrence.last,...(candidate===undefined?occurrence.structure():{})}:{})}
    }
  }
}

export function disposition(raw,where,phase){
  if(!where)return phase==='message'?'authorMessageUnavailable':'noReading'
  if(where.legal)return 'legal'
  if(where.blocked)return 'domainOrPosition'
  if(where.sop==='exact')return 'spanWithoutAddress'
  if(where.sop==='blocked')return 'acrossBoundaryOrSymbol'
  if(where.sop==='normalized')return 'normalizationDifference'
  if(where.sop==='case'||where.caseAlternative)return 'caseDifference'
  if(raw==='absent')return 'assignedLiteralAbsent'
  if(raw==='case')return 'caseSubstringOnly'
  return 'substringOnly'
}

export function vertex(label,say,whole,parts,phase){
  const raw=literalPresence(say,label),where=whole?.measure(label)
  const item={raw,status:disposition(raw,where,phase)}
  if(!where)return item
  item.intact=where
  item.inPart=parts.map(part=>part.measure(label))
  item.available=item.inPart.flatMap((a,i)=>a.legal?[i]:[])
  item.expandable=item.inPart.flatMap((a,i)=>a.sop==='exact'||a.legal?[i]:[])
  return item
}

export function edge(pair,vertices,published){
  const [source,target]=pair
  const from=vertices[source],to=vertices[target]
  const record={source,target}
  if(!from.intact)return record
  const intersection=(a,b)=>a.filter(k=>b.includes(k))
  const intact=from.intact.legal&&to.intact.legal
  const union=!!(from.available.length&&to.available.length)
  const common=intersection(from.available,to.available)
  const spanCommon=intersection(from.expandable,to.expandable)
  const expansion=!!(from.expandable.length&&to.expandable.length)
  Object.assign(record,{intact,union,common,spanCommon,expansion})
  if(union&&!common.length)
    record.earlier=from.available[0]<to.available[0]?'source':'target'
  if(published)record.witness=published
  return record
}
