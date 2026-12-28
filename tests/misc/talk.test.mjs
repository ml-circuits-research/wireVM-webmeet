// Tests for smallTalk reply composition (wireVMTools/misc/talk.mjs and talk-book.mjs).
import test from 'node:test'
import assert from 'node:assert/strict'
import {compose,composeReply,formatAbout,talkLabels} from '../../wireVMTools/misc/talk.mjs'
import book from '../../wireVMTools/misc/talk-book.mjs'

const countSentences=s=>s.replace(/\.{2,}/g,'.').split(/[.!?]+/).map(x=>x.trim()).filter(Boolean).length
const countQuestions=s=>(s.match(/\?/g)??[]).length
const wordCount=s=>s.trim().split(/\s+/).filter(Boolean).length

test('compose is deterministic for the same seed and varies across seeds',()=>{
  const choice={act:'good-news',topic:'work',tone:'cheerful',move:'more',field:null}
  const a=compose(choice,{seed:42,known:{name:'Ana'}})
  const b=compose(choice,{seed:42,known:{name:'Ana'}})
  assert.deepEqual(a,b)
  const replies=new Set([1,2,3,4,5,6,7,8].map(seed=>compose(choice,{seed}).reply))
  assert(replies.size>1,'Expected variation across seeds')
})

test('compose accepts SOP-prefixed atoms as well as plain label strings',()=>{
  const a=compose({act:'act.sympathy',topic:'topic.sleep',tone:'tone.low',move:'move.comment',field:null},{seed:7})
  const b=compose({act:'sympathy',topic:'sleep',tone:'low',move:'comment',field:null},{seed:7})
  assert.equal(a.reply,b.reply)
  assert.deepEqual(a.parts,b.parts)
})

test('reply stays within at most two sentences and one question across all acts and moves',()=>{
  for(const act of talkLabels.acts){
    const allowed=book.movesAfterAct[act]
    for(const move of allowed){
      const field=move==='ask'?'city':null
      const res=compose(
        {act,topic:'work',tone:'neutral',move,field},
        {seed:13,known:{work:'nurse',hobby:'chess',likes:'jazz',goal:'learn the violin'}}
      )
      assert(res.reply.length>0,`Empty reply for ${act}/${move}`)
      assert(countSentences(res.reply)<=2,`Too many sentences (${countSentences(res.reply)}) for ${act}/${move}: ${res.reply}`)
      assert(countQuestions(res.reply)<=1,`Too many questions (${countQuestions(res.reply)}) for ${act}/${move}: ${res.reply}`)
    }
  }
})

test('did=changed emits one short beside clause with no question and resets talk streak',()=>{
  const res=compose(
    {act:'thanks',topic:'drawing',tone:'cheerful',move:'back',field:null},
    {seed:5,did:'changed',talk:4}
  )
  assert.equal(countSentences(res.reply),1)
  assert.equal(countQuestions(res.reply),0)
  assert(wordCount(res.reply)<=5,`Expected <=5 words beside drawing, got: ${res.reply}`)
  assert.equal(res.parts.line,null)
  assert.equal(res.parts.move,null)
  assert.equal(res.state.talk,0)
  assert(res.receipt.some(r=>r.rule==='beside-drawing'))
})

test('a fact already known is never asked and receipt records the change',()=>{
  const res=compose(
    {act:'interest',topic:'place',tone:'neutral',move:'ask',field:'city'},
    {seed:19,known:{city:'Cluj'}}
  )
  assert.notEqual(res.choice.move,'ask')
  assert.equal(res.choice.field,null)
  assert(res.receipt.some(r=>r.rule==='known-fact-not-asked'&&r.field==='city'))
})

test('move ask without a field falls back and records receipt',()=>{
  const res=compose(
    {act:'interest',topic:'work',tone:'neutral',move:'ask',field:null},
    {seed:3}
  )
  assert.notEqual(res.choice.move,'ask')
  assert(res.receipt.some(r=>r.rule==='ask-without-field'))
})

test('a piece is not said twice in a conversation before pool exhaustion',()=>{
  let state={seed:101}
  const seen=new Set()
  for(let i=0;i<6;i++){
    const res=compose(
      {act:'interest',topic:'music',tone:'neutral',move:'more',field:null},
      {...state,talk:0,questionStreak:0}
    )
    for(const id of Object.values(res.parts).filter(Boolean)){
      assert(!seen.has(id),`Piece ${id} repeated on turn ${i}`)
      seen.add(id)
    }
    state=res.state
  }
})

