import {uncertain,directionOf} from './observe.mjs'
import {connections} from './connections.mjs'
// The two poles describe preferences. Missing evidence stays unknown.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const words=s=>s.toLowerCase().match(/[\p{L}\p{N}]+/gu)??[]
const root=s=>s.length<=4?s:s.replace(/(ing|ed|s)$/,'').slice(0,7)
const filler=new Set('that this their they there what something anything usually with myself would being more doing about very have like love prefer enjoy really never always when which time work working people after before than over from others things having also rather someone other often most'.split(' '))
function content(s){
  return new Set(words(s).filter(w=>w.length>=4&&!filler.has(w)).map(root))
}
function clauses(text){
  return text.split(/[.!?;—–\n]+|\s+(?:but|whereas|although|however)\s+|,\s*(?=I\b|we\b|not\b|though not\b)|,?\s+and\s+(?=I\b|we\b)/i)
    .map(s=>s.trim()).filter(s=>s.length>1).slice(0,9)
}
// A first-person action is stronger evidence than a repeated topic noun.
// Keep the actor and negation separate from the vocabulary of the object.
export function subjectActions(text){
  return [...text.toLowerCase().matchAll(/\b(?:i|we)(?:['’](?:m|re|ve|d|ll)|\s+(?:am|are|have|was|were))?\s+(?:(?:just|recently|now|usually|also|often|personally|enjoy|love|prefer|like|started|been|really|currently|still|to)\s+){0,4}([a-z]+(?:\s+[a-z]+){0,4})/g)].map(m=>m[1].split(' ').map(root))
}
const sameAction=(s,verbs)=>verbs?.some(verb=>{
  const keys=verb.split(' ').map(root)
  return s.some(values=>keys.every((k,i)=>values[i]===k))
})
export function assess(model,text,vector,question,voices,normalize=s=>s){
  const evidence=new Map()
  const pieces=clauses(text)
  const options=pieces.length>1?pieces:[text]
  if(!pieces.length)return []
  for(const source of options){
    if(uncertain(source))continue
    const phrase=normalize(source)
    if(/^(?:imagine|suppose|what if|in (?:a|the) (?:story|novel))\b/i.test(phrase))continue
    if(!words(phrase).length)continue
    const reported=/\b(?:said|thinks?|telling|told|says?|believes?|kept saying)\b/i.test(phrase)
    if(reported&&/^(?:my|a|the|his|her|our)\s+/i.test(phrase)&&!(/\b(?:so|then|and) I\b/i.test(phrase)))continue
    if(!/\b(i|we|myself)\b/i.test(phrase)&&/\b(he|she|they|his|their)\b/i.test(phrase))continue
    // Isolate third-party descriptions. A relative's preferences are not the speaker's.
    if(/^(?:he|she|they|my (?:friend|colleague|partner|wife|husband|mother|father|brother|sister|child|son|daughter|boss))\b/i.test(phrase)&&!/(?:\bI\b|\bwe\b)/i.test(phrase))continue
    if(words(phrase).length>4&&!/\b(i|we|my|our|me|myself)\b/i.test(phrase)&&/\b(he|she|his|her|their|they)\b/i.test(phrase))continue
    const x=phrase===text?vector:model.embed(phrase)
    const polarity=model.polarity(x)
    const emphasized=/\b(?:love|enjoy|like|prefer|favorite|matters? most|look forward to|passionate|hate|rather|myself)\b/i.test(phrase)
    const actions=subjectActions(phrase)
    const selfTaught=/\b(?:teach|taught|teaching) myself\b/i.test(phrase)
    if(options.length>1&&!emphasized&&model.classify(x).act==='task'&&!/\b(i|we)\b/i.test(phrase))continue
    const embeddedDenial=/\b(?:that |which |where |I['’]d |had )never\b/i.test(phrase)
    const cues=phrase.replace(/\b(?:machine|deep|reinforcement) learning\b/gi,'computing')
      .replace(/\b(?:run|running) (?=(?:a |an |the |my |our |\w+ (?:tests|experiments)|experiments|tests|simulations|code))/gi,'')
    const lexical=content(cues)
    const candidates=model.match(x).map(m=>{
      const {axis:a}=m
      const {positive,negative,actions:verbs}=voices[a.id]
      const explicit=sameAction(actions,verbs)
      const hits=list=>new Set(list.map(root).filter(w=>lexical.has(w))).size
      const high=hits(positive),low=hits(negative)
      const overlap=Math.min(2,high+low)
      const addressed=a.id===question?.axis
      const rank=m.relevance+.105*overlap+(explicit ? .24 : 0)+(addressed ? .04 : 0)+(a.id==='learning'&&selfTaught ? .32 : 0)
      return {...m,rank,explicit,overlap,lean:Math.sign(high-low)}
    }).sort((a,b)=>b.rank-a.rank)
    const top=candidates[0].rank
    const limit=words(phrase).length<6?2:3
    for(const c of candidates.slice(0,limit)){
      if(!c.explicit&&c.rank<Math.max(top-(c.overlap ? .25 : .13),c.overlap ? .382 : .47))continue
      if(!c.explicit&&!c.overlap&&c.similarity<.55&&Math.abs(c.high-c.low)<.19&&!(selfTaught&&c.axis.id==='learning'))continue
      if(c.axis.id==='reading'&&/\b(?:by the book|(?:keep|run|balance|handle|do) (?:all )?the books|payroll|financial|invoices|accounting)\b/i.test(phrase))continue
      if(c.axis.id==='movement'&&/\bmy (?:child|son|daughter|kids|children)\b/i.test(phrase)&&!c.explicit)continue
      if(c.axis.id==='social'&&/\bworking alone\b/i.test(phrase)&&!c.lean)continue
      if(c.axis.id==='care'&&!/\b(?:care|family|first|love|protect|together|time|hours|home|spend|important|look after|priority)\b/i.test(phrase)&&c.similarity<.62)continue
      if(c.axis.id==='marketing'&&!/\b(?:marketing|campaigns?|ads?|advertising|strategy|promote|promotion|branding|conversions?)\b/i.test(phrase))continue
      if(c!==candidates[0]&&!c.overlap&&(c.rank<.535||Math.abs(c.high-c.low)<.08))continue
      if(c!==candidates[0]&&c.rank<.445&&Math.abs(c.high-c.low)<.09)continue
      if(c!==candidates[0]&&polarity<-.65&&c.rank<top-.13)continue
      if(c.axis.group==='business'&&(!c.explicit&&!c.overlap&&c.similarity<.7||/\b(if I|one day|hope to|wish to|dream of|would like to|want to|plan to)\b/i.test(phrase)))continue
      if(c.axis.id==='mentor'&&selfTaught)continue
      if(c.axis.id==='movement'&&/\brunning (?:a |an |the |my |our |\w+ (?:tests|experiments)|experiments|tests|simulations|code)/i.test(phrase)&&!c.overlap)continue
      if(c.axis.id==='learning'&&/\b(machine|deep|reinforcement) learning\b/i.test(phrase)&&!c.overlap)continue
      if(c!==candidates[0]&&(!c.overlap&&c.similarity<.66||c.lean<0&&c.low<.54))continue
      if(c.axis.group==='business'&&!c.explicit&&c.lean<=0&&c.similarity<.64)continue
      if(c.axis.group==='business'&&c.lean<0&&!/\b(?:never|no|haven['’]t|none|unfamiliar|new to)\b/i.test(phrase))continue
      if(c.rank<.46&&c.lean<0&&Math.abs(c.high-c.low)<.12)continue
      const strength=clamp(.23+(c.rank-.35)*1.2+(emphasized ? .11 : 0),.23,.95)
      const diff=c.high-c.low
      // Semantic contrast carries the direction for two-sided preferences.
      // A strong denial reverses a positive reading of the same activity.
      let sign=diff<-.065?-1:1
      if(c.lean&&Math.abs(diff)<.23)sign=c.lean
      if(c.explicit)sign=1
      if(c.axis.id==='learning'&&selfTaught)sign=1
      if(c.axis.id==='social'&&/\b(?:weekend alone|staying home|quiet time|solitude|recharge alone)\b/i.test(phrase))sign=-1
      if(c.axis.id==='team'&&/\b(?:on my own|by myself|solo|alone)\b/i.test(phrase))sign=-1
      if(c.lean>=0&&/\b(?:rarely|hardly ever|avoid|seldom)\b/i.test(phrase))sign=-1
      if(!embeddedDenial&&polarity<-.6&&c.lean>=0&&/\b(?:never|hardly|dislike|rarely|avoid|stopped|hate|not|no|don['’]?t|didn['’]?t|can['’]?t|uncomfortable|couldn['’]?t|isn['’]?t|haven['’]?t|wouldn['’]?t)\b/i.test(phrase))sign=-1
      if(c.lean<0&&polarity<-.75&&diff>.07)sign=1
      if(c.axis.id==='persist'&&/\b(?:refused|unwilling|not going|wouldn['’]t) (?:to )?(?:give up|quit|stop)\b/i.test(phrase))sign=1
      if(directionOf(source)===1)sign=1
      if(/^(?:though )?not\b/i.test(source))sign=-1
      const magnitude=clamp(.22+strength*.63+Math.abs(diff)*.5,.27,.9)
      const record={axis:c.axis.id,group:c.axis.group,quote:source.slice(0,240),
        turn:0,value:sign*magnitude,weight:strength}
      if(!evidence.has(record.axis)||evidence.get(record.axis).weight<strength)evidence.set(record.axis,record)
    }
  }
  return [...evidence.values()].sort((a,b)=>b.weight-a.weight).slice(0,8)
}

export function summarize(state,model){
  const details=new Map(),observed=new Map()
  for(const axis of model.axes){
    const history=state.evidence.filter(e=>!e.hidden&&e.axis===axis.id)
    if(!history.length)continue
    let sum=0,total=0
    for(const e of history){
      const w=e.weight*(e.confirmed?3:1)*(.93**(state.turn-e.turn))
      sum+=w*e.value
      total+=w
    }
    const value=sum/total
    observed.set(axis.id,value)
    details.set(axis.id,{history,value,confirmed:history.some(e=>e.confirmed),
      mixed:history.some(e=>e.value<0)&&history.some(e=>e.value>0)})
  }
  const estimates=model.estimate(observed)
  const hints=connections(state,model,details,observed,estimates)
  const axes=model.axes.map(({id,name,low,group})=>{
    const base={id,name,low,group}
    if(!details.has(id))return {...base,score:null,history:[],hint:hints.get(id)}
    const {history,mixed,value,confirmed}=details.get(id)
    const forecast=estimates.get(id)
    const weight=forecast&&!confirmed?Math.min(.18,observed.size*.03):0
    const score=Math.round(50+50*(value*(1-weight)+(forecast?.estimate??0)*weight))
    return {...base,history,mixed,confirmed,score,adjustment:score-Math.round(50+50*value)}
  })
  return {axes,estimates,hints}
}
