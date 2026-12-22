// Pure inspection of the current SOP source graph and live board. The only
// interpreter of object descriptions is the existing diagram lookup.
import {all,get} from '../../../wireVMTools/common/wires.mjs'
import {lookupObjects} from '../../../wireVMTools/diagram/lookup.mjs'
import parameters from '../../../wireVMTools/diagram/parameters/book.mjs'
import {folded,occurrences,words} from '../../../wireVMTools/diagram/parameters/scope.mjs'

const refs=w=>w.slots.filter(([,kind])=>kind==='ref').map(t=>t[2])
const source=p=>p.wires.map(id=>'u'+p.sentence+'.'+id)
const same=(a,b)=>a.length===b.length&&a.every(v=>b.includes(v))
const contiguous=span=>span.length&&span.every((p,i)=>!i||
  p.index===span[i-1].index+1&&p.segment===span[0].segment)

function category(result){
  if(result.status==='ambiguous')return 'tie'
  if(result.status!=='found')return result.status
  if(result.guessed||result.skipped?.length)return 'partial'
  const basis=new Set(result.basis.flatMap(s=>s.split(' ')))
  if(basis.has('relative'))return 'relative'
  if(basis.has('focus'))return 'focus'
  if(basis.has('label'))return 'label'
  if(['side','ordinal','rank','reverse','distanceFromEnd','extremum'].some(k=>basis.has(k)))return 'position'
  return basis.has('colour')||basis.has('shape')||basis.has('size')?'property':'kind'
}

