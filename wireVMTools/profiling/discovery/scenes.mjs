// Follow a short autobiographical detail in the current message. Exact
// quotations keep the speaker's point of view. They never assign a trait.
const privateTopic=/[\p{N}]{5}|@|https?:|["“”]|\b(?:private|secret|password|phone number|bank account|abuse|grief|died|violence|injury|assault|diagnosis|death|suicide|trauma|divorce|depressed|hospital|loss|grieving|my address)\b/iu
const speaker=/\b(?:i|my|we|our|me)\b/i
const past=/\b(?:was|were|went|made|started|decided|moved|took|tried|built|drove|taught|spent|bought|joined|changed|found|met|asked|saw|gave|heard|left|learned|learnt|worked|kept|sent|said|wrote|chose|noticed|happened|managed|ended up)\b/i
const joint=/\b(?:we|us|our|team|together|partner|family|friends?|colleagues?|roommates?)\b/i
const repeated=/\b(?:always|every|often|usually|most days|tend to|mostly|regularly|keep|used to|each|generally|whenever)\b/i
const preference=/\b(?:prefer|favorite|favourite|enjoy|rather|instead|interested|love|happiest|like|suits me|look forward|matters to me|care about|drawn to)\b/i
const turn=/\b(?:but|except|although|instead|rather than|until|even though|then|finally|actually|ended up|in the end)\b/i
const reason=/\b(?:because|so that|that's why|that’s why|means i|helps me|lets me)\b/i
const reservation=/\b(?:not|no|never|don't|don’t|wouldn't|wouldn’t|isn't|isn’t|rarely|hardly|avoid|hate)\b/i
const sensitive=/\b(?:said|says|thinks|told me|asked me|if i|if we|wish|wonder|could|would like to|might|perhaps|maybe)\b/i
function anchor(text){
  const parts=text.split(/[;.!?\n]+|,\s+(?=(?:i|we|my|our)\b)/i).map(s=>s.trim())
  const options=[]
  for(const piece of parts){
    const value=piece.replace(/^(?:and|but|though|so|then|actually|honestly)[, ]+/i,'')
    // Avoid quoting typing stutters back to someone. A regular topic
    // question remains available even if no clean excerpt survives.
    if(!speaker.test(value)||sensitive.test(value)||/\b([a-z]+)\s+\1\b/i.test(value))continue
    if(!/^(?:i|we|my|our|when|sometimes|every|usually|most|last|in|at|on|after|before|these days|for me)\b/i.test(value))continue
    const clause=value.split(/,\s+(?:so|and|when|then|which)\s+|\s+(?:because|but|so that|although|whereas|even though|and then|so i|and i|and we|while i)\s+/i)[0].replace(/,$/,'')
    if(clause.length<15||clause.length>74||clause.split(/\s+/).length<4||!speaker.test(clause))continue
    if(/\b(?:it|that|this|them|there|these|those|something|everything|anything|someone|doing|rather|much|to|up|for|of|than|too|as|the|my|a|and|what|when|if|how|like)$/i.test(clause))continue
    if(reservation.test(clause)&&parts.length>1)continue
    options.push({clause,weight:2*Number(preference.test(clause))+2*Number(past.test(clause))+Number(repeated.test(clause))+Number(!reservation.test(clause))})
  }
  return options.sort((a,b)=>b.weight-a.weight)[0]?.clause
}

export function sceneQuestion(text,state){
  if(text.length<52||text.includes('?')||privateTopic.test(text)||!speaker.test(text))return
  const recent=state.asked.slice(-2).map(q=>q.text)
  if(recent.some(q=>q.includes('“')||q.startsWith('Earlier you mentioned')))return
  const detail=anchor(text)
  if(!detail||state.asked.some(q=>q.text.includes(detail)))return
  const options=[]
  if(preference.test(detail)&&!reservation.test(detail)){
    if(joint.test(detail))options.push('What do you each bring to it?')
    if(repeated.test(text))options.push('If I tagged along for a day, what would I get to see you do?')
    options.push('What happened the last time you got to do that?','What got you started?')
  }
  if(past.test(detail)){
    if(joint.test(detail))options.push('Who else was there, and what did they say?')
    options.push('What happened next?','What do you remember most clearly about that day?')
  }
  if(reason.test(text))options.push('Can you remember a time that made a real difference?')
  if(repeated.test(detail))options.push('How did that become a regular thing?','What did that look like last time?')
  if(turn.test(text)&&!reservation.test(detail))options.push('What happened just before that?')
  if(!options.length&&!reservation.test(detail))options.push('What’s a little moment from that you’d tell a friend about?')
  const follow=options.find(q=>!state.asked.some(a=>a.text.endsWith(q)))
  if(!follow)return
  const cues=['You said “'+detail+'”. ','I’m curious about “'+detail+'”. ','“'+detail+'” caught my ear. ']
  return cues[state.asked.filter(a=>a.text.includes('“')).length%cues.length]+follow
}
