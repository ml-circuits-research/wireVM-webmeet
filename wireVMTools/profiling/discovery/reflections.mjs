// A sentence must be backed by an answer, never by a predicted link.
export function reflections({voices,patterns,context},random){
  const seen=new Set(),recent=[]
  function pick(group){
    const pool=patterns[group].filter(p=>!recent.slice(-6).includes(p))
    const choices=pool.length?pool:patterns[group]
    const result=choices[Math.floor(random()*choices.length)]
    recent.push(result)
    return result
  }
  const voice=(id,positive)=>voices[id][positive?'high':'low']
  const wording=a=>voice(a.id,a.score>=50)
  function review(axes){
    const ranked=axes.filter(a=>a.history.length&&!a.mixed)
      .sort((a,b)=>strength(b)-strength(a))
    const chosen=[]
    for(const a of ranked){
      if(chosen.some(x=>x.group===a.group))continue
      chosen.push(a)
      if(chosen.length===3)break
    }
    if(!chosen.length)return 'I’m hearing different sides of this. Which side fits your life right now?'
    const [a,b,c]=chosen.map(wording)
    return 'Here’s how I’m starting to see it. It sounds like '+a+'. '+
      (b?'I also get the sense that '+b+'. ':'')+(c?'And perhaps '+c+'. ':'')+pick('review')
  }
  function strength(a){
    return Math.max(...a.history.map(h=>h.weight))+.16*a.history.length+Number(a.confirmed)
  }
  function answer(state,records,axes,action,definitions){
    const mapped=records.map(r=>axes.find(a=>a.id===r.axis))
    const first=mapped[0]
    const line=(group,a,b)=>pick(group).replace('{a}',a).replace('{b}',b)
    const unused=q=>!state.asked.some(p=>p.text===q)
    const mixed=mapped.find(a=>a.mixed&&Math.sign(a.history.at(-1).value)!==Math.sign(a.history.at(-2).value))
    if(mixed&&action==='tool.profile-clarify'){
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
    const firstTime=!state.asked.some(q=>q.axis===main.id)
    const intro=voices[main.id].reply&&main.score>=50?voices[main.id].reply:line('single',a)
    if(!state.skipped.has(main.id)&&firstTime&&follow&&unused(follow)&&
      action==='tool.profile-follow')return {intro,question:follow,axis:main.id}
    if(main.score>50&&unused(deepen)&&!state.skipped.has(main.id))return {intro,question:deepen,axis:main.id}
    return {intro}
  }
  return {answer,review}
}
