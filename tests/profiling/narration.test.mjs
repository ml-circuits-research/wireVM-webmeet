import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {dataset} from '../../models/common/release.mjs'
import {reflections} from '../../wireVMTools/profiling/discovery/reflections.mjs'
import {nextQuestion} from '../../wireVMTools/profiling/discovery/questions.mjs'
import {discovery} from '../../wireVMTools/profiling/discovery/session.mjs'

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

test('a review connects volunteered examples and drops an association after a skip or a dismissal',()=>{
  const s=fresh()
  s.turn=5
  const link={axis:'learning',value:.6,turn:1,group:'culture',weight:.8,quote:'I am learning Japanese.'}
  const other={axis:'mentor',value:.8,turn:5,group:'work',weight:.75,quote:'I teach beginners.'}
  s.evidence=[link,other]
  const axes=[link,other].map(e=>({id:e.axis,history:[e]}))
  const q=reply(other.quote,s,[other])
  assert.match(q,/Japanese/)
  const summary=speak.review(axes,s)
  assert.match(summary,/learning Japanese and teaching beginners/)
  assert.match(summary,/both sides of learning/)
  assert.equal(summary.split('?').length,2)
  s.skipped.add('learning')
  assert.doesNotMatch(speak.review(axes,s),/Japanese|both sides/)
  link.hidden=true
  s.skipped.clear()
  assert.doesNotMatch(speak.review(axes,s),/Japanese|both sides/)
})

test('a dislike is specific and distinct from a lack of experience',()=>{
  const dislike=reply('I dislike negotiating rates.')
  assert.match(dislike,/negotiating rates/)
  assert.doesNotMatch(dislike,/draws you|come back|favorite/)
  const s=fresh()
  const absent=speak.situation('I have never negotiated a sale.',s,prompts,[{value:-.6}]).question
  assert.doesNotMatch(absent,/dislike|least|part of the negotiation|rather be doing/)
  const both=reply('I like repairing radios but I hate selling radios.')
  assert.match(both,/repairing radios/)
  assert.match(both,/selling radios/)
  assert.equal(both.split('?').length,2)
})

test('review connections use topics that exist in the world',()=>{
  const topics=new Set(prompts.situations.map(s=>s.key))
  for(const {first,second,question,possibility} of prompts.connections){
    assert.ok(first.length&&second.length)
    assert.ok([...first,...second].every(key=>topics.has(key)))
    assert.equal(question.split('?').length,2)
    assert.doesNotMatch(possibility,/\?/)
  }
})

test('a proposed question about an uncertain goal does not become evidence',async()=>{
  const groups=await world('axes')
  const axes=groups.flatMap(g=>g.axes.map(a=>({...a,group:g.id})))
  const game=discovery({mode:'toolVSS',contract:{message:{'tool.profile-assess':'x'}},groups,prompts,
    links:await world('links'),reflections:await world('reflections'),model:{axes,estimate:()=>new Map()},random:()=>.2})
  const question='Where would you like to start?'
  const result=game.respond('Maybe I would like to teach.',{op:'tool.profile-assess',intro:'We can explore that.',question,proposals:[]},'wireVSS')
  assert.equal(result.text,'We can explore that. '+question)
  assert.equal(result.profile.turn,0)
  assert.equal(result.profile.current,question)
  assert.deepEqual(result.records,[])
})

test('follow an explicit feeling without mistaking a future event or a negation for success',()=>{
  assert.match(reply('I am so proud of my son today.'),/proud of your son/)
  assert.match(reply('I just passed the final exam.'),/Congratulations/)
  assert.match(reply('I felt relieved when we heard the news.'),/weight off/)
  assert.match(reply('I can’t wait for our vacation next week.'),/arrive/)
  assert.doesNotMatch(reply('I have an exam next week.')??'',/Congratulations/)
  assert.doesNotMatch(reply('I am not proud of my son today.')??'',/sound proud/)
})

test('an unfinished anecdote gets a concrete follow-up and a different second invitation',()=>{
  const state=fresh()
  const first=reply('Two friends and I started a repair club.',state)
  assert.match(first,/Who first/)
  state.asked.push({key:'context',text:first})
  assert.notEqual(reply('We started a repair club together.',state),first)
  assert.match(reply('And then it was a total mess.',state),/then what happened/)
  assert.deepEqual(state.evidence,[])
})

test('a short disclosed scene can lead a follow-up without becoming a permanent quote',async()=>{
  const {sceneQuestion}=await import('../../wireVMTools/profiling/discovery/scenes.mjs')
  const s=fresh()
  const example='Last summer I built my own canoe. It was the first thing I had made without a pattern.'
  const q=sceneQuestion(example,s)
  assert.match(q,/Last summer I built my own canoe/)
  s.asked.push({text:q})
  assert.equal(sceneQuestion(example,s),undefined)
  assert.equal(sceneQuestion('My friend said I build canoes when she came over to visit us last spring.',fresh()),undefined)
  assert.equal(sceneQuestion('I kept a private folder where I wrote my first series of short stories.',fresh()),undefined)
  assert.doesNotMatch(reply('I am used to traveling alone and making all the arrangements myself.')??'',/as a child|sound or a smell/)
})

test('an accidental repeated word does not get quoted back to the speaker',async()=>{
  const {sceneQuestion}=await import('../../wireVMTools/profiling/discovery/scenes.mjs')
  assert.equal(sceneQuestion('I went went sailing on Saturday. The wind was a bit stronger than expected.',fresh()),undefined)
})
