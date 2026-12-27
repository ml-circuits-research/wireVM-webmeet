// Transactional tool executor. Never expose the proposed calls or their results to an earlier decision.
import {wire,str,atom,ref,get,all,object,perception,serialize} from './wires.mjs'
import {lookup,requireThat as check} from '../diagram/scene.mjs'
import {render,verifyImage} from '../diagram/svg.mjs'
import {emptyWorld,perform} from '../profiling/facts.mjs'
import {checkEffect,checkMenu,checkLinks} from './tool-contract.mjs'
import {direction,draw,digest,discussedNode} from '../diagram/draw.mjs'
import {endpointValue} from '../diagram/endpoint-menu.mjs'
import {targetValue} from '../diagram/target-menu.mjs'
import {selectionValue} from '../diagram/selection-menu.mjs'
import {over,setClass} from './sets.mjs'
import {requestScope} from '../diagram/parameters/index.mjs'
// Records can come back from a snapshot with another field order. Arrays stay ordered.
const same=(a,b)=>a===b||Boolean(a&&b&&typeof a==='object'&&typeof b==='object'&&
  Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&
  Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k])))
import {handle,view,question,activeMemory,bar,clock,openState,changeState,readState} from './state.mjs'
import {mentioned} from './register.mjs'
export function context(c,s){
  const state=[wire('rev','draw.revision',atom('number',s.scene.revision))]
  for(const o of s.scene.objects)state.push(handle(o),view(c,'view.'+o.id,o,'rev'))
  if(s.focus)state.push(wire('focus','draw.focus',ref('object',s.focus)))
  state.push(wire('history','draw.history',atom('undo',s.back.length),atom('redo',s.forward.length),str('last',s.last)))
  if(s.pending)state.push(question('pending',s.pending))
  s.scene.bars.forEach((entry,i)=>state.push(bar('bar'+i,entry)))
  const current=s.current??openState(c,s)
  state.push(...current.select('draw.layout'),...activeMemory({current}))
  return state
}
// Every changed object must publish a complete, linked observation immediately.
export function verifyEdits(c,before,after,results,revision){
  const changes=after.objects.filter(o=>!before.objects.some(q=>same(o,q)))
  const published=results.filter(w=>w.type==='draw.view')
  check(changes.length===published.length,'Incomplete or unexpected drawing view')
  for(const o of changes){
    const event=published.find(w=>get(w,'object')===o.id)
    check(event&&same(event,view(c,event.id,o,revision)),'Observation differs from the edit')
    if(!before.objects.some(q=>q.id===o.id))check(results.some(w=>same(w,handle(o))),'Missing object handle')
  }
}
function stacks(s,op,changed){
  const last=[s.scene,s.focus]
  if(op==='undo')return {back:s.back.slice(0,-1),forward:[...s.forward,last]}
  if(op==='redo')return {forward:s.forward.slice(0,-1),back:[...s.back,last]}
  return changed?{back:[...s.back,last],forward:[]}:{}
}
export function control(s,op){
  if(op==='undo'&&s.pending)return {...s,current:undefined,pending:null}
  const [scene,focus]=direction(s,op)
  return {...s,current:undefined,...stacks(s,op,true),scene,focus,pending:null,last:op+'.'}
}
export function parseProgram(program){
  const calls=[]
  for(const tok of program.trim().split(/\s+/)){
    if(tok[0]==='@'){
      check(tok==='@t'+(calls.length+1),'Unexpected call ID')
      calls.push({args:Object.create(null)})
    }else{
      const current=calls.at(-1)
      check(current,'Expected SOP calls')
      if(!current.type){
        check(/^tool\.[a-z-]+$/.test(tok),'Invalid tool type')
        current.type=tok
      }else{
        const parts=/^([a-z]+)=\$([A-Za-z0-9_.-]+)$/.exec(tok)
        check(parts&&!Object.hasOwn(current.args,parts[1]),'Invalid or repeated argument')
        current.args[parts[1]]=parts[2]
      }
    }
  }
  check(calls.length&&calls.at(-1).type,'Incomplete program')
  return calls
}
export function begin(c,parse,s,sentences,provided=[]){
  checkMenu(c)
  const parent=openState(c,s)
  let graph=parent
  s={...s,...readState(c,graph)}
  const state=context(c,s),inputs=[...perception(c,sentences,s.index),...provided]
  // The words of the message in order, and the nodes it names itself.
  const said=sentences.flatMap(rows=>(rows.sourceOrder??[]).flatMap(p=>String(p.value).split(' ')))
  const register={mentions:s.mentions??[],named:mentioned(s.scene.objects.filter(o=>o.kind==='node'),said),groups:s.namedGroups}
  for(const w of provided)check(['vm.value','draw.selection'].includes(w.type)&&get(w,'source')==='user',
    'Controls can only supply current literal values and selections')
  const mem=new Map(),calls=[],events=[]
  for(const w of [...c.public,...state,...inputs]){
    check(!mem.has(w.id),'Duplicate input wire')
    mem.set(w.id,w)
  }
  check(mem.size<c.workingWires,'Input exceeds working memory')
  checkLinks(state,mem)
  checkLinks(inputs,mem)
  // Extend only a declared menu. No number may arrive from UI arguments.
  const quantity=c.quantity?.prepare(inputs)
  if(quantity){
    for(const w of quantity.added){
      check(w.type==='vm.num'&&!mem.has(w.id),'Invalid number pointer')
      inputs.push(w)
      mem.set(w.id,w)
    }
    check(mem.size<c.workingWires,'Input exceeds working memory')
    // prepare() validates the extension schema. Verify live membership too.
    for(const w of quantity.added)check(quantity.accepts('tool.draw-node','name',w,mem),'Unbound quantity')
  }
  const relation=c.relation?.prepare(inputs,sentences)
  if(relation){
    check(!quantity,'Incompatible argument extensions')
    for(const w of relation.added){
      check(w.type==='vm.new-end'&&!mem.has(w.id),'Invalid endpoint pointer')
      inputs.push(w)
      mem.set(w.id,w)
    }
    check(mem.size<c.workingWires,'Input exceeds working memory')
    for(const w of relation.added)
      check(relation.accepts('tool.draw-arrow','from',w,mem),'Unbound endpoint')
  }
  const evidence=new Set(inputs.map(w=>w.id))
  const scope=c.connectHints||c.endpointHints||c.targetHints||c.segmentValues||c.parameterRules&&Object.values(c.parameterRules).some(Boolean)?
    requestScope(sentences,c.segmentValues):undefined
  if(scope&&sentences.preceding)scope.preceding=sentences.preceding
  // The nodes that earlier parts of this message spoke of, those deleted since among them.
  if(scope&&s.namedGroups)scope.spoken=s.namedGroups.slice(1).flat()
  const parameterLog=scope?.notes??(quantity||relation?[]:undefined)
  let {scene,focus,pending,names}=s
  // Kept by the virtual machine beside the register of the conversation, outside the drawing: whether drawing from
  // the discussion is off, which node is the speaker and which subject a sketch drew last. An undo leaves it.
  let story=s.story??{}
  let world=s.world??emptyWorld()
  let d=0,revision='rev',matches=[],response='',history='',reply='',svg=''
  const id=()=>'d'+(++d)
  const put=w=>{
    check(!mem.has(w.id)&&mem.size<c.workingWires,'Invalid wire identity or board too large')
    events.push(w)
    mem.set(w.id,w)
    return w
  }
  const add=(type,...slots)=>put(wire(id(),'draw.'+type,...slots))
  const item=k=>lookup(scene,k)
  function unpack(key){
    const w=mem.get(key)
    if(w.type==='draw.selection')return all(w,'member')
    if(w.type==='draw.issue')return get(w,'field')
    if(w.type==='vm.value')return get(w,'text')
    return get(w,'id')
  }
  const call=(type,args)=>{
    const w=wire('t'+(calls.length+1),type,...Object.entries(args).map(([k,v])=>ref(k,v)))
    put(w)
    calls.push(w)
    return w.id
  }
  function performStep({type,args}){
    c.tools?.check(type)
    const previous={scene,focus,pending,world,names}
    const i=c.ops.indexOf(type)
    check(i>0&&calls.length<c.limit,'Unknown tool or too many calls')
    check(same(Object.keys(args).sort(),[...c.slots[i]].sort()),'Wrong arguments')
    const counted=quantity?.accepts(type,'name',mem.get(args.name),mem)
    const linked=relation&&type==='tool.draw-arrow'&&
      (mem.get(args.from)?.type!=='draw.node'||mem.get(args.to)?.type!=='draw.node')
    const a=Object.create(null)
    for(const [k,v] of Object.entries(args)){
      const w=mem.get(v),target=c.types[i][k]
      check(w&&(w.type===target||target==='draw.object'&&object(w)||
        counted&&k==='name'||
        linked&&relation.accepts(type,k,w,mem)||
        c.endpointHints&&endpointValue(type,k,w,evidence,mem)||
        c.targetHints&&targetValue(type,k,w,evidence,mem)||
        c.setTargets&&selectionValue(type,k,w,c.setTargets)),'Missing or incompatible reference '+v)
      if(k==='distance')check(evidence.has(v),'Distance needs explicit evidence')
      if(object(w))item(v)
      if(w.type==='draw.revision')check(v===revision,'Stale revision')
      if(w.type==='channel.turn')check(v==='user','Wrong turn')
      if(!linked&&k!=='revision'&&!(counted&&k==='name'))a[k]=unpack(v)
    }
    // A slot that the contract opens to a set has received one. The loop over its members is the machine's
    // (sets.mjs): the tool is handed it and edits one member at a time, by its rules for one.
    const setSlot=Object.keys(args).find(k=>mem.get(args[k]).type===setClass&&c.types[i][k]!==setClass)
    const row=setSlot?{slot:setSlot,members:a[setSlot],each:one=>over(a[setSlot],one,parameterLog)}:undefined
    const from=events.length
    const by=call(type,args)
    const op=type.slice(type.indexOf('-')+1)
    function answer(text,status='answer'){
      check(text,'Empty response')
      response=text
      return put(wire(id(),'vm.result',ref('by',by),atom('status',status),str('text',text)))
    }
    if(linked){
      const result=relation.apply({by,mem,scene,focus,pending,history,put})
      ;({scene,focus,pending,revision,matches,response}=result)
      parameterLog.push(result.receipt)
    }else if(counted){
      const result=quantity.apply({by,mem,scene,history,put})
      ;({scene,focus,pending,revision,matches,response}=result)
      parameterLog.push({...result.receipt,rule:'quantity',decision:'hint',overrode:false,
        confidence:'none',hint:{...args},resolved:{count:result.receipt.proof.quantity},
        reason:'typed current cardinal selected by policy',used:[],consumed:[],skipped:[]})
    }else if(c.dialogue?.includes(type)){
      const associations=s.associations?.map(w=>[get(graph.get(get(w,'subject')),'key'),get(graph.get(get(w,'parent')),'key'),get(w,'role')])
      const updated=perform({book:c.book,op,args,mem,evidence,id,put,answer,index:s.index,associations},world,names)
      world=updated.world
      names=updated.names
    }else if(op==='reply'){
      reply=c.catalogReply({c,mem,args,s,parse,put,answer,sentences,story,remember:next=>{story=next}})
    }else{
      ;({scene,focus,pending,revision,matches,history,response,svg,story}=draw(
        {c,s,op,args,a,by,id,add,put,mem,evidence,same,scope,register,row},
        {scene,focus,pending,revision,matches,history,response,svg,story}))
    }
    const changedDocument=scene!==previous.scene||focus!==previous.focus||pending!==previous.pending
    const changedMemory=world!==previous.world||names!==previous.names
    const results=events.slice(from)
    const writes=[...(changedDocument?['document']:[]),...(changedMemory?['memory']:[])]
    if(linked)relation.check(results,mem,writes)
    else if(counted)quantity.check(results,mem,writes)
    else checkEffect(results,mem,writes,c.endpointHints,c.targetHints,c.setTargets)
    if(changedDocument){
      if(previous.scene!==scene)verifyEdits(c,previous.scene,scene,results,revision)
      graph=changeState(c,graph,'document',{scene,focus,pending})
      ;({scene,focus,pending}=readState(c,graph))
    }
    if(changedMemory){
      graph=changeState(c,graph,'memory',{world,names})
      const state=readState(c,graph)
      world=state.world??emptyWorld()
      names=state.names
    }
    return results
  }
  function performPreview(revisionID){
    check(revisionID===revision,'Stale revision')
    const by=call('tool.draw-render',{revision})
    svg=render(c,scene)
    add('svg',ref('by',by),ref('revision',revision),str('digest',digest(svg)))
  }
  function performVerify(key){
    const image=events.at(-1)
    check(image?.id===key&&image.type==='draw.svg'&&get(image,'revision')===revision&&get(image,'digest')===digest(svg),'Stale SVG')
    verifyImage(c,scene,svg)
    const by=call('tool.draw-check',{image:image.id})
    add('outcome',ref('by',by),ref('revision',revision),atom('status','valid'))
    if(!response)response='SVG ready.'
  }
  function performFinish(){
    check(calls.length,'Empty plan')
    const requested=calls.slice()
    const changed=revision!=='rev',exporting=calls.at(-1).type==='tool.draw-export'
    if((changed||exporting)&&calls.at(-1).type!=='tool.draw-check'){
      if(!exporting)preview(revision)
      verify(events.at(-1).id)
    }
    const lastWire=events.at(-1)
    check(response&&get(lastWire,'by')===calls.at(-1).id,'Unfinished program')
    if(c.discussionFocus&&!changed&&!pending){
      // Defer this declared read effect until all calls are known. No version
      // change or undo entry is justified by a question about one node.
      const topic=discussedNode(scene,requested,events)
      if(topic&&topic.id!==focus){
        checkEffect([topic.call,topic.result],mem,['document'])
        focus=topic.id
        graph=changeState(c,graph,'document',{scene,focus,pending})
      }
    }
    if(c.conversationRegister&&!changed&&!pending){
      // A message that changes nothing and names one node of the drawing is about that node, whether or not the
      // policy looked it up. The next message can then say "it" (review of 24 December 2026, 00:29).
      const only=mentioned(scene.objects.filter(o=>o.kind==='node'),said)
      const looked=events.some(w=>w.type==='draw.outcome'&&get(w,'status')==='found')
      if(only.length===1&&!looked&&only[0]!==focus){
        focus=only[0]
        graph=changeState(c,graph,'document',{scene,focus,pending})
      }
    }
    call('tool.halt',{answer:lastWire.id})
    checkEffect(events.slice(-1),mem,['clock'])
    const last=changed?events.filter(w=>w.type==='draw.result'&&get(w,'status')==='changed').map(w=>get(w,'text')).join(' '):s.last
    // The register of the conversation: what this message named or worked on, for the next message to point at.
    const worked=events.filter(w=>w.type==='draw.outcome'&&get(w,'status')==='found'||w.type==='draw.result'&&get(w,'status')==='changed').flatMap(w=>all(w,'object'))
    // "Create four nodes" makes four with one call, whose result tells one of them: all four are what "them" means next.
    // What a step back brings to the drawing again was not made by this message.
    const back=events.some(w=>w.type==='tool.draw-undo'||w.type==='tool.draw-redo')
    const made=back?[]:scene.objects.filter(o=>o.kind==='node'&&!s.scene.objects.some(q=>q.id===o.id)).map(o=>o.id)
    // A message that names nothing, a thanks or a remark, leaves the register as it was.
    const fresh=mentioned(scene.objects.filter(o=>o.kind==='node'),said,[...made,...worked])
    const mentions=fresh.length?fresh:(s.mentions??[]).filter(k=>scene.objects.some(o=>o.id===k))
    const session={...s,...stacks(s,history,changed),scene,focus,pending,names,last,mentions,index:s.index+2}
    // For the later parts of the same message (installCircuits): what this part spoke of, as one group.
    if(s.namedGroups){
      const nodes=new Set([...s.scene.objects,...scene.objects].filter(o=>o.kind==='node').map(o=>o.id))
      const group=[...new Set([...register.named,...fresh,...worked])].filter(id=>nodes.has(id))
      session.namedGroups=group.length?[...s.namedGroups,group]:s.namedGroups
    }
    if(Object.keys(story).length)session.story=story
    session.current=graph.replace('clock',[clock(session)])
    session.world=world
    return {session,requested,calls,events,changed,response,reply,svg}
  }
  // On a failed call, discard its unpublished wires and invalidate this transaction.
  // A caller can start another one on the same immutable parent.
  let aborted=false,finished=false
  const guarded=(fn,host=false)=>(...args)=>{
    check(!aborted&&!finished,'Transaction has ended')
    const n=events.length,m=calls.length
    try{
      const result=fn(...args)
      if(host)checkEffect(events.slice(n),mem)
      if(fn===performFinish)finished=true
      return result
    }catch(error){
      aborted=true
      graph=parent
      for(const w of events.splice(n))mem.delete(w.id)
      calls.length=m
      throw error
    }
  }
  const step=guarded(performStep),preview=guarded(performPreview,true),verify=guarded(performVerify,true),finish=guarded(performFinish)
  // The joint policy can isolate one failed provider call. The graph and
  // scene are persistent values. Restore only unpublished state from this step.
  function savepoint(){
    check(!finished&&!aborted,'Transaction has ended')
    const old={graph,scene,focus,pending,names,world,d,revision,matches,response,history,reply,svg,story}
    const prior=parameterLog?.length,lookups=scope?.references.length
    const n=events.length,m=calls.length
    return ()=>{
      check(!finished,'Transaction has ended')
      for(const w of events.splice(n))mem.delete(w.id)
      calls.length=m
      if(parameterLog)parameterLog.length=prior
      if(scope)scope.references.length=lookups
      ;({graph,scene,focus,pending,names,world,d,revision,matches,response,history,reply,svg,story}=old)
      aborted=false
    }
  }
  return {state,inputs,step,finish,events,calls,preview,verify,parameterLog,...c.partialResults?{savepoint}:{},get circuit(){return graph},
    get projection(){check(!aborted,'Transaction has ended');return {scene,focus,pending,names,world,revision,response,reply,svg}}}
}
export const program=calls=>calls.map(serialize).join('\n')
