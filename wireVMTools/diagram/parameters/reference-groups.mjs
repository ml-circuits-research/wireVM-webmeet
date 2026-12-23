// Inside draw-find only. The optional extension receives a failed, typed
// query and the source coordinates of the same active goal. It cannot
// choose an action, edit the scene or replace an existing resolution.
import {all,get} from '../../common/wires.mjs'
import defaults from '../lookup-book.mjs'
import references from '../reference-book.mjs'
import {findTarget} from '../lookup.mjs'
import {words,objectMentions} from './scope.mjs'

const evidenceKey=(p,id)=>'u'+p.sentence+'.'+id
const features=new Set(['colour','shape','size','extremum'])
const location=new Set(['ordinal','rank','relative','side','distanceFromEnd','reverse'])
function grounded(call,query,parts){
  const {mem,args,evidence}=call
  const turn=mem.get('user'),hint=mem.get(args.query)
  if(turn?.type!=='channel.turn'||!evidence.has(turn.id)||hint?.type!=='vm.value'||
    !evidence.has(hint.id)||get(hint,'text')!==query)return
  const graph=new Map(all(turn,'member').map(id=>[id,mem.get(id)]))
  const origin=mem.get(get(hint,'source'))
  if(!origin||!evidence.has(origin.id))return
  const group=origin.type==='vm.evidence'
  if(group&&get(origin,'turn')!==turn.id)return
  const ids=new Set(group?all(origin,'source'):[origin.id])
  if(!ids.size||[...ids].some(id=>!graph.has(id)))return
  if([...graph].some(([id,w])=>!w||!evidence.has(id)||all(w,'negation').length))return
  const hinted=new Set()
  for(const p of parts){
    if(!p.wires.length)return
    for(const id of p.wires){
      const local=evidenceKey(p,id)
      if(!graph.has(local))return
      if(ids.has(local))hinted.add(p.segment)
    }
  }
  return hinted.size?hinted:undefined
}

function terms(c,book,forms){
  // Existing typed drawing vocabulary only. The resolver itself decides if
  // a complete group is meaningful, including ordinal and spatial anchors.
  const positional=new Set()
  const admissible=new Set([...book.ignore,...forms.definite,...forms.indefinite])
  for(const part of [book, references]){
    for(const [key,table] of Object.entries(part)){
      if(!table||typeof table!=='object'||Array.isArray(table))continue
      for(const term of Object.keys(table)){
        const bits=term.split(' ')
        if(location.has(key)||key==='extremum')positional.add(bits[0])
        for(const bit of bits)admissible.add(bit)
      }
    }
  }
  for(const vocab of [c.ink,c.book.scale,c.book.shape])for(const term of Object.keys(vocab))
    for(const bit of term.split(' '))admissible.add(bit)
  return {admissible,positional}
}

