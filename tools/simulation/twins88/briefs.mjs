// Directions to a writer, not text to send to the visitor or to the training reader.
const people=[
  'night bus driver','ceramics student','theatre volunteer','new shop owner','software tester',
  'community gardener','school librarian','apprentice baker','parent returning to work','tutor',
  'film student','lifeguard','lab assistant','retired carpenter','freelance illustrator',
  'exchange student','caregiver','local historian','market stall holder','hiking guide',
  'mechanic','book club organiser','undergraduate','freelance translator','new team lead',
  'musician','amateur runner','cinema usher','restaurant manager','retired nurse',
  'college applicant','photo editor','museum guide','bike courier','maths teacher','tourist'
]
const arrival=[
  'quiet moment before work','late train','coffee with a friend','first minute on a new phone',
  'trying a link shared by family','waiting in a queue','late evening at home','weekend downtime',
  'between appointments','rainy afternoon','shared library desk','reconnecting after a long day',
  'early at a station','waiting for a call','break in a busy kitchen','walking home',
  'just finished lunch','airport delay','public bench','early morning at home',
  'a noisy cafe','a workshop break','end of a shift','nearby friend looking on'
]
const styles=[
  'warm','cautious','amused','matter of fact','a little distracted','unsure how to begin',
  'energetic','brief and informal','pleasantly surprised','dry humour','very polite',
  'rushed','soft-spoken','mildly skeptical','relaxed','excited','reserved','plain spoken',
  'tentative','friendly','bemused','conversational','cheerful','lightly self-conscious'
]
const lengths=['very brief','one sentence','casual fragment','brief with a reason','a little scene in two sentences']
const goals={
  greet:['first contact','check someone is there','break the ice','arrival on a recommendation',
    'begin without a task','curious new visitor','try the chat box','friendly introduction'],
  interview:['learn about personal strengths','understand a habit','reflect on choices','hear a different perspective',
    'explore interests','discover priorities','try a self-discovery interview','prepare for a change',
    'review motivations','let the assistant lead a personal discussion','find a blind spot','name personal values'],
  knowledge:['settle a friendly disagreement','check a memory','explain to a child','prepare a quiz',
    'check an illustration caption','answer a question from a friend','personal curiosity','study break',
    'write a short note','check a claim','prepare for a class','check a crossword clue']
}
const relation={
  'kb.legs/direction.value':'number of legs',
  'kb.habitat/direction.value':'natural habitat',
  'kb.habitat/direction.in':'animals living in this habitat',
  'kb.eats/direction.out':'food eaten by this animal',
  'kb.eats/direction.in':'animals that eat this food',
  'kb.baby/direction.value':'name for the young of this animal',
  'kb.sound/direction.value':'sound made by this animal',
  'kb.population/direction.value':'population estimate on file for this country, no year',
  'kb.capital/direction.out':'capital city of this country',
  'kb.capital/direction.in':'country with this city as capital',
  'kb.country/direction.out':'country where the city is located',
  'kb.next/direction.out':'next day of the week'
}
export function brief(category,calls,r){
  const pick=a=>a[r(a.length)]
  const item={category,person:pick(people),setting:pick(arrival),tone:pick(styles),
    length:pick(lengths),purpose:pick(goals[category])}
  if(category==='knowledge'){
    const [{args:find},{args:get}]=calls
    item.term=decodeURIComponent(find.query.slice('literal.'.length).replaceAll('_','%'))
    item.relation=relation[get.field+'/'+get.direction]
    if(!item.term||!item.relation)throw Error('Unknown fact assignment')
  }
  return item
}

export const system=`Write original first messages in natural English. Each item is a different person visiting a chat for the very first time. Return only {"messages":[{"key":0,"say":"..."}]} with one item for every supplied key in order. Each say is ONE visitor message. Never write a reply.
A greet is only a social opening or a check that someone is there. No task, factual question, interview invitation, request to change a diagram, or self-assessment. An interview is an invitation for the assistant to start asking questions to get to know the visitor. Some invite it indirectly. Do not answer the interview yourself or assert a personal trait. A knowledge item asks just for the given relation about the term. Keep the term intact with the supplied spelling and case. No answer, extra question, suggestion, drawing request, request to explain a process or calculation.
Let the situation colour the voice. Do not mechanically describe the person, occupation, tone or setting. Most of these details can stay unspoken. Avoid default introductions and repeating the same question pattern. Mix quick unpolished messages with thoughtful or playful ones. No lists, headings or notes about the instructions.`
