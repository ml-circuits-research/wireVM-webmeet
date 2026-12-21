// Same transaction boundaries and tool calls for the browser and the test panels.
import {begin,parseProgram} from './vm.mjs'
import {represent,serialize,get,all} from './wires.mjs'
import {checkAction} from './policy-contract.mjs'
import {open,modelInputs} from '../profiling/frames.mjs'
import {nextRead,readView} from './read-goal.mjs'

export function request(runtime,state,reading,text){
  const {host,lib}=runtime
  let tx=lib?open(host,lib,runtime.parse,state,reading):begin(host,runtime.parse,state,reading)
  const menu=lib?.config??host
  const {enc,board}=runtime.projection?{enc:runtime.projection.encode(tx)}:lib?modelInputs(lib,state,text,tx):{enc:represent(host,tx.state,tx.inputs)}
  const calls=[],observations=[]
  async function step(item){
    calls.push(item)
    if(calls.length>menu.limit)throw Error('Operation limit exceeded')
    runtime.tools.check(item.type)
    checkAction(menu,item)
    const start=tx.published?.length
    const result=await tx.step(item)
    const added=lib?tx.published.slice(start):result
    observations.push(...added)
    enc.add(added)
  }
  async function predict(model){
    let raw=''
    try{
      const goal=lib?.readGoal?.(tx)
      if(goal){
        const scoped=readView(lib,goal)
        tx=open(host,scoped,runtime.parse,state,reading)
        if(goal.declarations.length)enc.add(goal.declarations)
        observations.push(goal.request,...goal.declarations)
        for(let next;(next=nextRead(scoped,goal,tx));)await step(next)
      }else if(model.generate){
        raw=await model.generate(board)
        for(const item of parseProgram(raw))await step(item)
      }else{
        const choose=model.begin()
        for(;;){
          const next=choose(enc)
          if(!next)break
          await step(next)
        }
      }
      return {...tx.finish(),calls,observations,raw}
    }catch(err){
      return {session:state,error:err.message,response:'',raw,calls,observations}
    }
  }
  return {board,enc,markers:tx.markers??[],step,predict,observations,finish:tx.finish}
}

export function evidence(result){
  if(result.error)return ['Rejected by the executor. State unchanged.']
  const rows=result.observations
  const answer=rows.find(w=>w.type==='knowledge.answer')
  if(answer){
    const ids=new Set(all(answer,'proof'))
    return rows.filter(w=>ids.has(w.id)).map(w=>[get(w,'record'),...all(w,'source')].join(' · '))
  }
  const facts=rows.filter(w=>w.type==='dialog.finding')
  if(facts.length)return facts.map(w=>{
    const turn=get(w,'turn')
    return ['Session',get(w,'subject'),get(w,'field'),get(w,'status'),turn!==''?'stored turn '+turn:''].filter(Boolean).join(' · ')
  })
  const labels=result.calls.map(({type,args})=>type==='tool.dialog-reply'?'Reply catalogue · '+args.choice:
    type.startsWith('tool.draw-')?'Drawing · '+type:'Session · '+type)
  return [...new Set(labels)]
}
