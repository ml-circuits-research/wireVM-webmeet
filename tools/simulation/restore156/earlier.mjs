// Offline restoration of signed training histories. There is no reader or
// decoder here. Gold operation and slot addresses are transcribed only for a
// transaction that can prove its exact original label and exchange hashes.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as eq} from 'node:util'
import {lines} from '../restore147/linebreaks.mjs'
import {digest,request,wireTarget,syntax,initial,start,restore} from './runtime.mjs'

const reason=(v,message)=>{if(!v)throw Error(message)}
const opening={type:'tool.profile-ask',args:{action:'action.continue'}}
function setup(env,previous){
  if(previous.settings){
    const entry=env.bank.find(q=>q.question===previous.settings.prompt)
    reason(entry,'unknown stored question')
    env.choose(undefined,[entry.id])
  }
}

export function labelled(config,enc,target,mode){
  const [,op,...ids]=target
  assert(op>=1&&op<config.ops.length)
  const type=config.ops[op]
  const entries=config.slots[op].map((slot,i)=>{
    assert(ids[i]>=0&&ids[i]<enc.handles.length-1)
    return [slot,enc.handles[ids[i]]]
  })
  // models/common/training/translate.mjs appends relation after spreading
  // the original relate slots. Keep this producer order for the old tape.
  // Identity remains fixed by the *named* slot of each original gold index.
  if(mode==='parsed'&&type==='tool.frame-link'){
    assert.deepEqual(config.slots[op],['parent','relation','role','kind'])
    entries.push(...entries.splice(1,1))
  }
  const args=Object.fromEntries(entries)
  // Preserve serialisation from the source representation. The editor and
  // knowledge arms came from parseProgram, where args precedes type.
  const call=mode==='parsed'?{args,type}:{type,args}
  reason(eq(wireTarget(config,enc,call),target),'ancestor argument identity')
  return call
}

export async function preceding(env,item,active,out,source){
  const {begin,turn,history}=item
  out.ancestor={ordinal:turn.ordinal,trace:turn.trace,source:turn.source,line:turn.line,
    changed:!eq(source,turn.source),ids:digest(begin),prior:history.map(h=>h.ordinal??null)}
  let state=begin.world?restore(active.host,begin.world):start(initial([]))
  const ids=begin.ids??(begin.bankIndex!==undefined?[env.bank[begin.bankIndex].id]:null)
  if(ids){
    env.choose(undefined,ids)
    const lib=active.interview
    const {world}=lib.execute(lib.initial,0,[],[opening])
    state={...state,interview:world,interviewView:lib.snapshot(world)}
    assert.equal(state.interviewView.questions.at(-1).axis,ids[0])
  }
  const past=[]
  for(const h of history){
    reason(!h.unscored,'unscored context has no authenticated reply')
    setup(env,h)
    const formatted=h.syntax.split(' || ').map(lines).join(' || ')
    const tx=request(active,state,syntax(formatted))
    reason(eq(h.context,tx.enc.context),'ancestor context')
    const calls=[]
    for(const target of h.targets.slice(0,-1)){
      const call=labelled(env.config,tx.enc,target,h.mode)
      calls.push(call)
      await tx.step(call)
    }
    reason(digest(calls)===h.labels,'ancestor program hash')
    reason(eq(wireTarget(env.config,tx.enc,null),h.targets.at(-1)),'ancestor stop')
    const saved=await env.history({...tx.finish(),calls,observations:tx.observations},h)
    state=saved.session
    const group=state.transcript.at(-1)
    reason(eq(h.sizes,[group.request.length,group.reply.length]),'ancestor transcript length')
    past.push(digest([h.ordinal,h.trace,h.labels,digest(group)]))
  }
  setup(env,turn)
  out.history=past
  return state
}
