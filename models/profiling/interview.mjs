// Additional parallel action slots on the selected VSS policy. This uses the same
// learned wire embeddings, graph passes and sequence layers as the editor.
import {turn,wire,str,atom,ref} from '../../wireVMTools/common/wires.mjs'
import {clock} from '../../wireVMTools/common/state.mjs'
import {interviewTools} from '../../wireVMTools/profiling/interview.mjs'
import {join,gelu} from '../common/tensors.mjs'
const choose=values=>values.indexOf(Math.max(...values))
const positive=(values,i)=>values[i]>values[i+1]
export function inspectReply(readings,index){
  const syntax=readings.flatMap((group,i)=>turn(group,i,'user').slice(1))
  const sources=syntax.map(w=>wire('source.'+index+'.'+w.id,'profile.source',atom('turn',index),str('wire',w.id)))
  return {syntax,sources}
}
export function interviewContext(bank,snapshot){
  const active=snapshot.questions.findLast(q=>!q.status)
  const values=new Float32Array(112)
  for(const [j,{id}] of bank.entries()){
    values[j]=Number(active?.axis===id)
    values[54+j]=(snapshot.axes[id]??0)/5
  }
  values[108]=Number(!!active)
  return {values,active}
}
export function features(model,syntax){
  const encoded=model.interviewFeatures(syntax)
  const end=encoded.pop()
  const average=new Float32Array(end.length)
  for(const x of encoded)for(let j=0;j<x.length;j++)average[j]+=x[j]/encoded.length
  return {encoded,average}
}
export function decide(model,bank,view,rep,sources,counted=false){
  const {active,values}=interviewContext(bank,view)
  const h=gelu(model.mat('interview.global',join(rep.average,values)))
  const action=model.mat('interview.action',h)
  const scores=model.mat('interview.score',h)
  const basis=model.mat('interview.basis',h)
  const slots=rep.encoded.map(x=>model.mat('interview.source',gelu(model.mat('interview.local',join(x,h)))))
  const calls=[]
  let selected
  if(counted){
    const count=choose(model.mat('interview.count',h))
    const logit=j=>action[6+2*j]-action[7+2*j]
    selected=new Set(bank.map((a,j)=>j).sort((a,b)=>logit(b)-logit(a)).slice(0,count))
  }
  const editor=positive(action,0)
  const ask=positive(action,2)
  if(active&&positive(action,4))calls.push({type:'tool.profile-close',args:{question:active.id,status:'status.answered'}})
  for(const [j,a] of bank.entries()){
    const at=choose(slots.map(row=>row[j]))
    if(!(selected?selected.has(j):positive(action,6+2*j)))continue
    if(!sources[at])throw Error('No syntax wire available for a profile score')
    const level=1+choose(scores.slice(5*j,5*j+5))
    const direct=positive(basis,2*j)
    calls.push({type:direct?'tool.profile-observe':'tool.profile-infer',
      args:{axis:'axis.'+a.id,score:'score.'+level,...direct?{source:sources[at].id}:{}}})
  }
  if(ask)calls.push({type:'tool.profile-ask',args:{action:'action.continue'}})
  return {calls,editor}
}

export function extend(model,config){
  const tools=interviewTools(config)
  const editor=model.run
  model.interview=tools
  model.run=async(runtime,state,readings)=>{
    const index=state.index/2+1
    const {syntax,sources}=inspectReply(readings,index)
    const world=state.interview??tools.initial
    const view=tools.snapshot(world)
    let calls=[]
    try{
      const plan=decide(model,config.bank,view,features(model,syntax),sources,config.counted)
      calls=plan.calls
      if(!calls.length&&!plan.editor)throw Error('The model stopped without an action.')
      const profile=tools.execute(world,index,sources,calls)
      let result
      if(plan.editor){
        result=await editor(runtime,state,readings)
        if(result.error)return {...result,calls:[...calls,...result.calls],decisions:result.decisions+1}
      }else{
        const session={...state,index:state.index+2}
        session.current=state.current.replace('clock',[clock(session)])
        result={session,decisions:0,calls:[],observations:[],response:'',changed:false}
      }
      const before=result.session
      const interviewView=tools.snapshot(profile.world)
      const session={...before,interview:profile.world,interviewView}
      const rows=calls.map(({type,args},i)=>wire('interview.call.'+index+'.'+i,type,...Object.entries(args).map(([k,v])=>ref(k,v))))
      const response=[result.response,profile.question].filter(Boolean).join('\n')
      return {...result,session,response,interviewQuestion:profile.question,
        decisions:result.decisions+1,calls:[...result.calls,...calls],
        observations:[...result.observations,...rows,...profile.added]}
    }catch(e){
      return {session:state,error:e.message,decisions:1,calls,observations:[],response:''}
    }
  }
}
