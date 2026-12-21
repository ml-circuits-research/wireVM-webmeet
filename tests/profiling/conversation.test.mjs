import test from 'node:test'
import assert from 'node:assert/strict'
import {conversation} from '../../wireVMTools/profiling/discovery/conversation.mjs'
const base={groups:[],active:true,asked:0,goals:[]}
test('a question about the interview asks the user for direction',()=>{
  const cue=conversation('Why would you ask me such a strange question?',base)
  assert.ok(cue.question.endsWith('?')&&cue.intro)
  assert.equal(cue.goal,undefined)
})
test('a personal aim survives a preceding question without implying work experience',()=>{
  const cue=conversation('Are you really interested? I hope to run my own workshop.',base)
  assert.equal(cue.goal,'I hope to run my own workshop')
  assert.match(cue.question,/run my own workshop/)
  assert.notEqual(conversation(cue.goal,{...base,goals:[cue.goal]}).question,cue.question)
})
test('skip or pause, quotations, requests and factual questions retain their ordinary handling',()=>{
  for(const text of ['I want to draw a map.','I want to change the subject.','I want to know the capital of Spain.', 'She said “I want to run a marathon.”','What is a rhetorical question?','Stop asking personal questions.']){
    assert.equal(conversation(text,base),undefined,text)
  }
  assert.equal(conversation('I hope to run a charity.',{...base,active:false}),undefined)
})

test('a request for an example makes the current question concrete without inferring a trait',()=>{
  const cue=conversation('Like what?',{...base,asked:1,current:'How do you plan the day?'})
  assert.match(cue.question,/fridge/)
  assert.equal(cue.goal,undefined)
  assert.equal(conversation('Like what?',{...base,active:false}),undefined)
})
