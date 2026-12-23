// Opt-in development arm. The selected lookup has already returned no match.
// A lookup cannot see or predict a future command. Only whole SOP groups in
// this goal contribute evidence. No pose, intent or graph change is inferred.
import {all,get} from '../../../wireVMTools/common/wires.mjs'
import {findTarget} from '../../../wireVMTools/diagram/lookup.mjs'
import defaults from '../../../wireVMTools/diagram/lookup-book.mjs'
import {words,objectMentions,folded,occurrences} from '../../../wireVMTools/diagram/parameters/scope.mjs'

const key=(p,id)=>'u'+p.sentence+'.'+id
const same=(a,b)=>a.length===b.length&&a.every((k,i)=>k===b[i])
const contiguous=a=>a.length>0&&a.every((p,i)=>!i||p.segment===a[i-1].segment&&p.index===a[i-1].index+1)

export function unique107(c,scene,query,focus,scope,call,raw){
  const {args,mem,evidence,type}=call
  const {parts}=scope
  const arm=c.unique107
  if(!['local','goal','position'].includes(arm)||type!=='tool.draw-find')throw Error('Unknown lookup experiment')
  const alternatives=[],excluded=[],blockers=[]
  const report={type,args:{...args},alternatives,excluded,blockers}
  function finish(reason,chosen){
    const span=chosen?parts.filter(p=>chosen.indices.includes(p.index)):[]
    const result=chosen?.result??raw
    const resolution={rule:'lookup',arm:(c.relationEvidence?'relation109-':'unique107-')+arm,decision:chosen?'rule':'hint',
      overrode:!!chosen,confidence:chosen?'weak':'none',reason,raw,report,
      consumed:span.map(p=>p.index),used:span.map(p=>p.value),skipped:result.skipped??[],
      guessed:!!chosen||!!result.guessed,hint:{query,status:raw.status,objects:raw.objects},
      segment:span[0]?.segment??null,
      resolved:{query:chosen?.text??query,status:result.status,objects:result.objects}}
    if(chosen){
      const node=scene.objects.find(o=>o.id===result.objects[0])
      resolution.disclosure={source:chosen.text,label:node.label||node.id,id:node.id}
    }
    return {result,resolution}
  }
  if(raw.status!=='missing')return finish('retain '+raw.status)
  if(!scene.objects.length||!parts.length||scope.selected)return finish('no alternative coordinates')
  const turn=mem.get('user'),value=mem.get(args.query)
  if(!turn||turn.type!=='channel.turn'||!evidence.has(turn.id)||value?.type!=='vm.value'||
    !evidence.has(value.id)||get(value,'text')!==query)return finish('missing current pointer')
  const graph=new Map(all(turn,'member').map(id=>[id,mem.get(id)]))
  const origin=mem.get(get(value,'source'))
  if(!origin||!evidence.has(origin.id)||origin.type==='vm.evidence'&&get(origin,'turn')!==turn.id)
    return finish('no current source')
  const from=new Set(origin.type==='vm.evidence'?all(origin,'source'):[origin.id])
  if(!from.size||[...from].some(id=>!graph.has(id)))return finish('unlinked source')
  const addresses=p=>p.wires.map(id=>key(p,id))
  if(parts.some(p=>!p.wires.length||addresses(p).some(k=>!graph.has(k))))return finish('unbound evidence')
  if([...graph].some(([id,w])=>!evidence.has(id)||!w||all(w,'negation').length||
      !c.relationEvidence&&w.type==='syntax.relation'||all(w,'ellipsis').length))return finish('negative or relational scope')
  if(c.relationEvidence){
    // A syntax.relation also links ordinary arguments and embedded clauses.
    // An actual spatial anchor is not a target. Leave such readings untouched.
    const relative=(c.lookupBook??defaults).relative
    for(const marker of Object.keys(relative))
      if(occurrences(parts,marker).some(span=>span.every(p=>!p.literal)&&
        span.some(p=>p.types.includes('syntax.relation'))))return finish('positional anchor')
  }
  const hint=parts.filter(p=>addresses(p).some(id=>from.has(id)))
  if(!hint.length)return finish('unlocated pointer')
  const segments=new Set(hint.map(p=>p.segment))
  const used=new Set(scope.notes.flatMap(r=>r.consumed??[]))
  const held=new Set(scope.references.map(r=>r.id))
  const labels=objectMentions(parts,scene)
  const checked=new Set()
  const deny=(span,why)=>excluded.push({indices:span.map(p=>p.index),why})
  function inspect(span,role){
    if(!contiguous(span))return deny(span,'noncontiguous')
    if(arm==='local'&&!segments.has(span[0].segment))return deny(span,'other segment')
    const indices=span.map(p=>p.index)
    const signature=indices.join(',')
    if(checked.has(signature))return
    checked.add(signature)
    const text=words(span)
    if(folded(text)===folded(query))return deny(span,'failed hint')
    const result=findTarget(c,scene,text,focus)
    if(result.status==='missing')return deny(span,'no match')
    const reasons=new Set(result.basis.flatMap(s=>s.split(' ')))
    // Predicates and isolated property literals can be the replacement.
    // Do not treat a bare colour or size as evidence of an existing subject.
    const label=reasons.has('label')
    const descriptor=['colour','shape','size'].some(k=>reasons.has(k))
    const positional=['side','ordinal','rank','reverse','distanceFromEnd','extremum'].some(k=>reasons.has(k))
    if(!label&&!descriptor&&!(arm==='position'&&positional))return deny(span,'no identifying feature')
    if(!label&&span.length===1&&descriptor&&!reasons.has('shape'))return deny(span,'bare property')
    if(!label&&span.some(p=>p.literal))return deny(span,'literal value')
    if(positional&&arm!=='position')return deny(span,'position')
    const item={indices,text,role,result}
    alternatives.push(item)
    if(result.status!=='found'||result.objects.length!==1||result.guessed)blockers.push('ambiguous description')
    if(indices.some(i=>used.has(i))||result.objects.some(id=>held.has(id)))blockers.push('previous lookup')
    if(result.objects.some(id=>!scene.objects.some(o=>o.id===id&&o.kind==='node')))blockers.push('not a node')
  }
  for(const w of graph.values()){
    if(w.type!=='syntax.nominal')continue
    const span=parts.filter(p=>addresses(p).includes(w.id))
    const wanted=w.slots.filter(([,t])=>t==='str').map(x=>folded(x[2])).sort()
    if(!same(wanted,span.map(p=>p.key).sort())){deny(span,'incomplete nominal');continue}
    inspect(span,'nominal')
  }
  for(const {span} of labels){
    if(span.some(p=>p.types.includes('syntax.clause')&&p.roles.some(k=>k==='modifier'||k==='verb'))){
      deny(span,'predicate or value')
      continue
    }
    inspect(span,'label')
  }
  if(blockers.length)return finish(blockers[0])
  const ids=new Set(alternatives.flatMap(a=>a.result.objects))
  if(ids.size!==1)return finish(ids.size?'different objects':'no uniquely identifying group')
  const winner=alternatives.reduce((a,b)=>a.indices.length>=b.indices.length?a:b)
  return finish('unique current '+winner.role,winner)
}
