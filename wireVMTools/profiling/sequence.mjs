// The public menu grows at its tail. Previous operation indices remain stable.
// Only the selected VSS policy chooses an operation, pointer or STOP.
import {connect,connectionProfile,connectionHost} from '../diagram/connection-menu.mjs'
import {extensions,extensionProfile,extensionHost} from '../diagram/extension-menu.mjs'
import {endpointProfile,endpointMenu,endpointDigest} from '../diagram/endpoint-menu.mjs'
import {targetProfile,targetMenu,targetDigest} from '../diagram/target-menu.mjs'
import {selectionProfile,selectionMenu,selectionDigest} from '../diagram/selection-menu.mjs'
import {derived,interviewTools} from './interview.mjs'
import {answerScores} from './scores.mjs'
import {compileMenu,argumentWidth} from '../common/policy-contract.mjs'
import {compileState,validateWire} from '../common/sop-world-instance.mjs'
import {get,wire,str,ref,atom,reading,turn} from '../common/wires.mjs'
import {clock,openState} from '../common/state.mjs'
import {parse} from '../common/parser.mjs'

export const version='interview-sequence-v2'
const require=(ok,reason)=>{if(!ok)throw Error(reason)}
async function digest(data){
  const bytes=new TextEncoder().encode(JSON.stringify(data))
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
}

function publicMenu(lib,tools,settings){
  const prior=lib.config
  const extra=parse(settings.context).filter(w=>w.type==='core.type').map(w=>w.attrs.of[0])
  const context=compileState([settings.state,settings.context],{context:extra})
  const profile={fields:{...lib.profile.fields,...tools.schema.fields,...context.fields},
    bases:{...lib.profile.bases,...tools.schema.bases,...context.bases}}
  // A previous source can be audited but cannot be pointed to as new evidence.
  const observe='tool.profile-observe'
  const fields=profile.fields[observe]
  profile.fields[observe]={...fields,source:{...fields.source,to:['profile.live-source']}}
  const constants=[...prior.public,...tools.initial]
  require(new Set(constants.map(w=>w.id)).size===constants.length,'Conflicting public constants')
  const classes=[...new Set([...prior.classes,...tools.schema.scopes.state,...extra])]
  const ops=[...prior.ops.slice(1),...tools.operations]
  if(lib.profile.fields[connect])ops.push(connect)
  // The tools of version 8 of execution come last, in their fixed order.
  for(const op of extensions)if(lib.profile.fields[op])ops.push(op)
  const config=compileMenu({...prior,classes,public:constants},ops,profile)
  require(argumentWidth(prior)===argumentWidth(config),'Incompatible argument table')
  return {config,profile}
}

function questionReadings(runtime,settings){
  const questions=new Map()
  for(const {id,prompt,syntax} of settings.questions.readings){
    require(!questions.has(id)&&syntax&&settings.bank.some(a=>a.id===id&&a.question===prompt),'Invalid question reading')
    questions.set(id,{prompt,syntax:syntax.split(' || ').map(s=>reading(runtime.parse,s))})
  }
  require(questions.size===settings.bank.length,'Incomplete question readings')
  return (world,q)=>{
    const id=get(world.get(get(q,'axis')),'key')
    const entry=questions.get(id)
    require(entry?.prompt===get(q,'prompt'),'Unrecognised question')
    return entry.syntax.flatMap((group,i)=>{
      const [utterance,...rows]=turn(group,get(q,'turn'),'assistant')
      const scoped=k=>q.id+'.'+i+'.'+k
      return [...[utterance,...rows].map(w=>wire(scoped(w.id),w.type,
        ...w.slots.map(([k,t,v])=>t==='ref'?ref(k,scoped(v)):[k,t,v]))),
        wire(scoped('open'),'profile.open-reading',ref('question',q.id),ref('utterance',scoped(utterance.id)))]
    })
  }
}

// History is an immutable series of whole exchanges. IDs are local to each
// reading, so qualify references before exposing two readings in the same turn.
function previousReply(inputs,index){
  const scoped=k=>'past.'+index+'.'+k
  return inputs.filter(w=>w.id==='user'||w.type.startsWith('syntax.')).map(w=>
    wire(scoped(w.id),w.type,...w.slots.map(([k,t,v])=>t==='ref'?ref(k,scoped(v)):[k,t,v])))
}

