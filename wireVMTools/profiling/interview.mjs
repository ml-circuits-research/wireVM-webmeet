// Typed transactions for interview responses. No visitor prose enters this module.
import {compileState,SOPWorldInstance,validateWire} from '../common/sop-world-instance.mjs'
import {wire,get,ref,atom,str} from '../common/wires.mjs'
import {parse} from '../common/parser.mjs'
const check=(ok,why)=>{if(!ok)throw Error(why)}
const types=s=>parse(s).filter(w=>w.type==='core.type').map(w=>w.attrs.of[0])
// A score that the profile tool adds on its own, beside those the policy chose, is told by its id.
export const derived=w=>w.id.startsWith('profile.derived.')
export function interviewTools({base,ops,state,constants,bank},available=bank){
  const operations=types(ops)
  const schema=compileState([base,state,ops],{state:types(state),calls:operations})
  const catalog=[...SOPWorldInstance.fromSOP(schema,constants),...bank.map(a=>
    wire('axis.'+a.id,'profile.axis',str('key',a.id),str('group',a.group)))]
  const initial=new SOPWorldInstance(schema,catalog)
  const items=new Map(bank.map(a=>[a.id,a]))
  function snapshot(world=initial){
    const past=new Set(world.select('profile.retraction').map(w=>get(w,'observation')))
    const observations=world.select('profile.observation').filter(w=>!past.has(w.id)).map(w=>({
      id:w.id,axis:get(world.get(get(w,'axis')),'key'),score:Number(get(world.get(get(w,'score')),'value')),
      turn:+get(w,'turn'),basis:get(w,'basis'),source:get(w,'source')?get(world.get(get(w,'source')),'wire'):null,answer:get(w,'answer')}))
    const axes={}
    for(const a of bank){
      const active=observations.filter(o=>o.axis===a.id)
      if(active.length)axes[a.id]=active.reduce((n,o)=>n+o.score,0)/active.length
    }
    const questions=world.select('profile.question').map(q=>{
      const axis=get(world.get(get(q,'axis')),'key')
      const reply=world.select('profile.answer',{question:q.id})[0]
      return {id:q.id,turn:+get(q,'turn'),axis,prompt:get(q,'prompt'),status:reply?get(world.get(get(reply,'status')),'kind'):null}
    })
    return {observations,axes,questions}
  }
  function next(world,action){
    const {axes,questions}=snapshot(world)
    const last=questions.at(-1)
    const used=new Set(questions.map(q=>q.axis))
    const latest=world.select('profile.observation').at(-1)
    const group=latest&&get(world.get(get(latest,'axis')),'group')
    const pool=available.filter(a=>!used.has(a.id))
    const rank=a=>[Number(Object.hasOwn(axes,a.id)),
      Number(action==='switch'?a.group===items.get(last?.axis)?.group:a.group!==group),
      questions.filter(q=>items.get(q.axis).group===a.group).length]
    return pool.sort((a,b)=>{
      const x=rank(a),y=rank(b)
      for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i]
      return 0
    })[0]
  }
  // since: the turn at which the visitor's message began, where the message is run in several parts. The interview
  // takes one turn a message: the question that was open when the message began is closed once, and one question
  // is asked. A later part that closes that question again, or asks again, gets what the earlier part made.
  function transaction(world=initial,turn,sources,since=turn){
    check(Number.isInteger(turn)&&turn>=0&&Number.isInteger(since)&&since<=turn,'Invalid interview turn')
    const memory=new Map([...world,...sources].map(w=>[w.id,w]))
    const added=[],used=new Set()
    let answer,question
    const put=w=>{added.push(w);memory.set(w.id,w);return w.id}
    const id=k=>'profile.'+k+'.'+turn+'.'+added.length
    const at=atom('turn',turn)
    function step({type,args,byTool}){
      const start=added.length
      check(operations.includes(type),'Unknown interview operation')
      const call=wire(id('call'),type,...Object.entries(args).map(([k,v])=>ref(k,v)))
      validateWire(schema,call,memory)
      const {axis,source,score}=args
      if(type==='tool.profile-observe'||type==='tool.profile-infer'){
        const span=memory.get(source)
        if(type==='tool.profile-observe')check(+get(span,'turn')===turn&&sources.includes(span),'Stale observation source')
        check(!used.has(axis)&&!world.select('profile.observation',{turn:String(turn),axis}).length,'Repeated score for this turn')
        used.add(axis)
        if(source&&!world.select('profile.source').some(w=>w.id===source)&&!added.includes(span))put(span)
        put(wire(id(byTool?'derived':'observation'),'profile.observation',at,ref('axis',axis),ref('score',score),...source?[ref('source',source)]:[],
          atom('basis',type==='tool.profile-observe'?'stated':'inferred'),...answer?[ref('answer',answer)]:[]))
      }else if(type==='tool.profile-retract'){
        check(![...world,...added].some(w=>w.type==='profile.retraction'&&get(w,'observation')===args.observation),'Already retracted')
        put(wire(id('retraction'),'profile.retraction',at,ref('observation',args.observation)))
      }else if(type==='tool.profile-close'){
        const given=world.select('profile.answer',{question:args.question})[0]
        if(!answer&&given&&since<turn&&+get(given,'turn')>=since){
          answer=given.id
          return [given]
        }
        // Closed by an earlier message: the question is closed, which is what the call asks for. Nothing is added
        // and no later score is tied to that answer.
        if(!answer&&given&&+get(given,'turn')<since)return []
        check(!answer&&!given&&+get(world.get(args.question),'turn')<since,'Question already closed or not yet asked')
        answer=put(wire(id('answer'),'profile.answer',at,ref('question',args.question),ref('status',args.status)))
      }else if(type==='tool.profile-ask'){
        check(!question,'Repeated interview question')
        const waiting=since<turn&&world.select('profile.question').find(q=>+get(q,'turn')>=since&&!world.select('profile.answer',{question:q.id}).length)
        if(waiting){
          question=get(waiting,'prompt')
          return [waiting]
        }
        const chosen=next(world.patch('state',{put:added}),get(memory.get(args.action),'kind'))
        check(chosen,'No unused question in the bank')
        question=chosen.question
        put(wire(id('question'),'profile.question',at,ref('axis','axis.'+chosen.id),str('prompt',question)))
      }
      return added.slice(start)
    }
    function finish(){return {world:world.patch('state',{put:added}),added,question}}
    function savepoint(){
      const count=added.length,previous={answer,question},axes=new Set(used)
      return ()=>{
        for(const w of added.splice(count))if(!sources.includes(w))memory.delete(w.id)
        used.clear()
        for(const axis of axes)used.add(axis)
        ;({answer,question}=previous)
      }
    }
    return {step,finish,savepoint}
  }
  function execute(world,turn,sources,calls,since){
    const tx=transaction(world,turn,sources,since)
    for(const item of calls)tx.step(item)
    return tx.finish()
  }
  return {operations,schema,initial,snapshot,execute,transaction}
}
