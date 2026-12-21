// A stated intention can be worth remembering even when it establishes no
// experience. Keep the original fragment in tab memory, separate from scores.
const boundary=/\b(?:stop asking|stop profiling|change (?:the )?(?:subject|topic)|skip|pass on|private|forget|rather not|leave me alone|do not save|don['’]t save)\b/i
const instruction=/^(?:ask|know|find out|draw|connect|create a (?:chart|diagram|node)|rename|delete|remove|move|add|resize|undo|change|stop|skip|quit|pause|see|save|use|open|export|clear|tell you|talk|say|discuss|understand|learn about you|ask you|test you|try this)\b/i
const intention=/(?:^|[.!?;]\s*|\b(?:actually|honestly|someday|one day|deep down|really|but|and)\s+)((?:I (?:really |always |still |just )?(?:want|hope|dream|aspire|aim|plan)|I['’]d (?:love|like)|my (?:dream|goal|ambition) is) to ([^.!?;\n]+))([.?!;]|$)/i
const discussion=/\b(?:question|asking|ask me|interview|your point|your reply|your answer|what you mean|this chat|this conversation|you listening|are you (?:serious|real|curious)|why (?:would|do|did|are) you (?:ask|care|want to know))\b/i
const reaction=/\b(?:odd|strange|silly|dumb|real|stupid|serious|joke|pointless|boring|ridiculous|weird|irrelevant|personal|nonsense|terrible|bad|awkward|genuine|honest|repeating|already|again|why|what for|what['’]s the point|makes? no sense|you mean|you listening)\b/i
export function conversation(text,snapshot){
  if(!snapshot.active||boundary.test(text)||/["“”]|\b(?:my (?:sister|partner|brother|friend) (?:said|asked)|imagine|suppose|hypothetically)\b/i.test(text))return
  const small=text.trim().toLowerCase().replace(/[.!?]+$/,'')
  if(snapshot.asked&&/^(?:for example|can you give me an example|like what|what do you mean|too vague|be specific|something easier|i (?:don['’]t|do not) know|no idea|dunno|not sure)$/.test(small)){
    const previous=snapshot.current??''
    const questions=[
      'Try a small one. What’s the last thing that made you laugh, even a little?',
      'Let’s start with today. What’s one thing you’ve already told a friend, or might tell them later?',
      'What’s something you’d happily spend an extra ten minutes doing tonight?'
    ]
    if(/\b(?:plan|list|schedule|organized|calendar)\b/i.test(previous))questions.unshift('Say you’re off tomorrow. Is there already a list on the fridge, or will you decide after breakfast?')
    if(/\b(?:laugh|funniest|joke)\b/i.test(previous))questions.unshift('It could be a terrible pun or a moment when nobody could keep a straight face. What comes to mind?')
    if(/\b(?:team|work|project)\b/i.test(previous))questions.unshift('Think of your last day at work. What’s something you had to figure out on the spot?')
    if(/\b(?:model|research|experiment|lab|data)\b/i.test(previous))questions.unshift('Say you tried a tiny change and the whole experiment went sideways. Has anything like that happened to you?')
    if(/\b(?:recipe|dinner|cook|kitchen|breakfast)\b/i.test(previous))questions.unshift('Maybe a pancake that stuck to the ceiling or a meal everyone asked for again. Any kitchen stories?')
    if(/\b(?:model|algorithm|program|software)\b/i.test(previous)&&/\b(?:mistake|wrong|funny|funniest)\b/i.test(previous))
      questions.unshift('Imagine a photo app calling a sheep a cloud. What’s the weirdest result you’ve actually seen?')
    return {question:questions.find(q=>q!==previous)}
  }
  const match=text.trim().match(intention)
  if(match&&match[3]!=='?'&&match[2].length>=3&&match[2].length<=115&&!instruction.test(match[2])){
    const goal=match[1],detail=match[2].trim()
    if(/\b(?:you to|password|api key|secret|kill|die|suicide|hurt|harm)\b|https?:|@/i.test(detail))return
    const repeat=snapshot.goals?.includes(goal)
    const questions=[
      'Was there a moment that made you think “I want to '+detail+'”?',
      'What first made you want to '+detail+'?',
      'If you had an hour to try it this weekend, where would you start?'
    ]
    if(!repeat&&detail.length>40)questions[0]='What’s one little step you could take this week, even on a busy day?'
    return {goal,question:questions[repeat?1+snapshot.asked%2:0]}
  }
  if(text.length<=240&&discussion.test(text)&&reaction.test(text)&&!/^\s*(?:draw|rename|add|remove|connect|what is (?:a|the))\b/i.test(text)){
    const previous=snapshot.currentAxis
    const axis=snapshot.groups.flatMap(g=>g.axes).find(a=>a.id===previous)
    const last=axis?.history?.at(-1)
    const topic=last?.quote?.trim().replace(/[.!?]+$/,'')
    const why=topic&&topic.length<=75?'I was curious about what you meant by “'+topic+'”.':
      snapshot.asked?'I was trying to get a sense of what matters to you.':'I’m curious about what matters to you.'
    const question=['What would you rather I asked you about?', 'What’s been on your mind lately?', 'What’s the last thing that made you laugh?'][snapshot.asked%3]
    return {intro:why+' We can talk about something else.',question}
  }
}
