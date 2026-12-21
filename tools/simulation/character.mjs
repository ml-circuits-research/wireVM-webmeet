// Offline guidance for a fictional visitor. In plan order, describe the two
// ends of each public dimension without copying questionnaire examples.
import assert from 'node:assert/strict'
import {definitions} from '../interview/sol.mjs'

const directions={
  lead:['contributing as a specialist while someone else directs the work','setting direction for a group'],
  team:['working on your own','working alongside others'],
  craft:['moving across several fields','going deeply into one specialty'],
  execute:['exploring possibilities early in a project','getting a finished result out on time'],
  mentor:['spending spare time on your own practice','passing skills on to beginners'],
  adaptive:['keeping reliable work routines','improvising when plans change'],
  mediate:['debating disagreements openly','helping opposing sides hear one another'],
  social:['getting your energy back alone','getting energy from meeting people'],
  warmth:['saying what you think even when it stings','finding common ground with care for others’ feelings'],
  order:['leaving room for spontaneous decisions','making a schedule in advance'],
  steady:['feeling pressure long after an upset','staying calm under pressure'],
  open:['returning to familiar pastimes and ideas','trying unfamiliar experiences and ideas'],
  practical:['thinking through ideas rather than handling tools','making or fixing physical things'],
  inquiry:['applying an established solution','conducting investigations to find out what works'],
  creative:['following a known design','making original art, designs or stories'],
  helping:['taking tasks you can do independently','spending free time supporting other people'],
  enterprise:['working out of sight of the sales pitch','persuading people or negotiating terms'],
  systems:['avoiding paperwork when possible','keeping orderly records and tracking details'],
  movement:['choosing restful pastimes','taking part in sports or physical activity'],
  nature:['spending free time indoors','spending free time out in nature'],
  travel:['staying close to home','visiting unfamiliar places'],
  initiative:['waiting for clear instructions before starting','starting projects on your own initiative'],
  risk:['protecting a dependable income','taking calculated financial risks'],
  experiment:['planning carefully before anyone sees a trial version','letting people try early versions and using feedback'],
  opportunity:['building what interests you personally','asking what customers need before deciding what to build'],
  persist:['moving on when a project stalls','sticking with an idea through setbacks'],
  resource:['securing staff and funds before starting','getting started with borrowed or improvised resources'],
  autonomy:['valuing membership in a close group','valuing independence in your choices'],
  care:['expecting people to take care of themselves','putting loved ones’ needs first'],
  fairness:['rewarding people according to individual performance','making sure everyone gets a fair chance'],
  security:['choosing adventure and change','valuing a stable and predictable life'],
  achievement:['being content with an uncompetitive life','pursuing ambitious and difficult goals'],
  purpose:['working toward personal goals','wanting your work to benefit wider society'],
  agency:['seeing luck and circumstances as decisive','believing your choices can change the outcome'],
  trust:['waiting for people to earn trust','assuming good intentions from the outset'],
  optimism:['expecting difficulties and preparing for setbacks','expecting things to get better'],
  perspective:['sticking to convictions in the face of disagreement','reconsidering your view in light of new evidence'],
  community:['crediting individual effort for social progress','seeing cooperation as a way to solve shared problems'],
  horizon:['concentrating on the immediate future','considering consequences for future generations'],
  reading:['preferring to watch or listen instead of reading books','reading books and essays for pleasure'],
  arts:['spending little time on art or performance','making time for music, film, theatre or visual art'],
  science:['relying on everyday experience with little interest in science','following science and how the natural world works'],
  humanities:['focusing on present issues with little interest in history','exploring history, philosophy and how societies change'],
  learning:['relying on skills you already have','teaching yourself new subjects and skills'],
  languages:['using translations in your own language','learning and using other languages'],
  media:['spending little time on documentaries or podcasts','watching documentaries or listening to long interviews'],
  reasoning:['going by your first instinct','checking sources and comparing competing accounts']
}
const experience={
  sales:'winning paying customers or negotiating contracts',
  money:'managing business budgets and cash flow',
  people:'hiring or supervising staff',
  product:'launching products or choosing service features',
  operations:'managing day-to-day operations or suppliers',
  marketing:'running advertising campaigns',
  retention:'dealing with customer complaints, refunds or renewals'
}

export function describe(id,score){
  assert([1,2,4,5].includes(score))
  if(Object.hasOwn(experience,id)){
    const extent={1:'No experience',2:'Little experience',4:'Some experience',5:'Extensive experience'}
    return extent[score]+' '+experience[id]
  }
  const strength=score===1||score===5?'Strong tendency':'Slight tendency'
  return strength+' toward '+directions[id][Number(score>3)]
}

export function character(reference){
  assert.equal(definitions.length,54)
  assert.equal(Object.keys(reference).length,definitions.length)
  return definitions.map(({id})=>describe(id,reference[id]))
}