test('a known fact is used at most once in four replies',()=>{
  const known={city:'Leeds',work:'nurse',hobby:'chess',likes:'jazz',goal:'learn the violin',name:'Sam'}
  const r0=compose({act:'interest',topic:'work',tone:'neutral',move:'recall',field:null},{seed:11,known,turn:0})
  assert.equal(r0.choice.move,'recall')
  assert.equal(r0.state.lastFactUse,0)
  // Turns 1, 2, 3 must reject recall due to fact cooldown
  for(let t=1;t<=3;t++){
    const rt=compose(
      {act:'interest',topic:'work',tone:'neutral',move:'recall',field:null},
      {...r0.state,known,turn:t,talk:0}
    )
    assert.notEqual(rt.choice.move,'recall',`Recall allowed too soon on turn ${t}`)
    assert(rt.receipt.some(r=>r.rule==='fact-cooldown'))
    assert.equal(rt.state.lastFactUse,0)
  }
  // Turn 4 allows recall again
  const r4=compose(
    {act:'interest',topic:'work',tone:'neutral',move:'recall',field:null},
    {...r0.state,known,turn:4,talk:0}
  )
  assert.equal(r4.choice.move,'recall')
  assert.equal(r4.state.lastFactUse,4)
})

test('after three replies of talk in a row move offer is preferred where allowed',()=>{
  const res=compose(
    {act:'interest',topic:'garden',tone:'cheerful',move:'more',field:null},
    {seed:23,talk:3}
  )
  assert.equal(res.choice.move,'offer')
  assert(res.receipt.some(r=>r.rule==='talk-streak-offer'))
  assert.equal(countQuestions(res.reply),1)
  // On farewell, offer is not allowed by movesAfterAct, so it must not switch to offer
  const bye=compose(
    {act:'farewell',topic:'day',tone:'cheerful',move:'close',field:null},
    {seed:23,talk:4}
  )
  assert.equal(bye.choice.move,'close')
})

test('after two questions in a row, question moves switch to comment, recall or none',()=>{
  const res=compose(
    {act:'interest',topic:'books',tone:'neutral',move:'more',field:null},
    {seed:31,talk:1,questionStreak:2,lastQuestion:'What happened next?'}
  )
  assert(['comment','recall','none'].includes(res.choice.move))
  assert.equal(countQuestions(res.reply),0)
  assert.equal(res.state.lastQuestion,null)
  assert.equal(res.state.questionStreak,0)
  assert(res.receipt.some(r=>r.rule==='question-streak'))
})

test('sensitive topics health, money, grief and harm get warm fixed lines with no jokes or offers',()=>{
  for(const topic of ['health','money','grief','harm']){
    const res=compose(
      {act:'sympathy',topic,tone:'playful',move:'offer',field:null},
      {seed:9,talk:4}
    )
    assert.notEqual(res.choice.tone,'playful')
    assert.notEqual(res.choice.move,'offer')
    assert(res.parts.line!==null,`Expected sensitive line for ${topic}`)
    assert(!res.reply.includes('!'),`Unexpected exclamation on sensitive topic ${topic}: ${res.reply}`)
    assert(res.receipt.some(r=>r.rule==='sensitive-tone'))
    assert(res.receipt.some(r=>r.rule==='sensitive-no-offer'))
  }
  // Sensitive agreement uses fixed warm line without taking sides
  const agr=compose({act:'agreement',topic:'health',tone:'neutral',move:'comment',field:null},{seed:4})
  assert.equal(agr.parts.reaction,null)
  assert(agr.parts.line!==null)
  assert(agr.receipt.some(r=>r.rule==='sensitive-fixed-line'))
  // Sensitive no-answer declines advice and adds warm sensitive line
  const noAns=compose({act:'no-answer',topic:'health',tone:'worried',move:'back',field:null},{seed:4})
  assert(noAns.parts.reaction!==null&&noAns.parts.line!==null)
  assert.equal(countQuestions(noAns.reply),0)
  assert(countSentences(noAns.reply)<=2)
})

test('top-level name in state fills {name} and invalid move for act falls back with receipt',()=>{
  const res=compose(
    {act:'farewell',topic:'other',tone:'neutral',move:'offer',field:null},
    {seed:12,name:'Sam'}
  )
  assert(['close','none'].includes(res.choice.move))
  assert(res.receipt.some(r=>r.rule==='move-not-allowed-for-act'))
  const answered=compose({act:'plain',topic:'drawing',tone:'neutral',move:'back',field:null},{seed:1,did:'answered'})
  assert.equal(answered.parts.move,null)
  assert(answered.receipt.some(r=>r.rule==='beside-drawing'))
})

