// Wording is grounded in the visible user message. A topic can guide the next
// question even if the detector has too little evidence to update a chart.
const clean=s=>s.toLowerCase().replaceAll('’',"'").replace(/\b([a-z]{2,})in'(?=\s|$|[.,!?])/g,'$1ing')
const future=/\b(?:next (?:year|week|month|season|spring|summer|autumn|fall|winter)|tomorrow|soon|upcoming|planning to|plan a|i plan to|i hope to|i'm going to|i want to|i'd like to|looking forward to|can't wait|will be|waiting for|results (?:come|are due))\b/
const negative=/\b(?:dislike|hate|avoid|loathe|dread|can't stand|no longer|(?:don't|do not|didn't|did not) (?:like|want|enjoy|love|care for)|not (?:a fan|keen|fond|great))\b/
const family=/\bmy (daughter|son|kids|children|twins|youngest|oldest|father|mother|dad|mom|mum|parents|niece|nephew|grandson|granddaughter|grandkids|grandchildren|baby)\b/
const moment=/\b(?:show|concert|match|game|recital|performance|tournament|play|event|practice|graduation|birthday|wedding)s?\b/
const conjunction=/\b(?:or|and|but|so|as|for|when|while|which|who|that|where|on|to|after|before|because|with|from|by|at|in|over|instead|than|through|without|until|next|since|behind|too|now|still|toward)\b/
const activity=/\b(?:learning to play|learning|teaching|coaching|leading|growing|drawing|translating|managing|cooking|baking|fixing|making|building|designing|studying|investigating|testing|researching|playing|reading|writing|creating|exploring|repairing|collecting|painting|helping|working on|looking into|trying out|practicing|practising|running|shaping|photographing|editing|mentoring|training|sharing|organizing|raising|starting|watching|sketching|tracking|selling|negotiating|restoring|composing|developing|solving)\b/
// Turn a volunteered first-person action into a compact reference. Only
// inflect an explicit verb, and keep the original spelling of its object.
const actions=new Map(Object.entries({
  fix:'fixing',write:'writing',teach:'teaching',coach:'coaching',lead:'leading',
  build:'building',restore:'restoring',repair:'repairing',create:'creating',
  draw:'drawing',study:'studying',read:'reading',watch:'watching',play:'playing',
  bake:'baking',cook:'cooking',sell:'selling',design:'designing',grow:'growing',
  mentor:'mentoring',test:'testing',collect:'collecting',manage:'managing',run:'running',
  paint:'painting',make:'making',explore:'exploring',organize:'organizing',learn:'learning',
  research:'researching',train:'training',photograph:'photographing',compose:'composing',
  negotiate:'negotiating',solve:'solving',practice:'practicing',track:'tracking',
  edit:'editing',develop:'developing',investigate:'investigating',translate:'translating'
}))
const action=/\b(?:i|we) (?:(?:usually|sometimes|never|often|just|really|don't|do not|like to|love to|prefer to|enjoy|still|also|mostly|now|always) ){0,3}([a-z]+) /i
const reference=(text,original)=>{
  if(/\b(?:he|she|they|someone else|my friend|my colleague|my partner|my sister|my brother)\b/.test(text))return
  const match=original.match(action)
  const verb=match?.[1]?.toLowerCase(),gerund=actions.get(verb)
  if(gerund){
    const start=match.index+match[0].length
    original=gerund+' '+original.slice(start)
    text=clean(original)
  }
  const relative=text.match(family)?.[1]
  if(relative)return 'your '+relative
  // Only keep a short activity phrase with its object. Drop trailing clauses
  // and fragments that would shift the speaker or make the phrase incomplete.
  for(const m of text.matchAll(new RegExp(activity,'g'))){
    if(/\b(?:machine|deep|reinforcement|language) $/.test(text.slice(0,m.index)))continue
    const tail=text.slice(m.index+m[0].length).split(/[,.:;!?—–\n]/,1)[0].split(conjunction,1)[0].trim()
    if(!/^[a-z][a-z -]{2,36}$/.test(tail)||tail.split(/\s+/).length>5)continue
    if(/^(?:up|out|into|myself|other people|anything|everything|little|nothing|less|more|half|against|at least|a lot|too|well|mostly|part time|full time|all|every|early|often|late|better|best|faster|quickly|longer|harder|slowly|whatever|through|back|forward|by|how|why|when|where|while|slow|fast|really|here|there)\b/.test(tail))continue
    if(/\b(i|me|myself|ourselves|us|you|he|her|his|their|they|my|our|it|this|those|them|someone|something|a|the|an|all|every|some|more|like|is|was|are|makes|has|can|how|why|what|would|alone|myself|really|just|lots|out|off|up|down|away|together|hard|until)\s*$/.test(tail))continue
    if(/\b(?:i|me|you|ourselves|myself|themselves|our|your|he|she|his|they|their|us|then|are|am|is|was|were|will|would|should|could|hate|love|want|have|my own|not|alone|rather|every|last|lately|recently|newly|enough|just|has|been|must|gets?|really|takes?|makes?|gives?|feels?|keeps?|helps?|matters?|means?|became|seems?|turns?|lasts?)\b/.test(tail))continue
    const cased=original.slice(m.index+m[0].length).trim().slice(0,tail.length)
    return m[0]+' '+(cased.toLowerCase()===tail?cased:tail).replace(/^my /i,'your ')
  }
}
function topics(text,prompts){
  const source=' '+text.replace(/\bi am\b/g,"i'm").replace(/[^a-z'-]+/g,' ')+' '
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
  return {line,pool,specific,topic:specific??pool.find(s=>s.key!=='joy')?.anchor}
}
export function others(text,prompts){
  const person=clean(text).match(/\bmy (friend|partner|sister|brother|boss|colleague|wife|husband|mother|father|daughter|son)\b/)?.[1]
  if(!person)return prompts.others
  return ['What do you and your '+person+' have in common there, if anything?',
    'How does your own experience compare with your '+person+'’s?']
}

// A connection changes wording only. It requires two different turns and
// never changes an axis, creates evidence or feeds predictions back in.
function connection(a,b,prompts){
  if(!a?.topic||!b?.topic||a.topic===b.topic||a.turn===b.turn)return
  const inGroup=(episode,group)=>episode.pool.slice(0,2).some(s=>group.includes(s.key))
  return prompts.connections?.find(({first,second})=>
    (inGroup(a,first)&&inGroup(b,second))||(inGroup(b,first)&&inGroup(a,second)))
}
const factualAbsence=/\b(?:haven't|have not|never|no experience|not yet|didn't|did not|don't have|do not have)\b/
function contrary(line,specific){
  if(/\b(?:not only|never miss|n't just|can't stop|never stop|don't just)\b/.test(line))return
  if(/\b(?:no longer|gave up|stopped)\b/.test(line))
    return specific?'What changed for you around the time you stopped '+specific+'?':'What changed for you along the way?'
  if(factualAbsence.test(line)&&!negative.test(line))return
  if(!negative.test(line)||/\b(?:but|although|instead|rather than|yet)\b/.test(line))return
  if(specific&&!specific.startsWith('your '))return 'What is it about '+specific+' that doesn’t work for you?'
  if(/\b(?:plan|planning|plans|routines?|schedule|calendars?)\b/.test(line))return 'How do you prefer to decide what happens next?'
  if(/\b(?:crowds|meetings|groups|parties|strangers|social|events|networking)\b/.test(line))return 'When do you feel most at ease around other people?'
  if(/\b(?:risk|risks|uncertainty|gamble)\b/.test(line))return 'What would you want to be able to count on before deciding?'
  if(/\b(?:managing|leading|leadership)\b/.test(line))return 'Where on a team would you feel most at home?'
  if(/\b(?:travel|traveling|travelling|trips|flights|flying)\b/.test(line))return 'How would you spend a few days off if you could stay close to home?'
  return 'What would you rather be doing?'
}
export function listener(){
  let prompts
  function situation(text,state,world,records){
    prompts=world
    const now=detail(text,world)
    const {line,pool,specific}=now
    now.turn=state.turn
    const used=q=>state.asked.some(p=>p.text===q)
    const options=[]
    const add=q=>{if(q&&!used(q))options.push(q)}
    const person=line.match(family)?.[1]
    const event=line.match(moment)?.[0]
    const pending=future.test(line)
    const mentions=state.evidence.filter(e=>!e.hidden&&!state.skipped.has(e.axis)&&e.value>0&&
      e.turn<state.turn&&e.turn>state.turn-5&&!negative.test(clean(e.quote))).reverse()
    const canMention=!state.asked.slice(-2).some(p=>p.text.startsWith('Earlier you mentioned'))
    const decline=contrary(line,specific)
    let contrast=!!decline
    if(negative.test(line)&&/\b(?:but|although|instead|yet)\b/.test(line)){
      const halves=text.split(/\b(?:but|although|instead|yet)\b/i).map(x=>detail(x,world))
      const yes=halves.find(h=>h.topic&&!negative.test(h.line)&&/\b(?:enjoy|love|like|prefer)\b/.test(h.line))
      const no=halves.find(h=>h.topic&&negative.test(h.line))
      if(yes&&no&&yes.topic!==no.topic){
        add('What does '+yes.topic+' give you that you don’t get from '+no.topic+'?')
        contrast=!!options.length
      }
    }else add(decline)
    if(factualAbsence.test(line)&&records.some(r=>r.value<0)&&!negative.test(line)){
      add('What experience would you like to try next, if any?')
      add('How does that part of the work get handled now?')
    }
    add(pool.find(s=>s.priority>=4)?.question)
    if(person&&/\b(?:teach|taught|teaching|helping|showing) (?:my|our|him|her|them)\b/.test(line))add('What would you like your '+person+' to discover along the way?')
    if(person&&event){
      if(/\b(?:show up|miss|watch|be there|attend|rearrang\w+|make time|early|never skip)\b/.test(line))
        add('You’re making room for your '+person+' in your schedule. What’s the part of being there that matters most to you?')
      add('What do you look forward to most about sharing that with your '+person+'?')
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
    if(/\b(?:proud|made my day|relieved|over the moon|elated|thrilled|finally managed|couldn’t be happier|couldn't be happier)\b/.test(line))
      add('What was the moment you knew you’d remember this?')
    if(/\b(?:teaching myself|self-taught|taught myself|teach myself|learning to)\b/.test(line)){
      add('What’s something you can do now that seemed out of reach when you started?')
    }
    const keys=pool.map(s=>s.key)
    if(keys.includes('finance')&&keys.includes('planning')&&/\b(?:mess|chaos|chaotic|too much)\b/.test(line))
      add('There’s a lot to keep track of there. Which part would you happily hand off?')
    for(const pair of world.pairs??[])if(pair.themes.every(t=>keys.includes(t)))add(pair.question)
    if(keys.includes('ease')&&pool.length>1)add('When you start to unwind, what’s the first thing you notice changing?')
    if(records.some(r=>r.value>0)&&canMention&&!negative.test(line)&&!pending){
      for(const e of mentions){
        const before={...detail(e.quote,world),turn:e.turn}
        const link=connection(before,now,world)
        if(link&&!state.asked.some(p=>p.text.endsWith(link.question))){
          add('Earlier you mentioned '+before.topic+'. '+link.question)
          break
        }
      }
    }
    if(specific&&!person&&!negative.test(line)&&!state.asked.slice(-3).some(p=>p.text.includes('draws you in'))&&
      !pool.some(s=>s.priority>=2)){
      const related=mentions.find(e=>records.some(r=>r.group===e.group))
      const before=related&&detail(related.quote,world).specific
      if(before&&!before.startsWith('your ')&&before!==specific&&canMention){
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
    return {question:options[0],contrast}
  }
  function history(axes,skipped=new Set()){
    if(!prompts)return []
    const items=axes.filter(a=>!a.mixed).flatMap(a=>a.history.filter(e=>!e.hidden&&!skipped.has(e.axis)))
      .sort((x,y)=>y.turn-x.turn||y.weight-x.weight)
    const result=[]
    for(const e of items){
      if(result.some(t=>t.turn===e.turn))continue
      const item=detail(e.quote,prompts)
      if(!item.topic||result.some(t=>t.topic===item.topic))continue
      item.negative=negative.test(item.line)
      if(item.negative&&(!item.specific||e.value>0))continue
      if(!item.negative&&e.value<0&&!item.pool.some(t=>['solitude','quiet','improvising'].includes(t.key)))continue
      result.push({...item,turn:e.turn})
      if(result.length===8)break
    }
    return result
  }
  function themes(axes,skipped){
    const stories=history(axes,skipped)
    const liked=stories.filter(s=>!s.negative)
    const disliked=stories.find(s=>s.negative)
    for(const [i,recent] of liked.entries()){
      for(const earlier of liked.slice(i+1)){
        const link=connection(earlier,recent,prompts)
        if(link)return {a:earlier.topic,b:recent.topic,possibility:link.possibility}
      }
    }
    if(disliked&&liked.length)return {a:liked[0].topic,declined:disliked.topic}
    const [a,b,c]=liked.slice(0,3).map(s=>s.topic).reverse()
    return {a,b,c,declined:disliked?.topic}
  }
  return {situation,themes}
}
