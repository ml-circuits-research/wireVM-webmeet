import {listener,others} from './listening.mjs'

// A sentence must be backed by an answer, never by a predicted link.
export function reflections({voices,patterns,context},random){
  const seen=new Set(),recent=[]
  const {situation,themes}=listener()
  function pick(group){
    const pool=patterns[group].filter(p=>!recent.slice(-6).includes(p))
    const choices=pool.length?pool:patterns[group]
    const result=choices[Math.floor(random()*choices.length)]
    recent.push(result)
    return result
  }
  const voice=(id,positive)=>voices[id][positive?'high':'low']
  const wording=a=>voice(a.id,a.score>=50)
  function review(axes,state){
    const {a,b,c,possibility,declined}=themes(axes,state?.skipped)
    const start='Here’s how I’m starting to see it. '
    if(a&&b&&possibility){
      const close=state?.turn>=10?'What would you put differently?':'How close is that to your experience?'
      return start+'I’m thinking of '+a+' and '+b+'. '+possibility+' '+close
    }
    if(declined){
      if(a)return start+'You’ve talked about '+a+', while '+declined+' seems less appealing. What makes the difference for you?'
      return start+'You seem less keen on '+declined+'. What would you like to make room for instead?'
    }
    if(a&&b){
      if(!c)return start+'You’ve talked about '+a+' and '+b+'. Where do those two fit together for you, if at all?'
      return start+'Three things stand out to me — '+a+', '+b+' and '+c+'. '+pick('review')
    }
    if(a)return start+'I keep coming back to '+a+'. What would you like me to understand about it?'
    const active=axes.filter(a=>!state?.skipped.has(a.id)&&a.history.some(e=>!e.hidden))
    if(!active.length)return 'I don’t have much to go on yet. What’s one thing you’ve made time for lately?'
    const repeated=active.find(a=>a.name&&a.history.length>1&&!a.mixed&&a.history.every(h=>h.value>0))
    if(repeated)return start+'You’ve come back to '+repeated.name.toLowerCase()+' a few times. What keeps drawing you there?'
    return start+'There are a few different threads here. Which feels most like you at the moment?'
  }
  function answer(state,records,axes,action,definitions){
    const mapped=records.map(r=>axes.find(a=>a.id===r.axis))
    const first=mapped[0]
    const line=(group,a,b)=>pick(group).replace('{a}',a).replace('{b}',b)
    const unused=q=>!state.asked.some(p=>p.text===q)
    const mixed=mapped.find(a=>a.mixed&&Math.sign(a.history.at(-1).value)!==Math.sign(a.history.at(-2).value))
    if(mixed&&action==='tool.profile-clarify'){
      if(mixed.id==='team')return {question:'You’ve mentioned both working together and working alone. How do you decide when you want company?',axis:mixed.id}
      const current=mixed.history.at(-1).value>0
      return {question:line('mixed',voice(mixed.id,!current),voice(mixed.id,current)),axis:mixed.id}
    }
    const main=mapped.find(a=>!a.mixed)??first
    if(main.mixed)return {}
    const a=wording(main)
    const second=mapped.find(b=>b!==main&&!b.mixed&&!seen.has(wording(b))&&
      b.history.at(-1).weight>=.325&&b.history.at(-1).quote!==main.history.at(-1).quote)
    const previous=state.last.slice(-4).reverse().map(id=>axes.find(b=>b.id===id))
      .find(b=>b&&b.history.length&&!b.mixed&&b.group!==main.group&&!mapped.includes(b)&&
        state.links.some(([from,to])=>from===b.id&&to===main.id||to===b.id&&from===main.id))
    state.last.push(main.id)
    const deepen=definitions.find(d=>d.id===main.id).deepen
    if(seen.has(a)){
      const q=voices[main.id].again??deepen
      return main.score>50&&unused(q)?{question:q,axis:main.id}:{}
    }
    seen.add(a)
    if(action==='tool.profile-connect'&&(second||previous)){
      const b=wording(second??previous)
      const pair=second??previous
      const specific=main.score>50&&pair.score>50&&(context[main.id]?.[pair.id]??context[pair.id]?.[main.id])
      const question=specific||(main.score>50&&unused(deepen)?deepen:pick('bridge'))
      if(unused(question)){
        seen.add(b)
        return {intro:specific?'':second?line('pair',a,b):line('return',b,a),question}
      }
    }
    const follow=main.score>=50?voices[main.id].follow:voices[main.id].contrast
    if(main.score<50){
      const question=[follow,'What feels like a better fit for you?','How would you like to spend that time instead?'].find(q=>q&&unused(q))
      if(question)return {question,axis:main.id}
    }
    const firstTime=!state.asked.some(q=>q.axis===main.id)
    const intro=voices[main.id].reply&&main.score>=50?voices[main.id].reply:line('single',a)
    if(!state.skipped.has(main.id)&&firstTime&&follow&&unused(follow)&&
      action==='tool.profile-follow')return {intro,question:follow,axis:main.id}
    if(main.score>50&&unused(deepen)&&!state.skipped.has(main.id))return {intro,question:deepen,axis:main.id}
    return {intro}
  }
  return {answer,review,situation,others}
}
