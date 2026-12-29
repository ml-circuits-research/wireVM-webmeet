// Transactional tool executor. Never expose the proposed calls or their results to an earlier decision.
import {wire,str,atom,ref,get,all,object,perception,serialize} from './wires.mjs'
import {lookup,requireThat as check} from '../diagram/scene.mjs'
import {render,verifyImage} from '../diagram/svg.mjs'
import {emptyWorld,perform} from '../profiling/facts.mjs'
import {checkEffect,checkMenu,checkLinks} from './tool-contract.mjs'
import {direction,draw,digest,discussedNode} from '../diagram/draw.mjs'
import {selectionValue} from '../diagram/selection-menu.mjs'
import {over,setClass} from './sets.mjs'
import {requestScope} from '../diagram/parameters/index.mjs'
import {getCachedWorkingMemory} from './working-memory/index.mjs'
// Records can come back from a snapshot with another field order. Arrays stay ordered.
const same=(a,b)=>a===b||Boolean(a&&b&&typeof a==='object'&&typeof b==='object'&&
  Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&
  Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k])))
import {handle,view,question,activeMemory,bar,clock,openState,changeState,readState} from './state.mjs'
import {mentioned,repeatedFocus} from './register.mjs'
export function context(c,s){
  const state=[wire('rev','draw.revision',atom('number',s.scene.revision))]
  for(const o of s.scene.objects)state.push(handle(o),view(c,'view.'+o.id,o,'rev'))
  if(s.focus)state.push(wire('focus','draw.focus',ref('object',s.focus)))
  const lastNote=c.conversationRegister&&s.knowledgeFocus?.turn===s.index-2&&s.knowledgeFocus.source
    ?(s.last?s.last+' ':'')+'['+s.knowledgeFocus.source.slice(10)+':'+(s.knowledgeFocus.field?s.knowledgeFocus.field.slice(3):'none')+']'
    :s.last
  state.push(wire('history','draw.history',atom('undo',s.back.length),atom('redo',s.forward.length),str('last',lastNote)))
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
function pruneSketch(story,scene){
  if(!story)return story
  const ids=new Set(scene.objects.filter(o=>o.kind==='node').map(o=>o.id))
  const sketchIds=Array.isArray(story.sketchIds)?story.sketchIds.filter(k=>ids.has(k)):undefined
  const speaker=story.speaker&&ids.has(story.speaker)&&(!sketchIds||sketchIds.includes(story.speaker))?story.speaker:undefined
  const last=story.last&&ids.has(story.last)?story.last:undefined
  const next={...story}
  if(sketchIds)next.sketchIds=sketchIds
  if(speaker)next.speaker=speaker;else delete next.speaker
  if(last)next.last=last;else delete next.last
  return next
}
export function control(s,op){
  if(op==='undo'&&s.pending)return {...s,current:undefined,pending:null}
  const [scene,focus]=direction(s,op)
  const next={...s,current:undefined,...stacks(s,op,true),scene,focus,pending:null,last:op+'.'}
  delete next.lastSet
  delete next.lastEdit
  if(s.story)next.story=pruneSketch(s.story,scene)
  return next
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
  const rawState=s
  checkMenu(c)
  const parent=openState(c,s)
  let graph=parent
  s={...s,...readState(c,graph)}
  const state=context(c,s),inputs=[...perception(c,sentences,s.index,s.lastEdit),...provided]
  // The words of the message in order, and the nodes it names itself.
  const said=sentences.flatMap(rows=>(rows.sourceOrder??[]).flatMap(p=>String(p.value).split(' ')))
  const register={mentions:s.mentions??[],recent:s.recentMentions??s.mentions??[],named:mentioned(s.scene.objects.filter(o=>o.kind==='node'),said),groups:s.namedGroups,...(c.conversationRegister&&s.lastSet?{lastSet:s.lastSet}:{}),...(c.conversationRegister&&s.lastEdit?{lastEdit:s.lastEdit}:{})}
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
  const evidence=new Set(inputs.map(w=>w.id))
  const scope=c.parameterRules&&Object.values(c.parameterRules).some(Boolean)?requestScope(sentences):undefined
  let cachedWm=c.groundedContext===true?getCachedWorkingMemory(rawState,sentences):null
  if(scope&&cachedWm){scope.workingMemory=cachedWm;scope.inferred=cachedWm}
  // The nodes that earlier parts of this message spoke of, those deleted since among them.
  if(scope&&s.namedGroups)scope.spoken=s.namedGroups.slice(1).flat()
  if(scope&&c.conversationRegister&&s.lastSet)scope.lastSet=s.lastSet
  if(scope&&c.conversationRegister&&s.lastEdit)scope.lastEdit=s.lastEdit
  if(scope&&c.conversationRegister&&s.focus&&Array.isArray(s.mentions)&&s.mentions.length===1&&s.mentions[0]===s.focus){
    const focused=s.scene.objects.find(o=>o.id===s.focus&&o.kind==='node')
    const nodeCount=s.scene.objects.filter(o=>o.kind==='node').length
    if(focused&&(nodeCount>=2||(nodeCount>=1&&(s.scene.bars?.length??0)>=1)))scope.singleFocusNode=focused
  }
  const parameterLog=scope?.notes
  let {scene,focus,pending,names}=s
  let lastSet=c.conversationRegister?s.lastSet:undefined
  let lastEdit=undefined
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
    const cleanArgs=Object.fromEntries(Object.entries(args).filter(([,v])=>v!==undefined))
    const omitGroundedBarAmount=type==='tool.draw-bar'&&c.groundedContext===true&&cleanArgs.amount===undefined&&cleanArgs.label!==undefined&&Object.keys(cleanArgs).length===1
    check(omitGroundedBarAmount||same(Object.keys(cleanArgs).sort(),[...c.slots[i]].sort()),'Wrong arguments')
    const a=Object.create(null)
    for(const [k,v] of Object.entries(cleanArgs)){
      const w=mem.get(v),target=c.types[i][k]
      check(w&&(w.type===target||target==='draw.object'&&object(w)||
        (type==='tool.draw-bar'&&k==='amount'&&c.groundedContext===true&&w.type==='inferred.summary')||
        c.setTargets&&selectionValue(type,k,w)),'Missing or incompatible reference '+v)
      if(k==='distance')check(evidence.has(v),'Distance needs explicit evidence')
      if(object(w))item(v)
      if(w.type==='draw.revision')check(v===revision,'Stale revision')
      if(w.type==='channel.turn')check(v==='user','Wrong turn')
      if(k!=='revision')a[k]=unpack(v)
    }
    // A slot that the contract opens to a set has received one. The loop over its members is the machine's
    // (sets.mjs): the tool is handed it and edits one member at a time, by its rules for one.
    const setSlot=Object.keys(cleanArgs).find(k=>mem.get(cleanArgs[k]).type===setClass&&c.types[i][k]!==setClass)
    const row=setSlot?{slot:setSlot,members:a[setSlot],each:one=>over(a[setSlot],one,parameterLog)}:undefined
    const from=events.length
    const by=call(type,cleanArgs)
    const op=type.slice(type.indexOf('-')+1)
    function answer(text,status='answer'){
      check(text,'Empty response')
      response=text
      return put(wire(id(),'vm.result',ref('by',by),atom('status',status),str('text',text)))
    }
    if(c.dialogue?.includes(type)){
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
    checkEffect(results,mem,writes,c.setTargets)
    if(changedDocument){
      if(previous.scene!==scene){
        verifyEdits(c,previous.scene,scene,results,revision)
        if(c.conversationRegister){
          if(op==='set'){
            const setKeys=['colour','background','shape','size','style']
            let found
            for(const o of scene.objects){
              const prev=previous.scene.objects.find(q=>q.id===o.id)
              if(!prev)continue
              const changed=setKeys.find(k=>o[k]!==prev[k]&&o[k]!==''&&o[k]!==undefined)
              if(changed){found={property:changed,value:String(o[changed]).toLowerCase()};break}
            }
            lastSet=found
            lastEdit=found?{op:'set',property:found.property,value:found.value}:null
            if(scope){if(found)scope.lastSet=found;else delete scope.lastSet}
          }else if((op==='delete'||op==='remove')&&previous.scene.objects.some(q=>q.kind==='node'&&!scene.objects.some(o=>o.id===q.id))){
            lastSet=undefined
            lastEdit={op:'delete'}
            if(scope)delete scope.lastSet
          }else if(op==='scale'){
            lastSet=undefined
            lastEdit={op:'scale',...(a.direction?{value:String(a.direction).toLowerCase()}:{})}
            if(scope)delete scope.lastSet
          }else{
            lastSet=undefined
            lastEdit=null
            if(scope)delete scope.lastSet
          }
        }
      }
      if(c.conversationRegister&&(op==='undo'||op==='redo'||op==='clear'||op==='reset')){lastSet=undefined;lastEdit=null;if(scope){delete scope.lastSet;delete scope.lastEdit}}
      if(op==='undo'||op==='redo'||op==='reset'||op==='clear')story=pruneSketch(story,scene)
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
    if(!response)response='Your drawing is ready as an SVG file.'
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
      // Likewise, when two nodes are named and one is singled out by repetition as the last mention
      // ("Pantry and Patio — Patio is fine as it is."), that node becomes the focus so "the other" works next.
      const boardNodes=scene.objects.filter(o=>o.kind==='node')
      const only=mentioned(boardNodes,said)
      const looked=events.some(w=>w.type==='draw.outcome'&&get(w,'status')==='found')
      const target=!looked&&(only.length===1?only[0]:only.length===2?repeatedFocus(boardNodes,said):undefined)
      if(target&&target!==focus){
        focus=target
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
    const liveNodes=scene.objects.filter(o=>o.kind==='node'),liveIds=new Set(liveNodes.map(o=>o.id))
    const fresh=mentioned(liveNodes,said,[...made,...worked])
    const mentions=fresh.length?fresh:(s.mentions??[]).filter(k=>liveIds.has(k))
    const priorRecent=(s.recentMentions??s.mentions??[]).filter(k=>liveIds.has(k))
    const recentMentions=[...new Set([...fresh,...priorRecent])].slice(0,6)
    const session={...s,...stacks(s,history,changed),scene,focus,pending,names,last,mentions,recentMentions,index:s.index+2}
    if(lastSet)session.lastSet=lastSet
    else delete session.lastSet
    if(changed&&lastEdit)session.lastEdit=lastEdit
    else delete session.lastEdit
    // For the later parts of the same message (installCircuits): what this part spoke of, as one group.
    if(s.namedGroups){
      const nodes=new Set([...s.scene.objects,...scene.objects].filter(o=>o.kind==='node').map(o=>o.id))
      const group=[...new Set([...register.named,...fresh,...worked])].filter(id=>nodes.has(id))
      session.namedGroups=group.length?[...s.namedGroups,group]:s.namedGroups
    }
    if(Object.keys(story).length)session.story=story
    if(c.conversationRegister&&s.knowledgeFocus&&!changed)session.knowledgeFocus=s.knowledgeFocus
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
  return {state,inputs,step,finish,events,calls,preview,verify,parameterLog,attachInferred(wm){cachedWm=wm;if(scope){scope.workingMemory=wm;scope.inferred=wm}},...(cachedWm?{workingMemory:cachedWm,inferred:cachedWm}:{}),...c.partialResults?{savepoint}:{},get circuit(){return graph},
    get projection(){check(!aborted,'Transaction has ended');return {scene,focus,pending,names,world,revision,response,reply,svg}}}
}
export const program=calls=>calls.map(serialize).join('\n')
