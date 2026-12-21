// Compare with the same network given no answers. Removing one input at a
// time identifies the strongest contributors without treating a guess as data.
export function connections(state,model,details,observed,estimates){
  const baseline=model.estimate(new Map())
  const masked=new Map()
  const proposals=new Map()
  const allow=id=>!details.has(id)&&!state.dismissed.has(id)&&!state.skipped.has(id)
  function suggest(id,strength,sources,reason,kind){
    if(!allow(id)||Math.abs(strength)<.12)return
    const prior=proposals.get(id)
    if(prior&&Math.sign(prior.strength)!==Math.sign(strength)){
      proposals.set(id,{strength:0})
      return
    }
    if(prior&&Math.abs(prior.strength)>=Math.abs(strength))return
    proposals.set(id,{strength,sources,reason,kind,score:Math.round(50+Math.max(-20,Math.min(20,strength*45)))})
  }
  for(const [from,to,weight,reason] of state.links){
    const base=details.get(from)
    if(!base||base.mixed||base.value<=0)continue
    const reliability=Math.min(1,Math.max(...base.history.map(e=>e.confirmed?1:e.weight))+.15*base.history.length)
    suggest(to,weight*base.value*reliability,[from],reason,'association')
  }
  for(const [id,value] of observed){
    if(!baseline.has(id)||details.get(id).mixed||Math.abs(value)<.3)continue
    const rest=new Map(observed)
    rest.delete(id)
    masked.set(id,model.estimate(rest))
  }
  for(const [id,{estimate}] of estimates){
    const delta=estimate-baseline.get(id).estimate
    if(!allow(id)||Math.abs(delta)<.14||masked.size<2)continue
    const sources=[...masked].map(([source,without])=>[source,(estimate-without.get(id).estimate)*Math.sign(delta)])
      .filter(([,change])=>change>.03).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([source])=>source)
    if(sources.length)suggest(id,delta,sources,'The model found a connection between these ratings in the published questionnaires. Your own experience may differ.','model')
  }
  return new Map([...proposals].filter(([,p])=>p.strength).sort((a,b)=>Math.abs(b[1].strength)-Math.abs(a[1].strength)).slice(0,8))
}
