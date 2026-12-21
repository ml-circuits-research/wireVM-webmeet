// Wording is grounded in the visible user message. A topic can guide the next
// question even if the detector has too little evidence to update a chart.
const clean=s=>s.toLowerCase().replaceAll('’',"'").replace(/\b([a-z]{2,})in'(?=\s|$|[.,!?])/g,'$1ing')
const future=/\b(?:next (?:year|week|month|season|spring|summer|autumn|fall|winter)|tomorrow|soon|upcoming|planning to|plan a|i plan to|i hope to|i'm going to|i want to|i'd like to|looking forward to|can't wait|will be|waiting for|results (?:come|are due))\b/
const negative=/\b(?:dislike|hate|avoid|no longer|(?:don't|do not|didn't|did not) (?:like|want|enjoy|love|care for)|not (?:a fan|keen|fond|great))\b/
const family=/\bmy (daughter|son|kids|children|twins|youngest|oldest|father|mother|dad|mom|mum|parents|niece|nephew|grandson|granddaughter|grandkids|grandchildren|baby)\b/
const moment=/\b(?:show|concert|match|game|recital|performance|tournament|play|event|practice|graduation|birthday|wedding)s?\b/
const conjunction=/\b(?:or|and|but|so|as|for|when|while|which|who|that|where|on|to|after|before|because|with|from|by|at|in|over|instead|than|through|without|until|next|since|behind|too|now|still|toward)\b/
const activity=/\b(?:learning to play|learning|teaching|making|building|designing|studying|investigating|testing|researching|playing|reading|writing|creating|exploring|repairing|collecting|growing|painting|helping|working on|looking into|trying out|practicing|practising|running|shaping|photographing|editing|mentoring|training|sharing|organizing|raising|starting|watching|sketching|tracking|selling|negotiating|restoring|composing|developing|solving)\b/
const reference=(text,original)=>{
  const relative=text.match(family)?.[1]
  if(relative)return 'your '+relative
  // Only keep a short activity phrase with its object. Drop trailing clauses
  // and fragments that would shift the speaker or make the phrase incomplete.
  for(const m of text.matchAll(new RegExp(activity,'g'))){
    const tail=text.slice(m.index+m[0].length).split(/[,.:;!?—–\n]/,1)[0].split(conjunction,1)[0].trim()
    if(!/^[a-z][a-z -]{2,36}$/.test(tail)||tail.split(/\s+/).length>5)continue
    if(/\b(i|me|myself|ourselves|us|you|he|her|his|their|they|my|our|it|this|those|them|someone|something|a|the|an|all|every|some|more|like|is|was|are|makes|has|can|how|why|what|would|alone|myself|really|just|lots|out|off|up|down|away|together|hard|until)\s*$/.test(tail))continue
    if(/\b(?:i|me|you|ourselves|myself|themselves|our|your|he|she|his|they|their|us|then|are|am|is|was|were|will|would|should|could|hate|love|want|have|my own|not|alone|rather|every|last|lately|recently|newly|enough|just|has|been|must|gets?|really|takes?|makes?|gives?|feels?|keeps?|helps?|matters?|means?|became|seems?|turns?|lasts?)\b/.test(tail))continue
    const cased=original.slice(m.index+m[0].length).trim().slice(0,tail.length)
    return m[0]+' '+(cased.toLowerCase()===tail?cased:tail).replace(/^my /i,'your ')
  }
}
function topics(text,prompts){
  const source=' '+text.replace(/[^a-z'-]+/g,' ')+' '
  return prompts.situations.flatMap(s=>{
    const terms=s.terms.filter(t=>source.includes(' '+t+' '))
    if(!terms.length)return []
    const score=(s.priority??0)+Math.max(...terms.map(t=>t.length/24))+.22*(terms.length-1)
    return [{...s,score}]
  }).sort((a,b)=>b.score-a.score)
}
function detail(text,prompts){
  const line=clean(text)
  const pool=topics(line,prompts)
  const specific=reference(line,text.replace(/\b([a-z]{2,})in['’](?=\s|$|[.,!?])/gi,'$1ing'))
  return {line,pool,specific,topic:specific??pool[0]?.anchor}
}
export function others(text,prompts){
  const person=clean(text).match(/\bmy (friend|partner|sister|brother|boss|colleague|wife|husband|mother|father|daughter|son)\b/)?.[1]
  if(!person)return prompts.others
  return ['What do you and your '+person+' have in common there, if anything?',
    'How does your own experience compare with your '+person+'’s?']
}

export function listener(){
  let prompts
  function situation(text,state,world,records){
    prompts=world
    const {line,pool,specific}=detail(text,world)
    const used=q=>state.asked.some(p=>p.text===q)
    const options=[]
    const add=q=>{if(q&&!used(q))options.push(q)}
    const person=line.match(family)?.[1]
    const event=line.match(moment)?.[0]
    const pending=future.test(line)
    add(pool.find(s=>s.priority>=4)?.question)
    if(person&&/\b(?:teach|taught|teaching|helping|showing) (?:my|our|him|her|them)\b/.test(line))add('What would you like your '+person+' to discover along the way?')
    if(person&&event){
      if(/\b(?:show up|miss|watch|be there|attend|rearrang\w+|make time|early|never skip)\b/.test(line))
        add('You’re making room for your '+person+' in your schedule. What’s the part of being there that matters most to you?')
      add('What do you look forward to most about sharing that with your '+person+'?')
    }
    if(/\b(?:used to|had to drop|gave up|no longer)\b/.test(line)&&!person)add('What, if anything, do you miss about it?')
    if(/\b(?:planning|planned|plan|ahead|risks?|gamble|meeting people|talking to people)\b/.test(line)&&negative.test(line)){
      add('What feels like a better fit for you?')
    }
    if(pending){
      if(/\b(?:experiments?|data|results?|measurements?)\b/.test(line))add('When the results come in, what will you look for first?')
      if(/\b(?:trip|travell?ing|visit|explore|abroad|journey|flight|train|tour|backpack)\b/.test(line))add('If you had a whole day free on that trip, how would you spend it?')
      add('When you picture it, what’s the first detail that comes to mind?')
      add('What are you most curious to find out?')
    }
    if(/\b(?:exhaust|drain|wear me out|not great at|overwhelm|tire me out)\b/.test(line)&&/\b(?:people|crowds|meetings|company|social|networking)\b/.test(line)){
      add('Some kinds of company take a lot of energy. Who do you feel at ease around?')
    }
    if(negative.test(line)&&!/\b(?:but|although|instead|rather than|yet)\b/.test(line)){
      add('What would you rather spend that time on?')
      add('What part of it puts you off?')
    }
    if(/\b(?:teaching myself|self-taught|taught myself|teach myself|learning to)\b/.test(line)){
      add('What’s something you can do now that seemed out of reach when you started?')
    }
    const keys=pool.map(s=>s.key)
    if(keys.includes('finance')&&keys.includes('planning')&&/\b(?:mess|chaos|chaotic|too much)\b/.test(line))
      add('There’s a lot to keep track of there. Which part would you happily hand off?')
    for(const pair of world.pairs??[])if(pair.themes.every(t=>keys.includes(t)))add(pair.question)
    if(keys.includes('ease')&&pool.length>1)add('When you start to unwind, what’s the first thing you notice changing?')
    if(specific&&!person&&!negative.test(line)&&!state.asked.slice(-3).some(p=>p.text.includes('draws you in'))&&
      !pool.some(s=>s.priority>=2)){
      const previous=state.evidence.filter(e=>!e.hidden&&e.turn<state.turn&&e.turn>state.turn-4&&e.value>0&&!negative.test(clean(e.quote))).reverse()
      const related=previous.find(e=>records.some(r=>r.group===e.group)&&!state.skipped.has(e.axis))
      const before=related&&detail(related.quote,world).specific
      if(before&&!before.startsWith('your ')&&before!==specific&&!state.asked.slice(-3).some(p=>p.text.startsWith('Earlier you mentioned'))){
        add('Earlier you mentioned '+before+'. How does '+specific+' compare for you?')
      }
      if(/\b(?:like|enjoy|love|favorite|favourite|look forward to)\b/.test(line))
        add('What is it about '+specific+' that draws you in?')
      else if(!state.asked.slice(-3).some(p=>p.text.startsWith('How did you get into'))&&!/\b(?:last|used to|recently|years|started|began|just|since|finally|led me|every day|all day|all night|already|inspired by|working on|learning algorithms)\b/.test(line))
        add('How did you get into '+specific+'?')
    }
    for(const s of pool){
      if((s.key==='tutor'||s.key==='teaching')&&line.includes('myself'))continue
      if(s.key==='book'&&/\b(?:read up|reading up|research|studying|study|everything i can|articles)\b/.test(line)){
        add('What’s something you’ve come across that made you want to keep digging?')
        continue
      }
      if(s.key==='planning'&&/\b(?:mess|chaos|chaotic|too much)\b/.test(line))add('What would you happily stop keeping track of?')
      add(s.question)
      add(s.follow)
    }
    if(!options.length)return
    return {question:options[0]}
  }
  function themes(axes){
    if(!prompts)return []
    const items=axes.filter(a=>!a.mixed).flatMap(a=>a.history.filter(e=>!e.hidden&&e.value>0))
      .sort((x,y)=>y.turn-x.turn||y.weight-x.weight)
    const result=[]
    for(const e of items){
      if(result.some(t=>t.turn===e.turn)||negative.test(clean(e.quote)))continue
      const {topic}=detail(e.quote,prompts)
      if(!topic||result.some(t=>t.topic===topic))continue
      result.push({turn:e.turn,topic})
      if(result.length===3)break
    }
    return result.map(t=>t.topic).reverse()
  }
  return {situation,themes}
}