export async function interviewPolicy(runtime,settings,{available=settings.bank,conversation=true,positions=runtime.lib.config.positions,windowSize=positions}={}){
  const {tools:registry}=runtime
  let host=runtime.host.connectHints?connectionHost(runtime.host):runtime.host
  let lib=host.connectHints?{...runtime.lib,profile:connectionProfile(runtime.lib.profile)}:runtime.lib
  if(host.extensions){
    host=extensionHost(host)
    lib={...lib,profile:extensionProfile(lib.profile)}
  }
  require(!runtime.decorate&&lib.config.ops.length===67,'Expected original typed editor')
  const tools=interviewTools(settings,available)
  let {config,profile}=publicMenu(lib,tools,settings)
  if(host.endpointHints){
    require(!host.connectHints,'Select only one endpoint contract')
    config=endpointMenu(config)
    profile=endpointProfile(profile)
    lib={...lib,profile:endpointProfile(lib.profile)}
  }
  if(host.targetHints){
    require(!host.connectHints&&!host.endpointHints,'Select one reference contract')
    config=targetMenu(config)
    profile=targetProfile(profile)
    lib={...lib,profile:targetProfile(lib.profile)}
  }
  // Version 13 of execution: a row of nodes may be the target of three edits.
  if(host.setTargets){
    config=selectionMenu(config,host.setTargets)
    profile=selectionProfile(profile,host.setTargets)
    lib={...lib,profile:selectionProfile(lib.profile,host.setTargets)}
  }
  const questions=questionReadings(runtime,settings)
  const catalog=new Set(config.public.map(w=>w.id))
  // At least a call wire and a decision are added per step. The visible window
  // bounds this loop even if a policy never chooses STOP.
  require(Number.isSafeInteger(positions)&&positions>0,'Invalid position count')
  require(Number.isSafeInteger(windowSize)&&windowSize>=1&&windowSize<=positions,'Invalid context size')
  config.positions=positions
  config.limit=positions
  config.workingWires=Math.max(host.workingWires,positions+catalog.size)
  const contract={version,conversation,base:lib.config.dataset,ops:config.ops,slots:config.slots,
    public:config.public,classes:config.classes,domain:config.domain,positions,workingWires:config.workingWires,
    limit:config.limit,state:settings.state,context:settings.context,questions:settings.questions}
  if(host.endpointHints)Object.assign(contract,{endpointDigest,currentSlots:config.currentSlots})
  if(host.targetHints)Object.assign(contract,{targetDigest,currentSlots:config.currentSlots})
  if(host.setTargets)Object.assign(contract,{selectionDigest:selectionDigest(host.setTargets)})
  config.dataset=await digest(contract)
  const active={...host,limit:config.limit,workingWires:config.workingWires,positions}
  const owner=t=>tools.operations.includes(t)?'profiling':registry.owner(t)
  const check=t=>{if(!tools.operations.includes(t))registry.check(t)}
  function decorate(base,state){
    const index=state.index/2+1
    const world=state.interview??tools.initial
    // One turn of the interview a message. Where the message is run in parts, a later part is shown the interview
    // as it stood when the message began, which is what the visitor had seen when writing it; the tool gives a
    // question closed again, or asked again, what the earlier part made (interview.mjs).
    const since=state.messageIndex===undefined?index:state.messageIndex/2+1
    const later=w=>since<index&&+get(w,'turn')>=since
    // The scores that the tool added on its own are in the profile and are not shown: no fit has seen them. Until
    // 26 December they were, from the next message on: after four messages of a story the policy had 18 scores before
    // it, 5 of them its own, and answered "Arrange everything as a sunflower." with one more.
    const current=[...world].filter(w=>!catalog.has(w.id)&&!later(w)&&!derived(w))
    const syntax=base.inputs.filter(w=>w.type.startsWith('syntax.'))
    const sources=syntax.map(w=>wire('source.'+index+'.'+w.id,'profile.source',atom('turn',index),str('wire',w.id)))
    const live=sources.map(w=>wire(w.id,'profile.live-source',...w.slots,ref('syntax',get(w,'wire'))))
    const open=world.select('profile.question').filter(q=>!later(q)&&!world.select('profile.answer',{question:q.id}).some(w=>!later(w)))
    const now=conversation?open.flatMap(q=>questions(world,q)):[]
    const past=state.interviewHistory??[]
    const shown=past.filter(group=>!(since<index&&group.some(w=>w.id.startsWith('past.')&&+w.id.split('.')[1]>=since)))
    const blocks=[]
    let remaining=windowSize-1-base.state.length-base.inputs.length-base.markers.length-current.length-now.length-live.length
    if(windowSize<positions&&remaining<0)throw Error('Current state and input exceed the selected context size.')
    if(conversation)for(let i=shown.length-1;i>=0;i--){
      if(shown[i].length>remaining)break
      blocks.unshift(shown[i])
      remaining-=shown[i].length
    }
    const extra=[...current,...blocks.flat(),...now,...live]
    const mem=new Map([...config.public,...base.state,...base.inputs,...base.markers,...extra].map(w=>[w.id,w]))
    for(const row of extra)validateWire(profile,row,mem)
    const tx=tools.transaction(world,index,sources,since)
    const published=[],renamed=new Map()
    let count=0,baseUsed=false,ended=false
    function capacity(){
      require(mem.size<=config.workingWires,'Working memory exceeded')
      require(mem.size-catalog.size+count+1<=windowSize,'Position budget exceeded')
    }
    function publish(w){
      require(!mem.has(w.id),'Duplicate output '+w.id)
      mem.set(w.id,w)
      published.push(w)
    }
    async function step(item){
      require(!ended,'Transaction closed')
      const call=wire('t'+(++count),item.type,...Object.entries(item.args).map(([k,v])=>ref(k,v)))
      try{
        publish(call)
        if(tools.operations.includes(item.type)){
          validateWire(profile,call,mem)
          for(const w of tx.step(item)){
            if(w.type==='profile.source')continue
            publish(w)
            if(conversation&&w.type==='profile.question')for(const r of questions(world,w))publish(r)
          }
        }else{
          const offset=base.published.length
          await base.step(item)
          baseUsed=true
          const [original,...results]=base.published.slice(offset)
          require(original.type===item.type,'Missing editor call')
          renamed.set(original.id,call.id)
          for(const w of results)publish(wire(w.id,w.type,...w.slots.map(([k,t,v])=>
            t==='ref'&&renamed.has(v)?ref(k,renamed.get(v)):[k,t,v])))
        }
        capacity()
      }catch(error){ended=true;throw error}
    }
    function savepoint(){
      require(!ended,'Transaction closed')
      const undo=base.savepoint(),undoInterview=tx.savepoint()
      const start=published.length,n=count,hadBase=baseUsed,aliases=new Map(renamed)
      return ()=>{
        undo()
        undoInterview()
        for(const w of published.splice(start))mem.delete(w.id)
        renamed.clear()
        for(const [k,v] of aliases)renamed.set(k,v)
        count=n
        baseUsed=hadBase
        ended=false
      }
    }
    function reject(row){
      require(!ended&&row.type==='host.rejection'&&row.id==='t'+(count+1),'Invalid rejection')
      count++
      publish(row)
      capacity()
    }
    function finish(){
      require(!ended&&count,'Empty or closed transaction')
      ended=true
      // For the demo, where the release names them (owner, 24 December): an answer that the policy scored moves more
      // dimensions. Up to two that the words of the answer support, by the terms of the release. And for each
      // dimension the policy scored off the middle, up to two that go with it in the profiles of the training
      // visitors, more weakly and on the side the correlation gives. They are added when the policy has stopped,
      // and it is not shown them later either; they are the tool's scores, not the policy's.
      const own=published.filter(w=>w.type==='profile.observation'&&get(w,'basis')==='inferred')
      // An answer that the policy took as given without scoring it, a sentence of a story about the teller, moves
      // the dimensions that its words support all the same (owner, 24 December, 20:40: the profile was not
      // filled any more while a story was told).
      const taken=published.some(w=>w.type==='profile.answer'&&get(w,'status')==='status.answered')
      if((own.length||taken)&&(settings.terms||settings.links)){
        const used=new Set(published.filter(w=>w.type==='profile.observation').map(w=>get(w,'axis'))),bank=new Set(available.map(a=>a.id))
        const more=(axis,score)=>{
          if(used.has('axis.'+axis)||!bank.has(axis))return false
          used.add('axis.'+axis)
          tx.step({type:'tool.profile-infer',args:{axis:'axis.'+axis,score:'score.'+score},byTool:true})
          return true
        }
        if(settings.terms){
          let added=0
          for(const {axis,score} of answerScores(syntax,settings.terms,available))if(added<2&&more(axis,score))added++
        }
        for(const w of settings.links?own:[]){
          const side=Math.sign(Number(get(world.get(get(w,'score')),'value'))-3)
          if(side)for(const [other,r] of settings.links.links[get(world.get(get(w,'axis')),'key')]??[])more(other,side*Math.sign(r)>0?4:2)
        }
      }
      const result=baseUsed?base.finish():{session:{...state,index:state.index+2},changed:false}
      if(!baseUsed)result.session.current=openState(active,state).replace('clock',[clock(result.session)])
      const profileState=tx.finish()
      const reply=previousReply(base.inputs,index)
      const answer=profileState.added.find(w=>w.type==='profile.answer')
      const group=[...reply]
      if(answer){
        const q=world.get(get(answer,'question'))
        group.unshift(...questions(world,q))
        group.push(wire('exchange.'+index,'profile.exchange',ref('answer',answer.id),ref('reply',reply[0].id)))
      }
      const session={...result.session,interview:profileState.world,interviewView:tools.snapshot(profileState.world),
        interviewHistory:[...past,group]}
      return {...result,session,interviewQuestion:profileState.question,
        response:[result.response,profileState.question].filter(Boolean).join('\n')}
    }
    return {...base,markers:[...base.markers,...extra],openReadingCount:now.length,historyParts:{current,now,live},published,step,finish,
      ...active.partialResults?{savepoint,reject}:{}}
  }
  return {...runtime,conversation,host:active,lib:{...lib,config},tools:{...registry,owner,check},decorate,interview:tools}
}
