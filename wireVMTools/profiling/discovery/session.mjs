import {reflections as narration} from './reflections.mjs'
import {questions,nextQuestion} from './questions.mjs'
import {assess,summarize} from './evidence.mjs'

const choose=(items,rng)=>items[Math.floor(rng()*items.length)]
const fresh=links=>({links,dismissed:new Set(),turn:0,active:false,asked:[],evidence:[],context:new Map(),skipped:new Set(),last:[],group:null})
export function discovery({groups,prompts,model,links,reflections,random=Math.random}){
  const bank=questions(model.axes,prompts)
  let state=fresh(links),voice=narration(reflections,random)
  function snapshot(){
    const {axes}=summarize(state,model)
    return {turn:state.turn,active:state.active,asked:state.asked.length,
      recent:state.recent,current:state.active?state.asked.at(-1)?.text:null,group:state.group,
      groups:groups.map(({id,name,summary})=>({id,name,summary,axes:axes.filter(a=>a.group===id)}))}
  }
  function ask(matches=[],focus){
    const q=nextQuestion(state,bank,matches,summarize(state,model),{focus,random})
    if(!q){state.active=false;return 'Let’s leave it here for now. You can review or change any of the estimates.'}
    state.asked.push(q)
    return q.text
  }
  const digest=()=>voice.review(summarize(state,model).axes)
  function control({action,group,axis,turn}){
    let text=''
    if(action==='clear'){state=fresh(links);voice=narration(reflections,random)}
    else if(action==='pause'){state.active=false}
    else if(action==='start'||action==='focus'){
      if(group&&!groups.some(g=>g.id===group))throw Error('Unknown profile area')
      state.active=true
      if(group)state.group=group
      if(action==='start'&&!state.asked.length){
        const starter=choose(prompts.starters,random)
        state.asked.push({key:'opening',text:starter})
        text=starter
      }else if(action==='start'&&state.asked.length)text=state.asked.at(-1).text
      else text=ask([],group)
    }else if(action==='skip'){
      const q=state.asked.at(-1)
      if(q?.axis)state.skipped.add(q.axis)
      text=ask()
    }else if(action==='rejectHint'){
      state.dismissed.add(axis)
    }else if(action==='explore'){
      const m=model.axes.find(a=>a.id===axis)
      if(!m)throw Error('Unknown profile dimension')
      state.active=true
      state.skipped.delete(axis)
      const q=nextQuestion(state,bank.filter(q=>q.axis===axis),[],summarize(state,model),{random})
      if(q){state.asked.push(q);text=q.text}
      else text=ask([],m.group)
    }else if(['confirm','reverse','dismiss'].includes(action)){
      const claim=state.evidence.find(e=>e.axis===axis&&e.turn===turn&&!e.hidden)
      if(!claim)throw Error('Unknown profile observation')
      if(action==='dismiss'){claim.hidden=true;state.dismissed.add(axis)}
      else{
        if(action==='reverse')claim.value*=-1
        claim.confirmed=true
      }
    }else if(action==='review'){
      text=digest()
      if(state.active)state.asked.push({key:'review',text})
    }
    else throw Error('Unknown profile control')
    return {text,profile:snapshot()}
  }
  function respond(text){
    if(!state.active)return null
    if(!text.trim()||text.length>1400)throw Error('Use a message of up to 1400 characters.')
    const x=model.embed(text),matches=model.match(x)
    let {act,margin}=model.classify(x)
    if(act==='skip'&&margin<.5&&matches[0].relevance>.45)act='story'
    if(act==='task'||text.trim().endsWith('?')&&act==='story')return null
    if(act==='pause'){
      state.active=false
      return {text:'We can leave it there. Your map is still here if you want to revisit it.',profile:snapshot()}
    }
    if(act==='skip')return control({action:'skip'})
    if(act==='other'&&state.asked.at(-1)?.key==='review')return {text:ask(matches),profile:snapshot()}
    if(act==='other'){
      return {text:'You can tell me a story in your own words, skip this question or pause here. I can also help with a diagram or look up a fact.',profile:snapshot()}
    }
    const current=state.asked.at(-1)
    const records=assess(model,text,x,current,reflections.voices)
    if(!records.length){
      const unused=prompts.bridges.filter(q=>!state.asked.some(a=>a.text===q))
      if(unused.length&&current?.key!=='bridge'){
        const next=choose(unused,random)
        state.asked.push({key:'bridge',text:next})
        return {text:next,profile:snapshot()}
      }
      return {text:ask(matches),profile:snapshot()}
    }
    state.turn++
    for(const r of records){r.turn=state.turn;state.evidence.push(r)}
    state.group=records[0].group
    state.recent=records[0].axis
    for(const m of matches)state.context.set(m.axis.id,.63*(state.context.get(m.axis.id)??0)+.37*m.relevance)
    const {axes}=summarize(state,model)
    if(state.turn===5||state.turn===10){
      const summary=voice.review(axes)
      state.asked.push({key:'review',text:summary})
      return {text:summary,profile:snapshot(),records}
    }
    const {intro,question,axis}=voice.answer(state,records,axes)
    if(question)state.asked.push({key:axis?'follow':'connection',text:question,axis})
    const next=question??ask(matches)
    return {text:[intro,next].filter(Boolean).join(' '),profile:snapshot(),records}
  }
  return {control,respond,snapshot,get active(){return state.active},size:bank.length}
}