test('book coverage: every act x tone and every topic good/bad has at least 6 choices',()=>{
  const good=['cheerful','neutral'].map(t=>book.tones.indexOf(t))
  const bad=['low','worried','annoyed'].map(t=>book.tones.indexOf(t))
  for(let a=0;a<book.acts.length;a++){
    for(let t=0;t<book.tones.length;t++){
      let n=0
      for(let i=0;i<book.reactions.id.length;i++){
        const acts=book.reactions.act[i],tones=book.reactions.tone[i]
        if((acts===null||acts.includes(a))&&(tones===null||tones.includes(t)))n++
      }
      assert(n>=6,`Thin reaction bucket ${book.acts[a]}/${book.tones[t]}: ${n}`)
    }
  }
  for(let k=0;k<book.topics.length;k++){
    let ng=0,nb=0
    for(let i=0;i<book.lines.id.length;i++){
      const topics=book.lines.topic[i],tones=book.lines.tone[i]
      if(topics===null||!topics.includes(k))continue
      if(tones===null||tones.some(t=>good.includes(t)))ng++
      if(tones===null||tones.some(t=>bad.includes(t)))nb++
    }
    assert(ng>=6,`Thin good line bucket for topic ${book.topics[k]}: ${ng}`)
    assert(nb>=6,`Thin bad line bucket for topic ${book.topics[k]}: ${nb}`)
  }
})

test('formatAbout rewrites my/our to your, avoids I-am shapes, preserves articles and capitalizes sentence start',()=>{
  assert.equal(formatAbout('my knee',false),'your knee')
  assert.equal(formatAbout('my knee',true),'Your knee')
  assert.equal(formatAbout('our rescue ferret',false),'your rescue ferret')
  assert.equal(formatAbout('Our rescue ferret',false),'your rescue ferret')
  assert.equal(formatAbout('My arms',false),'your arms')
  assert.equal(formatAbout('the slugs',false),'the slugs')
  assert.equal(formatAbout('The slugs',false),'the slugs')
  assert.equal(formatAbout('The slugs',true),'The slugs')
  assert.equal(formatAbout('Lisbon',false),'Lisbon')
  assert.equal(formatAbout('an old lighthouse',true),'An old lighthouse')
  assert.equal(formatAbout('I am tired',false),null)
  assert.equal(formatAbout("I'm exhausted",true),null)
  assert.equal(formatAbout('I was running late',false),null)
  assert.equal(formatAbout('we are moving house',false),null)
})

test('compose uses {about} templates when available and falls back cleanly on I-am shapes or sensitive topics',()=>{
  // I-am shape must fall back to general pieces (never use {about} template)
  const iam=compose(
    {act:'sympathy',topic:'work',tone:'low',move:'comment',field:null,kind:'thing',about:'I am exhausted'},
    {seed:7}
  )
  assert.equal(iam.parts.template,null)
  assert.equal(iam.choice.about,null)
  assert.equal(iam.choice.kind,'none')
  assert(iam.reply.length>0)

  // Sensitive topic must still use fixed warm line even when about is supplied
  const sens=compose(
    {act:'sympathy',topic:'health',tone:'low',move:'comment',field:null,kind:'body',about:'my knee'},
    {seed:7}
  )
  assert.equal(sens.parts.template,null)
  assert(sens.parts.line!==null)
  assert(!sens.reply.includes('!'))

  // composeReply adapter integrates with Map facts & session.talk state
  const factsMap=new Map([['["user","name"]',{subject:'user',field:'name',value:'Sam',positive:true}]])
  const adapted=composeReply({
    session:{talk:{seed:11,turn:0,sinceDraw:0,said:[]}},
    say:{act:'interest',topic:'work',tone:'neutral',move:'comment',field:null,kind:'thing',about:'my old bike'},
    drawn:'nothing',
    facts:factsMap
  })
  assert.equal(adapted.text,adapted.reply)
  assert(adapted.text.length>0)
  if(book.templates?.id?.length){
    // When templates are populated, an eligible (act, move, kind) with about should pick a template and substitute your
    const hit=compose(
      {act:'interest',topic:'art',tone:'cheerful',move:'more',field:null,kind:'thing',about:'my old notebook'},
      {seed:13}
    )
    if(hit.parts.template){
      assert(hit.reply.includes('your old notebook')||hit.reply.includes('Your old notebook'),hit.reply)
      assert(countSentences(hit.reply)<=2)
      assert(countQuestions(hit.reply)<=1)
    }
  }
})
