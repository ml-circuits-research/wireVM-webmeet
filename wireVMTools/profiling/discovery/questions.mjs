// Compose questions from situations and perspectives. The same situation cannot
// appear twice in a session, even with a different wording.
export function questions(axes,prompts){
  const bank=[]
  for(const a of axes){
    bank.push({axis:a.id,group:a.group,key:a.id,angle:-1,text:a.question})
    a.topics.forEach((topic,t)=>prompts.angles.forEach((pattern,angle)=>{
      bank.push({axis:a.id,group:a.group,key:a.id+'.'+t,topic:t,angle,text:pattern.replace('{topic}',topic)})
    }))
  }
  return bank
}

export function nextQuestion(state,bank,matches,{estimates,hints},{focus,random=Math.random}={}){
  const recent=state.asked.slice(-4)
  const seen=new Set(state.asked.map(q=>q.key))
  const usedTexts=new Set(state.asked.map(q=>q.text))
  const usedAxes=new Set(state.asked.map(q=>q.axis))
  const counts=new Map()
  for(const e of state.evidence)if(!e.hidden)counts.set(e.axis,(counts.get(e.axis)??0)+1)
  const covered=new Set(state.evidence.filter(e=>!e.hidden).map(e=>e.group))
  const potential=new Map()
  for(const [from,to] of state.links){
    if(!counts.has(to)&&!state.skipped.has(to))potential.set(from,(potential.get(from)??0)+1)
  }
  const topics=new Map(matches.map(m=>[m.axis.id,m]))
  let best,score=-Infinity
  for(const q of bank){
    if(seen.has(q.key)||usedTexts.has(q.text)||state.skipped.has(q.axis)||focus&&q.group!==focus)continue
    const m=topics.get(q.axis)
    const closeness=m?(q.angle<0?m.question:(m.topics?.[q.topic]??m.relevance)):0
    const theme=state.context.get(q.axis)??0
    const contextual=.49*closeness+.35*(m?.relevance??0)+.16*theme
    const count=counts.get(q.axis)??0
    const hint=Math.abs(hints.get(q.axis)?.strength??estimates.get(q.axis)?.departure??0)
    const reach=(potential.get(q.axis)??0)*.065+(covered.has(q.group)?0:.16)
    const revisit=state.turn>=3&&!usedAxes.has(q.axis)?theme*.45:0
    // A statistical association can motivate a question, never a recorded fact.
    const value=2.5*contextual+reach*.55+revisit+Math.min(.29,hint*.9)+random()*.12+
      (q.angle<0 ? .27 : 0)-(count===0?0:count===1 ? .20 : .42)-
      (usedAxes.has(q.axis) ? .52 : 0)-(recent.some(p=>p.axis===q.axis) ? .8 : 0)-
      (recent.at(-1)?.group===q.group ? .14 : 0)-
      (q.angle>=0&&recent.some(p=>p.angle===q.angle) ? .6 : 0)
    if(value>score){score=value;best=q}
  }
  return best
}