// Find the current typed occurrence of a value. An identical surface with
// another origin cannot inherit the first occurrence's clause.
export function candidates(c,scene,query,focus,scope,{type,args,evidence,mem}){
  const key=type==='tool.draw-find'?'query':'target'
  const pointer=args[key],turn=mem.get('user')
  const report={type,args:{...args},pointer,alternatives:[],labels:[],blockers:[]}
  const block=reason=>{report.blockers.push(reason);return report}
  if(!scope?.parts?.length||turn?.type!=='channel.turn'||!evidence.has(turn.id))
    return block('missing current SOP coordinates')
  const graph=new Map(all(turn,'member').filter(id=>evidence.has(id)).map(id=>[id,mem.get(id)]))
  function origin(id){
    const value=mem.get(id)
    if(!evidence.has(id)||value?.type!=='vm.value')return
    const src=mem.get(get(value,'source'))
    if(!src||!evidence.has(src.id))return
    if(src.type==='vm.evidence'&&get(src,'turn')!==turn.id)return
    const sources=src.type==='vm.evidence'?all(src,'source'):[src.id]
    if(!sources.length||sources.some(k=>!graph.get(k)))return
    const text=get(value,'text')
    const spans=occurrences(scope.parts,text).filter(s=>same([...new Set(s.flatMap(source))],sources))
    if(spans.length!==1)return
    return {id,text,sources,indices:spans[0].map(p=>p.index)}
  }
  const hint=origin(pointer)
  if(!hint||hint.text!==query)return block('missing or repeated policy evidence')
  report.hint=hint
  const links=new Map([...graph.keys()].map(id=>[id,[]]))
  const joined=new Set(),attached=new Set([...graph.values()].flatMap(w=>w?refs(w):[]))
  for(const w of graph.values()){
    if(!w)return block('unregistered input')
    if(w.type==='syntax.coordination'&&!attached.has(w.id)&&all(w,'conjunct').length>=2&&
      all(w,'conjunct').every(k=>graph.get(k)?.type==='syntax.clause')){
      joined.add(w.id)
      continue
    }
    for(const id of refs(w)){
      if(!graph.has(id))return block('open graph')
      links.get(id).push(w.id)
      links.get(w.id).push(id)
    }
  }
  const ids=new Set(hint.sources)
  for(const id of ids)for(const other of links.get(id))ids.add(other)
  const rows=[...ids].map(id=>graph.get(id))
  const clauses=rows.filter(w=>w.type==='syntax.clause')
  const parts=scope.parts.filter(p=>source(p).some(k=>ids.has(k)))
  if(!contiguous(parts)||parts.some(p=>source(p).length!==1))block('split or shared coordinates')
  if(scope.parts.some(p=>p.segment===parts[0]?.segment&&!parts.includes(p)&&
    source(p).some(id=>!joined.has(id))))block('unattached evidence')
  const used=new Set(scope.notes.flatMap(n=>[...n.consumed??[],...n.target?.resolution?.consumed??[]]))
  const held=new Set(scope.references.map(r=>r.id))
  const span=id=>parts.filter(p=>source(p).includes(id))
  for(const row of rows){
    const supplied=span(row.id).map(p=>p.key).sort()
    const required=row.slots.filter(([,kind])=>kind==='str').map(t=>folded(t[2])).sort()
    if(supplied.length!==required.length||required.some((v,i)=>v!==supplied[i]))block('incomplete source evidence')
  }
  const alternatives=report.alternatives
  const inspect=(role,group)=>{
    const text=words(group),result=lookupObjects(c,scene,text,focus)
    const item={role,text,class:category(result),result,sources:[...new Set(group.flatMap(source))],
      indices:group.map(p=>p.index),consumed:group.some(p=>used.has(p.index)),
      held:result.objects.filter(id=>held.has(id))}
    alternatives.push(item)
    return item
  }
  // Never promote a runner-up simply because the strongest match was used.
  // Keep nested names and partial word overlaps available for the audit.
  for(const o of scene.objects)if(o.label)for(const group of occurrences(parts,o.label))
    report.labels.push({id:o.id,indices:group.map(p=>p.index),held:held.has(o.id)})
  const nominal=new Map()
  for(const w of rows)if(w.type==='syntax.nominal'){
    const group=span(w.id)
    if(!contiguous(group))block('incomplete nominal')
    const item=inspect('nominal',group)
    nominal.set(w.id,item)
    if(group.length>1&&(item.class==='partial'||item.class==='tie'||item.class==='missing'))
      for(const p of group)inspect('partial',[p])
  }
  if(clauses.length!==1)return block('no unique clause')
  const [clause]=clauses
  report.clause=clause.id
  report.form=get(clause,'form')
  if(rows.some(w=>all(w,'negation').length||all(w,'attachment').length||all(w,'ellipsis').length||
      w.type==='syntax.coordination'))block('negated or shared attachment')
  const modifiers=span(clause.id).filter(p=>p.roles.includes('modifier'))
  for(const p of modifiers)inspect('modifier',[p])
  const head=span(clause.id).filter(p=>p.roles.includes('verb'))
  report.predicate=head.length===1&&same(hint.indices,[head[0].index])
  const incidental=span(clause.id).filter(p=>hint.indices.includes(p.index)&&
    p.roles.length===1&&(p.roles[0]==='discourse'||p.roles[0]==='auxiliary'))
  const objects=all(clause,'complement')
  const subject=get(clause,'subject')
  if(subject&&type==='tool.draw-find'&&report.form==='interrogative'&&!objects.length)objects.push(subject)
  else if(subject||report.form!=='imperative'&&report.form!=='fragment')block('unbound subject or form')
  let target=nominal.get(objects[0])
  if(!target)return block('no direct nominal')
  const relations=rows.filter(w=>w.type==='syntax.relation')
  const anchor=relations.length===1&&get(relations[0],'to')
  if(relations.length){
    if(!nominal.has(anchor)||objects.includes(anchor)||
        ![objects[0],clause.id].includes(get(relations[0],'from')))return block('unbound relation')
    const group=[...span(objects[0]),...span(relations[0].id),...span(anchor)]
    report.anchor=nominal.get(anchor)
    target=inspect('linked',group)
    if(!contiguous(group)||target.class!=='relative'||report.anchor.class!=='label'||
        report.anchor.result.objects.length!==1||report.anchor.held.length)block('uncertain relative anchor')
  }
  report.target=target
  const quoted=parts.some(p=>p.literal&&p.literal!=='compound'&&target.indices.includes(p.index))
  if(quoted&&target.class!=='relative'&&!scene.objects.some(o=>o.label&&folded(o.label)===folded(target.text)))
    block('quoted name is absent')
  if(report.labels.some(l=>l.indices.some(i=>target.indices.includes(i))&&
     !target.result.objects.includes(l.id)&&!report.anchor?.result.objects.includes(l.id)&&
     !scene.objects.some(o=>target.result.objects.includes(o.id)&&folded(o.label)===folded(target.text))))
    block('different label inside proposed reference')
  if(used.size&&parts.some(p=>used.has(p.index))||target.held.length)block('already consumed')
  if(target.class==='focus'&&(!focus||focus!==target.result.objects[0]||
    scope.preceding&&(scope.preceding.status==='unresolved'||scope.preceding.object!==focus)))
    block('unconfirmed focus')
  const property=get(mem.get(args.property)??{slots:[]},'text')
  const naming=type==='tool.draw-rename'||property==='label'
  const slot=type==='tool.draw-rename'?'name':type==='tool.draw-set'?'value':null
  const value=slot&&origin(args[slot])
  if(slot&&!value)return block('unbound edit value')
  if(value){
    report.value=value
    const other=nominal.get(objects[1])
    const separate=other&&same(other.indices,value.indices)
    const modifier=!naming&&modifiers.length&&same(modifiers.map(p=>p.index),value.indices)
    if(!separate&&!modifier||value.indices[0]<=target.indices.at(-1))block('unproved old and new roles')
    if(!naming){
      const table=property==='colour'||property==='background'?c.ink:property==='shape'?c.book.shape:
        property==='size'?c.book.scale:property==='style'?c.cat?.style:null
      if(!table||!Object.hasOwn(table,folded(value.text)))block('unverified property value')
    }
    if(naming&&other?.result.objects.length)block('new name could be a reference')
    if(separate)objects.pop()
  }
  if(objects.length!==1||nominal.size!==1+Number(!!anchor)+Number(!!value&&value.sources.some(id=>nominal.has(id))))
    block('unassigned nominal')
  if(report.labels.some(l=>l.indices.some(i=>!target.indices.includes(i))))block('other label')
  // Only an already selected scale operation and matching typed direction can
  // account for a step modifier. It never supplies or changes the direction.
  const direction=type==='tool.draw-scale'&&mem.get(args.direction)
  if(direction?.type==='vm.value'&&modifiers.length===1&&modifiers[0].index>target.indices.at(-1)&&
      Object.hasOwn(parameters.steps,modifiers[0].key)&&
      parameters.steps[modifiers[0].key]===get(direction,'text'))
    report.step={index:modifiers[0].index,pointer:args.direction,direction:get(direction,'text')}
  if(modifiers.some(p=>!value?.indices.includes(p.index)&&p.index!==report.step?.index))block('unassigned modifier')
  const subjectHint=hint.indices.every(i=>target.indices.includes(i))
  const valueHint=value&&same(value.indices,hint.indices)
  const stepHint=report.step&&same([report.step.index],hint.indices)
  report.link=subjectHint?'nominal':valueHint?'typed value':report.predicate?'predicate':
    stepHint?'typed direction':incidental.length===hint.indices.length?'clause attachment':'none'
  if(report.link==='none')block('unrelated hint')
  return report
}
