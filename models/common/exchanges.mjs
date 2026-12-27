// The policy sees the current request, optionally the current world and/or
// earlier turns. Executor state and the selected operation prefix stay intact.
import {wire,turn,reading,ref,get} from '../../wireVMTools/common/wires.mjs'
import {activeMemory} from '../../wireVMTools/common/state.mjs'
import {evidence} from '../../wireVMTools/common/inference.mjs'
import {encodeCircuit} from './encoder.mjs'
import {numbered} from './placeholders.mjs'
import {presentedReply} from './committed-replies.mjs'

export const conditions={
  input1:{world:true,requests:false,replies:false},
  input2:{world:false,requests:true,replies:false},
  input3:{world:false,requests:true,replies:true},
  input4:{world:true,requests:true,replies:true},
  input5:{world:true,requests:true,replies:false}
}
function scoped(rows,prefix){
  const key=id=>prefix+'.'+id
  return rows.map(w=>wire(key(w.id),w.type,...w.slots.map(([k,t,v])=>t==='ref'?ref(k,key(v)):[k,t,v])))
}
function question(rows){
  const ids=new Set(rows.filter(w=>w.type==='profile.open-reading').map(w=>get(w,'utterance')))
  for(const w of rows)if(ids.has(w.id))for(const [k,t,v] of w.slots)if(k==='member'&&t==='ref')ids.add(v)
  return rows.filter(w=>ids.has(w.id))
}
export function exchangeProjection(active,condition,readReply){
  const config=active.lib.config,named=conditions[condition]
  if(!named)throw Error('Unknown conversation input')
  const decorate=active.decorate
  active.decorate=(base,state)=>{
    const tx=decorate(base,state)
    // A version of execution may say what the policy is shown: world 'rest' hides the drawing and keeps the rest.
    const view=active.host.inputView??named
    const {current,now,live}=tx.historyParts
    const opening=state.transcript?[]:question(now)
    const prior=state.transcript??(opening.length?[{request:[],reply:opening}]:[])
    const before=prior.flatMap(t=>[...view.requests?t.request:[],...view.replies?t.reply:[]])
    // Of the interview the policy is shown the question that is open and the scores. The questions answered before, and
    // which answer a score came from, stay with the tools: nearly every taught message has at most one question before
    // it. Until 27 December a story of ten messages laid seven before the policy, six of them closed, and it closed one
    // of those again, some without end, in place of drawing the sentence.
    const closed=new Set(current.filter(w=>w.type==='profile.answer').map(w=>get(w,'question')))
    const interview=current.filter(w=>w.type!=='profile.answer'&&!closed.has(w.id))
      .map(w=>w.type==='profile.observation'?wire(w.id,w.type,...w.slots.filter(([k])=>k!=='answer')):w)
    const world=[...tx.state,...interview]
    // A hidden wire keeps its place, so a tool result can still point at it, and loses its content.
    const hidden=w=>view.world===false||view.world==='rest'&&w.type.startsWith('draw.')
    const shown=world.map(w=>hidden(w)?wire(w.id,'opaque'):w),some=world.some(hidden)
    const encode=(support=[])=>{
      // Other parts of this same message may contribute a read-only SOP graph.
      // They do not become past exchanges or additional value candidates.
      const extra=support.flatMap((rows,i)=>{
        const ids=new Set(rows.map(w=>w.id))
        if(ids.size!==rows.length||rows.some(w=>!w.type.startsWith('syntax.')||
          w.slots.some(([,kind,id])=>kind==='ref'&&!ids.has(id))))throw Error('Open shared syntax graph')
        return scoped(rows,'shared.'+i)
      })
      const adapter=active.host.relation??active.host.quantity
      const now=adapter?.currentInputs(tx.inputs,live)??[...tx.inputs,...live]
      const input=[...base.markers,...before,...extra,...now]
      // Keep address positions to make every supervised pointer reachable.
      // Domain types are available only to the legal argument mask.
      const code=state=>config.words?numbered(config.words,(s,i)=>encodeCircuit(config,s,i),state,input,now,config.placeholders==='role',config.unknownWords===true,config.nominalWords)
        :encodeCircuit(config,state,input)
      const enc=code(shown)
      if(some){
        world.forEach((w,i)=>{enc.types[config.public.length+i]=Math.max(0,config.classes.indexOf(w.type))})
        // Which name of the request is which node is read from the drawing as it is, by code, never by the policy.
        enc.linkFeatures=code(world).features
      }
      enc.context={condition,world:world.length,history:before.length,
        turns:before.filter(w=>w.type==='channel.turn').map(w=>get(w,'speaker'))}
      if(extra.length)enc.context.shared=extra.length
      if(enc.features.length>config.positions)throw Error('Transcript exceeds position budget')
      const add=enc.add
      enc.add=rows=>{
        add(rows)
        if(enc.features.length>config.positions)throw Error('Plan exceeds position budget')
      }
      return enc
    }
    const finish=()=>{
      const result=tx.finish()
      const group=result.session.interviewHistory.at(-1)
      const request=group.filter(w=>w.id.startsWith('past.'))
      if(request[0]?.type!=='channel.turn')throw Error('Missing committed visitor')
      const follow=question(tx.published)
      if(!!follow.length!==!!result.interviewQuestion)throw Error('Question reading mismatch')
      const session={...result.session,transcript:[...prior,{request,reply:follow}]}
      return {...result,session}
    }
    return {...tx,finish,encode}
  }
  active.projection={encode:tx=>tx.encode()}
  active.remember=async result=>{
    if(result.error||result.cancelled)return result
    const presentation=presentedReply(result,{activeMemory,get,evidence,catalog:active.host.public})
    const {session}=result,group=session.transcript.at(-1)
    let syntax=null
    if((active.host.inputView??named).replies&&presentation.body){
      syntax=await readReply(presentation.body)
      const words=reading(active.parse,syntax)
      if(!words.length)throw Error('Empty assistant reading')
      const reply=scoped(turn(words,session.index-1,'assistant'),'past.'+session.index/2+'.assistant')
      group.reply=[...reply,...group.reply]
    }
    return {...result,presentation,replySyntax:syntax}
  }
  return active
}