export function referenceGroups(c,scene,query,focus,scope,call,raw){
  const arm=c.referenceSearch
  if(!['definite111','place111','near111'].includes(arm)||call.type!=='tool.draw-find')
    throw Error('Undeclared diagram reference experiment')
  const {parts}=scope
  const alternatives=[],excluded=[]
  const report={type:call.type,args:{...call.args},alternatives,excluded}
  function finish(reason,winner){
    const result=winner?.result??raw
    const consumed=winner?.indices??[]
    const selected=parts.filter(p=>consumed.includes(p.index))
    const resolvedQuery=winner?words(selected):query
    const target=winner&&scene.objects.find(o=>o.id===result.objects[0])
    const resolution={rule:'lookup',arm,reason,overrode:!!winner,confidence:winner?'weak':'none',
      decision:winner?'rule':'hint',hint:{query,status:raw.status,objects:raw.objects},raw,report,consumed,
      used:selected.map(p=>p.value),
      skipped:parts.filter(p=>!consumed.includes(p.index)).map(p=>p.value),
      guessed:!!winner,segment:winner?.segments.length===1?winner.segments[0]:null,
      resolved:{query:resolvedQuery,status:result.status,objects:result.objects}}
    if(target)resolution.disclosure={source:resolvedQuery,label:target.label||target.id,id:target.id}
    return {result,resolution}
  }
  if(raw.status!=='missing')return finish('retain '+raw.status)
  if(!scene.objects.length||!parts.length||scope.selected)return finish('no other active groups')
  const hinted=grounded(call,query,parts)
  if(!hinted)return finish('unbound or negative reading')
  report.hintSegments=[...hinted]
  const forms=c.referenceForms,book=c.lookupBook??defaults
  const {admissible,positional}=terms(c,book,forms)
  const definite=p=>p&&!p.literal&&forms.definite.includes(p.key)
  const indefinite=p=>p&&!p.literal&&forms.indefinite.includes(p.key)
  const occupied=new Set(scope.references.map(r=>r.id))
  const named=objectMentions(parts,scene)
  const labels=new Set(named.flatMap(m=>m.span))
  const prior=scope.notes.filter(n=>n.rule==='lookup'&&n.resolved?.status==='found')
  const used=new Set(prior.flatMap(r=>r.consumed??[]))
  const taken=new Set()
  const discarded=(span,why)=>excluded.push({indices:span.map(p=>p.index),why})
  function offer(span,role,result){
    const indices=span.map(p=>p.index),segments=[...new Set(span.map(p=>p.segment))]
    if(arm==='near111'&&segments.some(x=>!hinted.has(x)))return discarded(span,'other segment')
    if(indices.some(i=>used.has(i)))return discarded(span,'already consumed')
    if(result.objects.every(id=>occupied.has(id)))return discarded(span,'already resolved')
    if(taken.has(indices.join(',')))return
    taken.add(indices.join(','))
    alternatives.push({indices,segments,text:words(span),role,result})
  }
  // A definite group can cover several SOP attachments. Consider its
  // longest strictly resolvable extent. Never turn a spatial anchor inside
  // the group into a second independent subject.
  const covered=new Set()
  for(let i=0;i<parts.length;i++){
    const p=parts[i]
    if(covered.has(p)||p.literal||!definite(p)&&!positional.has(p.key))continue
    if(i&&parts[i-1].sentence===p.sentence&&indefinite(parts[i-1]))continue
    let end=i+1
    while(end<parts.length){
      const part=parts[end]
      if(part.sentence!==p.sentence||part.index!==parts[end-1].index+1||
        !(labels.has(part)||!part.literal&&admissible.has(part.key)))break
      end++
    }
    let chosen
    for(let j=end;j>i;j--){
      const span=parts.slice(i,j)
      const body=definite(p)?span.slice(1):span
      if(!body.length)continue
      const result=findTarget(c,scene,words(body),focus)
      if(result.status==='missing'||result.guessed)continue
      const basis=new Set(result.basis.flatMap(s=>s.split(' ')))
      const spatial=[...basis].some(k=>location.has(k))
      // A bare direction can describe the intended movement instead of
      // identifying the object. Require an actual reference in that case.
      if(!definite(p)&&basis.has('side')&&basis.size===1)continue
      const property=[...basis].some(k=>features.has(k))
      if(!basis.has('label')&&!spatial&&!(definite(p)&&property))continue
      chosen={span,result,role:spatial?'position':basis.has('label')?'label':'definite group'}
      break
    }
    if(!chosen)continue
    for(const item of chosen.span)covered.add(item)
    if(chosen.role==='position'&&arm==='definite111')discarded(chosen.span,'position not enabled')
    else offer(chosen.span,chosen.role,chosen.result)
  }
  for(const {span} of named){
    if(span.some(p=>covered.has(p)))continue
    const i=parts.indexOf(span[0]),before=parts[i-1]
    if(!span[0].literal&&before?.sentence===span[0].sentence&&indefinite(before)){
      discarded(span,'indefinite group')
      continue
    }
    const result=findTarget(c,scene,words(span),focus)
    if(result.status!=='missing')offer(span,'label',result)
  }
  if(!alternatives.length)return finish('no unused identifying group')
  if(alternatives.some(entry=>entry.result.status!=='found'||entry.result.objects.length!==1))
    return finish('ambiguous group')
  if(new Set(alternatives.map(entry=>entry.result.objects[0])).size!==1)return finish('different subjects')
  const chosen=alternatives[0]
  if(!scene.objects.some(o=>o.id===chosen.result.objects[0]&&o.kind==='node'))return finish('not a node')
  return finish('only remaining '+chosen.role,chosen)
}
