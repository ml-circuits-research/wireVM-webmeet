import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {dataset} from '../../models/common/release.mjs'
import {reflections} from '../../wireVMTools/profiling/discovery/reflections.mjs'
import {nextQuestion} from '../../wireVMTools/profiling/discovery/questions.mjs'

const world=async name=>JSON.parse(await readFile(join(dataset,'worlds/profiling/discovery',name+'.json')))
const prompts=await world('prompts')
const speak=reflections(await world('reflections'),()=>.3)
const fresh=()=>({asked:[],turn:0,skipped:new Set(),evidence:[],context:new Map(),links:[]})
const reply=(text,s=fresh(),records=[])=>speak.situation(text,s,prompts,records)?.question

test('each situation pairing has two distinct known topics and a single question',()=>{
  const topics=new Set(prompts.situations.map(t=>t.key))
  assert.equal(topics.size,prompts.situations.length)
  for(const {themes,question} of prompts.pairs){
    assert.equal(new Set(themes).size,2)
    assert.ok(themes.every(t=>topics.has(t)))
    assert.equal(question.split('?').length,2)
  }
  assert.equal(new Set(prompts.uncertain).size,4)
})

test('distinguish a future plan from a memory, a relative from the speaker, and self-study from teaching',()=>{
  assert.match(reply('Next spring I plan to travel by train.'),/trip/)
  assert.match(reply('The results of our experiment are due tomorrow.'),/results come in/)
  assert.match(reply('I’m leaving work early to watch my daughter’s concert.'),/your daughter/)
  assert.match(reply('I taught myself to make bread.'),/you can do now/)
  assert.match(reply('I am exhausted from working nights.'),/tiring/)
  assert.match(reply('Big crowds drain me.'),/ease/)
  assert.ok(speak.others('My sister loves to draw.',prompts).every(q=>q.includes('sister')))
})

test('use distinct details from related turns, ignore hidden evidence in callbacks and reviews',()=>{
  const s=fresh()
  const earlier={turn:1,axis:'creative',group:'interests',quote:'I enjoy painting landscapes.',value:.6,weight:.7}
  const current={turn:2,axis:'practical',group:'interests',quote:'I love repairing watches.',value:.7,weight:.6}
  s.evidence=[earlier,current]
  s.turn=2
  const call=reply(current.quote,s,[current])
  assert.match(call,/painting landscapes/)
  assert.match(call,/repairing watches/)
  s.asked.push({text:call})
  assert.notEqual(reply(current.quote,s,[current]),call)
  const review=()=>speak.review([{history:s.evidence}])
  assert.match(review(),/painting landscapes and repairing watches/)
  earlier.hidden=true
  assert.doesNotMatch(review(),/landscapes/)
  assert.match(review(),/repairing watches/)
  s.asked=[]
  assert.doesNotMatch(reply(current.quote,s,[current]),/landscapes/)
})

test('a wire prediction without topic vectors can ask a question and avoid repeating a custom question',()=>{
  const s=fresh()
  const q={axis:'team',key:'team.0',topic:0,angle:0,text:'What did you decide together?'}
  const suggest=()=>nextQuestion(s,[q],[{axis:{id:'team'},topics:[],relevance:.8}],{hints:new Map(),estimates:new Map()})
  assert.equal(suggest(),q)
  s.asked.push({key:'follow',text:q.text})
  assert.equal(suggest(),undefined)
})
