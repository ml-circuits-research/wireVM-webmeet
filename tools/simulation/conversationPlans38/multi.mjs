// One case per unordered pair. Additional triples cover every axis equally in each role.
import {contract} from './run.mjs'
import {dispatch} from './author.mjs'
import {rng,shuffled} from '../backward31/core.mjs'
import {assert} from '../profile31/common.mjs'
const random=rng('conversationPlans38-v1-multi')
const axes=shuffled(contract.bank,random)
const n=axes.length
assert.equal(n,54)
const contexts=[
  'Independent print shop', 'A parent organising a car share', 'Borrowing a neighbour’s tools',
  'An evening class', 'A museum rota', 'A school trip', 'Helping plan a wedding',
  'Changing jobs', 'A family café', 'Waiting for a train', 'A choir rehearsal', 'Starting a food stall',
  'Teaching someone to drive', 'An old cycling club', 'Sharing an office', 'A camper van project',
  'A first job after college', 'A student radio show', 'Rescuing a holiday plan', 'Renovating a flat',
  'A team spread across cities', 'Packing up a market stand', 'A small subscription business',
  'A family outing', 'Attending a trade fair', 'Working shifts at a theatre', 'A library event',
  'A town hall meeting', 'A wet weekend at home', 'Training for a club event',
  'New to the neighbourhood', 'An old family photo', 'An art supply store', 'A missed deadline',
  'A summer temp job', 'Starting a garden', 'A charity fundraiser', 'Trialling a new service',
  'The last month before retirement', 'A disagreement between friends', 'A sports team',
  'Time off between contracts', 'A stalled building project', 'A failed recipe', 'A local tour',
  'Helping a friend move', 'Going back to school', 'A rehearsal that went wrong', 'Weekend work at a bakery',
  'A design review', 'Running workshops', 'A trip home', 'A change at work', 'Making a film',
  'A garage sale', 'An awkward first client', 'A late delivery', 'A childhood habit',
  'A one-person business', 'A family visit', 'An experiment at home', 'Picking up an old hobby'
]
const voices=['Concise, like a phone reply','Quietly pleased','Thinking aloud','Dry, understated humour',
  'A practical explanation','Matter of fact, a little self-critical','Remembering something someone said',
  'A tiny anecdote with a consequence','Relaxed and conversational','A surprising but plausible detail',
  'One complex sentence if possible','Start in the middle of the story']
const combos=[]
// A regular tournament with evenly split antipodes. Each question is first 26 or 27 times.
for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
  const forward=(j-i<n/2)||(j-i===n/2&&i%2===0)
  combos.push(forward?[i,j]:[j,i])
}
const triples=[]
const key=arr=>[...arr].sort((a,b)=>a-b).join('.')
const occupied=new Set()
for(let round=0;round<10;round++){
  const offset=1+random(n-1),other=1+random(n-1)
  const batch=axes.map((_,i)=>[i,(i+offset)%n,(i+other)%n])
  if(other===offset||batch.some(b=>occupied.has(key(b)))||new Set(batch.map(key)).size!==n){round--;continue}
  triples.push(...batch)
  batch.forEach(b=>occupied.add(key(b)))
}
assert.equal(combos.length,1431)
assert.equal(new Set(combos.map(key)).size,1431)
assert.equal(new Set(triples.map(key)).size,540)
const items=[]
for(const deck of [combos,triples]){
  const degree=deck===combos?n-1:30
  const levels=axes.map(()=>shuffled(Array.from({length:degree},(_,i)=>i),random))
  const shift=axes.map(()=>random(5))
  for(const positions of shuffled(deck,random)){
    const primary=axes[positions[0]]
    const assignments=positions.map(i=>({axis:axes[i].id,score:1+(levels[i].pop()+shift[i])%5}))
    const traits=positions.map((i,j)=>({a:axes[i].low,b:axes[i].name,lean:assignments[j].score}))
    const id='multi.'+positions.length+'.'+key(positions)
    const input={question:primary.question,traits,possibleSetting:contexts[random(contexts.length)],
      voice:voices[random(voices.length)]}
    items.push({id,parent:positions.length===2?'multi.pair':'multi.triple',axis:primary.id,
      question:primary.question,assignments,input})
  }
  assert(levels.every(a=>a.length===0))
}
for(const {id} of axes){
  const subset=items.filter(t=>t.assignments.some(a=>a.axis===id))
  assert.equal(subset.length,83)
  const first=subset.filter(t=>t.axis===id).length
  assert([36,37].includes(first))
  for(let n=1;n<=5;n++){
    const count=subset.filter(t=>t.assignments.some(a=>a.axis===id&&a.score===n)).length
    assert(count===16||count===17)
  }
}
const system='Write a different fictional visitor for every item. Each visitor is already answering the given real interview question. Return exactly ONE JSON object {"messages":[{"key":0,"say":"..."}]} with every assigned key once and no other fields. English visitor replies only. No headings, interviewer dialogue, numerical ratings, trait lists or references to a test. In a single plausible story, give concrete behavioural evidence for ALL listed contrasts. On each contrast lean 1 means clearly the a side, 2 mildly a, 3 real evidence on BOTH sides in different situations, 4 mildly b, 5 clearly b. Experience in a business activity means actual first-hand experience relative to a novice. Never confuse low preference with incompetence. Answer the question directly, then naturally bring the other behaviour into the same scene. The setting is optional inspiration. Vary length, syntax, details, social settings, occupations and openings. Prefer about thirty to forty words. People speaking casually, no abstract moral or personality jargon. Do not repeat the question. No answers from the interviewer. Do not include examples or drafts. Return all assigned items in one array.'
dispatch('multiaxis38',shuffled(items,random),system)
