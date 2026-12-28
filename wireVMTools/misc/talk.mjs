// Composition of smallTalk replies from written pieces (worlds/misc/editor/talk.json of sop-llm-dataset).
// The learned policy chooses act, topic, tone, move and (with move ask) field; this program puts together
// [reaction] + [line, optional] + [move] under the rules of runs/v42/talk/contract.md:
//   - at most two sentences and one question; one short clause when did !== nothing
//   - a fact already known is not asked
//   - a piece is not said twice in a conversation
//   - a known fact is used at most once in four replies
//   - after two questions in a row, prefer comment, recall or none
//   - after three replies of talk in a row, prefer move offer among the pieces allowed
//   - topics health, money, grief and harm use fixed warm lines with no advice
// Deterministic for a seed. Reads no words of the visitor's message.
import book from './talk-book.mjs'
import {hash,place} from './acknowledge.mjs'

const SOCIAL_ACTS=['greeting','farewell','thanks','praise','apology','complaint','listen','plain','about-assistant']
const QUESTION_MOVES=['ask','more']
const FALLBACK_ASK=['more','comment','none']
const FALLBACK_RECALL=['comment','more','none']
const FALLBACK_STREAK=['comment','recall','none']
const KNOWN_DIDS=['nothing','changed','answered','refused']
const POSITIVE_TONES=['cheerful','playful']
const HEAVY_TONES=['low','worried','annoyed']
const ABSTRACT_TOPICS=['other','mood','sleep','news','language','screen','music','drawing','assistant','family','children','love','friends','day','place']

const indexOfMap=list=>new Map(list.map((v,i)=>[v,i]))
const ACT_IDX=indexOfMap(book.acts)
const TONE_IDX=indexOfMap(book.tones)
const TOPIC_IDX=indexOfMap(book.topics)
const MOVE_IDX=indexOfMap(book.moves)
const FIELD_IDX=indexOfMap(book.fields)
const SENSITIVE=new Set(book.sensitive)
const SOCIAL=new Set(SOCIAL_ACTS)

function stripPrefix(value){
  if(typeof value!=='string'||!value)return null
  const dot=value.indexOf('.')
  return dot>=0?value.slice(dot+1):value
}

function cleanFacts(state){
  const out={}
  const known=state?.known&&typeof state.known==='object'?state.known:{}
  for(const field of book.fields){
    const raw=known[field]??state?.[field]
    out[field]=typeof raw==='string'&&raw.trim()?raw.trim():null
  }
  return out
}

function resolveSeed(raw){
  if(typeof raw==='number'&&Number.isFinite(raw))return Math.abs(Math.trunc(raw))%1000003
  if(typeof raw==='string'&&raw.length)return hash(raw)%1000003
  return 0
}

function needsMet(needs,facts){
  for(const idx of needs){
    if(!facts[book.fields[idx]])return false
  }
  return true
}

function fillHoles(wording,needs,facts){
  if(!needs.length)return wording
  let out=wording
  for(const idx of needs){
    const field=book.fields[idx]
    const value=facts[field]
    if(!value)continue
    const hole='{'+field+'}'
    const at=out.indexOf(hole)
    const filled=at===0?value.charAt(0).toUpperCase()+value.slice(1):value
    out=out.replaceAll(hole,filled)
  }
  return out
}

function hasAnyRecall(facts,saidSet,allowReuse){
  const m=book.movePieces
  const recallIdx=MOVE_IDX.get('recall')
  for(let i=0;i<m.id.length;i++){
    if(m.move[i]!==recallIdx)continue
    if(!allowReuse&&saidSet.has(m.id[i]))continue
    if(m.needs[i].length&&needsMet(m.needs[i],facts))return true
  }
  return false
}

function hasUnusedOffer(saidSet){
  const m=book.movePieces
  const offerIdx=MOVE_IDX.get('offer')
  for(let i=0;i<m.id.length;i++){
    if(m.move[i]===offerIdx&&!saidSet.has(m.id[i]))return true
  }
  return false
}

function filterIndices(table,predicate){
  const out=[]
  for(let i=0;i<table.id.length;i++){
    if(predicate(i))out.push(i)
  }
  return out
}

function pickFrom(table,indices,seed,step){
  if(!indices.length)return null
  const i=indices[place(indices.length,seed,step)]
  return {
    id:table.id[i],
    wording:table.wording[i],
    needs:table.needs[i],
    sentences:table.sentences[i],
    questions:table.questions[i],
    beside:table.beside[i]===1
  }
}

function toneCompat(pieceTones,toneIdx,mode){
  if(mode==='exact')return pieceTones===null||pieceTones.includes(toneIdx)
  if(mode==='neutral'){
    const neutralIdx=TONE_IDX.get('neutral')
    return pieceTones===null||pieceTones.includes(neutralIdx)
  }
  if(mode==='same-polarity'){
    const toneName=book.tones[toneIdx]
    const group=POSITIVE_TONES.includes(toneName)?POSITIVE_TONES:HEAVY_TONES.includes(toneName)?HEAVY_TONES:['neutral']
    return pieceTones===null||pieceTones.some(t=>group.includes(book.tones[t]))
  }
  return true
}

function pickReaction({actIdx,toneIdx,beside,maxSent,maxQ,facts,factAllowed,saidSet,seed,turn,receipt}){
  const r=book.reactions
  const factOk=i=>r.needs[i].length===0||(factAllowed&&needsMet(r.needs[i],facts))
  const budgetOk=i=>r.sentences[i]<=maxSent&&r.questions[i]<=maxQ
  const tryPick=(aIdx,toneMode,wantBeside,allowReuse,salt)=>{
    const pool=filterIndices(r,i=>
      (r.act[i]===null||r.act[i].includes(aIdx))&&
      toneCompat(r.tone[i],toneIdx,toneMode)&&
      (!wantBeside||r.beside[i]===1)&&
      budgetOk(i)&&
      factOk(i)&&
      (allowReuse||!saidSet.has(r.id[i]))
    )
    return pickFrom(r,pool,seed+salt,turn)
  }
  let chosen=tryPick(actIdx,'exact',beside,false,11)
  if(chosen)return chosen
  chosen=tryPick(actIdx,'same-polarity',beside,false,17)
  if(chosen){receipt.push({rule:'relax-tone',part:'reaction',reason:'same-polarity'});return chosen}
  chosen=tryPick(actIdx,'neutral',beside,false,23)
  if(chosen){receipt.push({rule:'relax-tone',part:'reaction',reason:'neutral'});return chosen}
  chosen=tryPick(actIdx,'any',beside,false,29)
  if(chosen){receipt.push({rule:'relax-tone',part:'reaction',reason:'any-tone'});return chosen}
  if(beside){
    chosen=tryPick(actIdx,'exact',false,false,31)??tryPick(actIdx,'any',false,false,37)
    if(chosen){receipt.push({rule:'nearest-reaction',part:'reaction',reason:'no-unused-beside'});return chosen}
  }
  chosen=tryPick(actIdx,'exact',beside,true,41)??tryPick(actIdx,'any',beside,true,43)??tryPick(actIdx,'any',false,true,47)
  if(chosen){receipt.push({rule:'pool-exhausted',part:'reaction',reason:'reused'});return chosen}
  const plainIdx=ACT_IDX.get('plain')
  chosen=tryPick(plainIdx,'any',beside,false,53)??tryPick(plainIdx,'any',false,true,59)
  receipt.push({rule:'fallback-plain',part:'reaction',reason:'no-matching-reaction'})
  return chosen
}

function pickLine({topicIdx,toneIdx,maxSent,maxQ,facts,factAllowed,saidSet,seed,turn,sensitive,receipt}){
  const l=book.lines
  const factOk=i=>l.needs[i].length===0||(factAllowed&&needsMet(l.needs[i],facts))
  const budgetOk=i=>l.sentences[i]<=maxSent&&l.questions[i]<=maxQ
  const tryPick=(toneMode,allowReuse,salt)=>{
    const pool=filterIndices(l,i=>
      l.topic[i]!==null&&l.topic[i].includes(topicIdx)&&
      toneCompat(l.tone[i],toneIdx,toneMode)&&
      budgetOk(i)&&
      factOk(i)&&
      (allowReuse||!saidSet.has(l.id[i]))
    )
    return pickFrom(l,pool,seed+salt,turn)
  }
  let chosen=tryPick('exact',false,71)
  if(chosen)return chosen
  chosen=tryPick('same-polarity',false,73)
  if(chosen){receipt.push({rule:'relax-tone',part:'line',reason:'same-polarity'});return chosen}
  chosen=tryPick('neutral',false,79)
  if(chosen){receipt.push({rule:'relax-tone',part:'line',reason:'neutral'});return chosen}
  if(sensitive){
    chosen=tryPick('exact',true,83)??tryPick('same-polarity',true,89)??tryPick('neutral',true,97)
    if(chosen){receipt.push({rule:'pool-exhausted',part:'line',reason:'sensitive-reused'});return chosen}
  }
  return null
}

function pickMove({moveName,actIdx,toneIdx,topicIdx,fieldIdx,maxSent,maxQ,preferNoQ,facts,factAllowed,saidSet,seed,turn,receipt}){
  const m=book.movePieces
  const moveIdx=MOVE_IDX.get(moveName)
  if(moveIdx===undefined||moveName==='none')return null
  const isAsk=moveName==='ask'
  const isRecall=moveName==='recall'
  const factOk=i=>isRecall
    ?(factAllowed&&m.needs[i].length>0&&needsMet(m.needs[i],facts))
    :(m.needs[i].length===0||(factAllowed&&needsMet(m.needs[i],facts)))
  const baseOk=(i,allowReuse,qCap)=>
    m.move[i]===moveIdx&&
    (!isAsk||m.field[i]===fieldIdx)&&
    m.sentences[i]<=maxSent&&
    m.questions[i]<=qCap&&
    factOk(i)&&
    (allowReuse||!saidSet.has(m.id[i]))

  const query=(topicMode,actMode,toneMode,allowReuse,qCap,salt)=>{
    const pool=filterIndices(m,i=>{
      if(!baseOk(i,allowReuse,qCap))return false
      if(topicMode==='specific'&&!(m.topic[i]!==null&&m.topic[i].includes(topicIdx)))return false
      if(topicMode==='match'&&!(m.topic[i]===null||m.topic[i].includes(topicIdx)))return false
      if(topicMode==='generic'&&m.topic[i]!==null)return false
      if(actMode==='match'&&!(m.act[i]===null||m.act[i].includes(actIdx)))return false
      if(!toneCompat(m.tone[i],toneIdx,toneMode))return false
      return true
    })
    return pickFrom(m,pool,seed+salt,turn)
  }

  const qCaps=preferNoQ&&maxQ>0?[0,maxQ]:[maxQ]
  for(const qCap of qCaps){
    let chosen=query('match','match','exact',false,qCap,103)
    if(chosen)return chosen
    chosen=query('match','any','exact',false,qCap,107)
    if(chosen){receipt.push({rule:'relax-act',part:'move',move:moveName});return chosen}
    chosen=query('generic','any','neutral',false,qCap,109)??query('match','any','any',false,qCap,113)
    if(chosen){receipt.push({rule:'relax-tone',part:'move',move:moveName});return chosen}
  }
  const reused=query('match','match','exact',true,maxQ,127)??query('match','any','any',true,maxQ,131)
  if(reused){receipt.push({rule:'pool-exhausted',part:'move',move:moveName});return reused}
  return null
}

export function compose(choice={},state={}){
  const receipt=[]
  const seed=resolveSeed(state.seed)
  const turn=Number.isInteger(state.turn)?state.turn:0
  const talk=Number.isInteger(state.talk)?state.talk:0
  const lastFactUse=Number.isInteger(state.lastFactUse)?state.lastFactUse:null
  const questionStreak=Number.isInteger(state.questionStreak)?state.questionStreak:(state.lastQuestion?1:0)
  const lastMove=stripPrefix(state.lastMove)
  const saidSet=new Set(state.said??[])
  const facts=cleanFacts(state)

  let did=stripPrefix(state.did)??'nothing'
  if(!KNOWN_DIDS.includes(did)){receipt.push({rule:'default-did',from:did,to:'nothing'});did='nothing'}

  let act=stripPrefix(choice.act)
  if(!ACT_IDX.has(act)){receipt.push({rule:'default-act',from:act,to:'plain'});act='plain'}

  let topic=stripPrefix(choice.topic)
  if(!TOPIC_IDX.has(topic)){receipt.push({rule:'default-topic',from:topic,to:'other'});topic='other'}

  let tone=stripPrefix(choice.tone)
  if(!TONE_IDX.has(tone)){receipt.push({rule:'default-tone',from:tone,to:'neutral'});tone='neutral'}

  let move=stripPrefix(choice.move)
  if(!MOVE_IDX.has(move)){receipt.push({rule:'default-move',from:move,to:'none'});move='none'}

  let field=stripPrefix(choice.field)
  if(field!==null&&!FIELD_IDX.has(field)){receipt.push({rule:'default-field',from:field,to:null});field=null}
  if(move!=='ask'&&field!==null){receipt.push({rule:'field-only-with-ask',from:field,to:null});field=null}

  const factAllowed=lastFactUse===null||(turn-lastFactUse)>=4

  // Beside a drawing change, answer or refusal: one short clause only.
  if(did!=='nothing'){
    if(move!=='none'){receipt.push({rule:'beside-drawing',did,from:move,to:'none'});move='none';field=null}
    const rx=pickReaction({
      actIdx:ACT_IDX.get(act),toneIdx:TONE_IDX.get(tone),beside:true,
      maxSent:1,maxQ:0,facts,factAllowed,saidSet,seed,turn,receipt
    })
    const usedFact=rx.needs.length>0
    const reply=fillHoles(rx.wording,rx.needs,facts)
    return {
      reply,
      receipt,
      parts:{reaction:rx.id,line:null,move:null},
      choice:{act,topic,tone,move:'none',field:null},
      state:{
        seed,
        turn:turn+1,
        said:[...saidSet,rx.id],
        lastQuestion:null,
        questionStreak:0,
        lastFactUse:usedFact?turn:lastFactUse,
        lastAct:act,
        lastMove:'none',
        lastField:null,
        talk:0
      }
    }
  }

  const isSensitive=SENSITIVE.has(topic)
  const allowedMoves=book.movesAfterAct[act]??['none']

  const canUseMove=m=>{
    if(!allowedMoves.includes(m))return false
    if(m==='offer'&&(isSensitive||!hasUnusedOffer(saidSet)))return false
    if(m==='recall'&&(!factAllowed||!hasAnyRecall(facts,saidSet,false)))return false
    if(m==='ask')return false
    return true
  }
  const nearestMove=order=>order.find(canUseMove)??(allowedMoves.includes('none')?'none':allowedMoves[0]??'none')

  // Sensitive topics: warm, gentle, no jokes, no offer to draw grief/harm/health/money.
  if(isSensitive){
    if(tone==='playful'){receipt.push({rule:'sensitive-tone',topic,from:tone,to:'neutral'});tone='neutral'}
    if(move==='offer'){
      const next=nearestMove(FALLBACK_STREAK)
      receipt.push({rule:'sensitive-no-offer',topic,from:move,to:next})
      move=next
    }
    if((topic==='grief'||topic==='harm')&&move==='ask'){
      const next=nearestMove(FALLBACK_STREAK)
      receipt.push({rule:'sensitive-no-ask',topic,from:move,to:next})
      move=next;field=null
    }
  }

  // Rule: a fact already known is not asked, and move ask requires a field.
  if(move==='ask'){
    if(!field){
      const next=nearestMove(FALLBACK_ASK)
      receipt.push({rule:'ask-without-field',from:'ask',to:next})
      move=next
    }else if(facts[field]){
      const next=nearestMove(FALLBACK_ASK)
      receipt.push({rule:'known-fact-not-asked',field,from:'ask',to:next})
      move=next;field=null
    }
  }

  // Rule: recall requires a known fact and respects the 1-in-4 fact cooldown.
  if(move==='recall'){
    if(!factAllowed){
      const next=nearestMove(FALLBACK_RECALL)
      receipt.push({rule:'fact-cooldown',lastFactUse,turn,from:'recall',to:next})
      move=next
    }else if(!hasAnyRecall(facts,saidSet,true)){
      const next=nearestMove(FALLBACK_RECALL)
      receipt.push({rule:'no-known-fact-for-recall',from:'recall',to:next})
      move=next
    }
  }

  // Rule: after three replies of talk in a row, prefer move offer among the pieces allowed
  // (only on drawable topics and steady neutral/cheerful turns where sketching makes sense).
  if(talk>=3&&!isSensitive&&!HEAVY_TONES.includes(tone)&&tone!=='playful'&&act!=='sympathy'&&!ABSTRACT_TOPICS.includes(topic)&&
     allowedMoves.includes('offer')&&move!=='offer'&&move!=='close'&&lastMove!=='offer'&&hasUnusedOffer(saidSet)){
    receipt.push({rule:'talk-streak-offer',talk,from:move,to:'offer'})
    move='offer';field=null
  }

  // Rule: after two questions in a row, prefer comment, recall or none.
  if(questionStreak>=2&&QUESTION_MOVES.includes(move)){
    const next=nearestMove(FALLBACK_STREAK)
    receipt.push({rule:'question-streak',questionStreak,from:move,to:next})
    move=next;field=null
  }

  // Rule: keep move within moves allowed for this act.
  if(!allowedMoves.includes(move)){
    const next=nearestMove(allowedMoves)
    receipt.push({rule:'move-not-allowed-for-act',act,from:move,to:next})
    move=next;field=null
  }

  const actIdx=ACT_IDX.get(act)
  const toneIdx=TONE_IDX.get(tone)
  const topicIdx=TOPIC_IDX.get(topic)
  const fieldIdx=field!==null?FIELD_IDX.get(field):-1

  let rxPiece=null,linePiece=null,movePiece=null
  let usedFact=false
  const nextSaid=new Set(saidSet)

  const record=p=>{
    if(!p)return
    nextSaid.add(p.id)
    if(p.needs.length)usedFact=true
  }

  const concreteTopic=topic!=='other'&&topic!=='drawing'&&topic!=='assistant'
  const reserveFactForRecall=move==='recall'

  if(isSensitive){
    if(act==='no-answer'){
      // Decline advice first, then give the warm sensitive line (2 sentences, 0 questions).
      rxPiece=pickReaction({actIdx,toneIdx,beside:false,maxSent:1,maxQ:0,facts,factAllowed,saidSet:nextSaid,seed,turn,receipt})
      record(rxPiece)
      linePiece=pickLine({topicIdx,toneIdx,maxSent:1,maxQ:0,facts,factAllowed:factAllowed&&!usedFact,saidSet:nextSaid,seed,turn,sensitive:true,receipt})
      record(linePiece)
      if(move!=='none'&&move!=='comment'){
        receipt.push({rule:'sensitive-fixed-line',topic,dropped:move})
        move='none';field=null
      }
    }else if(SOCIAL.has(act)){
      rxPiece=pickReaction({actIdx,toneIdx,beside:false,maxSent:move==='none'?2:1,maxQ:move==='none'?1:0,facts,factAllowed:factAllowed&&!reserveFactForRecall,saidSet:nextSaid,seed,turn,receipt})
      record(rxPiece)
      if(move!=='none'){
        movePiece=pickMove({moveName:move,actIdx,toneIdx,topicIdx,fieldIdx,maxSent:2-rxPiece.sentences,maxQ:1-rxPiece.questions,preferNoQ:questionStreak>=2,facts,factAllowed:factAllowed&&!usedFact,saidSet:nextSaid,seed,turn,receipt})
        record(movePiece)
      }
    }else if(act==='agreement'){
      // Sensitive topic opinion: give a fixed warm line without taking sides or advising.
      linePiece=pickLine({topicIdx,toneIdx,maxSent:2,maxQ:0,facts,factAllowed,saidSet:nextSaid,seed,turn,sensitive:true,receipt})
      record(linePiece)
      receipt.push({rule:'sensitive-fixed-line',topic})
      if(move!=='none'&&move!=='comment'){
        movePiece=pickMove({moveName:move,actIdx,toneIdx,topicIdx,fieldIdx,maxSent:linePiece?2-linePiece.sentences:1,maxQ:1,preferNoQ:questionStreak>=2,facts,factAllowed:factAllowed&&!usedFact,saidSet:nextSaid,seed,turn,receipt})
        record(movePiece)
      }
    }else if(move==='none'||move==='comment'){
      rxPiece=pickReaction({actIdx,toneIdx,beside:false,maxSent:1,maxQ:0,facts,factAllowed,saidSet:nextSaid,seed,turn,receipt})
      record(rxPiece)
      linePiece=pickLine({topicIdx,toneIdx,maxSent:2-rxPiece.sentences,maxQ:1-rxPiece.questions,facts,factAllowed:factAllowed&&!usedFact,saidSet:nextSaid,seed,turn,sensitive:true,receipt})
      record(linePiece)
      if(move==='comment'&&linePiece)receipt.push({rule:'sensitive-line-as-comment',topic})
    }else{
      // Warm sensitive line + follow-up move (at most 2 sentences, 1 question).
      linePiece=pickLine({topicIdx,toneIdx,maxSent:1,maxQ:0,facts,factAllowed:factAllowed&&!reserveFactForRecall,saidSet:nextSaid,seed,turn,sensitive:true,receipt})
      record(linePiece)
      movePiece=pickMove({moveName:move,actIdx,toneIdx,topicIdx,fieldIdx,maxSent:linePiece?2-linePiece.sentences:1,maxQ:1,preferNoQ:questionStreak>=2,facts,factAllowed:factAllowed&&!usedFact,saidSet:nextSaid,seed,turn,receipt})
      record(movePiece)
      if(!linePiece){
        rxPiece=pickReaction({actIdx,toneIdx,beside:false,maxSent:movePiece?2-movePiece.sentences:2,maxQ:movePiece?1-movePiece.questions:1,facts,factAllowed:factAllowed&&!usedFact,saidSet:nextSaid,seed,turn,receipt})
        record(rxPiece)
      }
    }
  }else if(move==='none'){
    const wantLine=concreteTopic&&!SOCIAL.has(act)
    rxPiece=pickReaction({actIdx,toneIdx,beside:false,maxSent:wantLine?1:2,maxQ:1,facts,factAllowed,saidSet:nextSaid,seed,turn,receipt})
    record(rxPiece)
    if(wantLine&&rxPiece.sentences<2){
      linePiece=pickLine({topicIdx,toneIdx,maxSent:2-rxPiece.sentences,maxQ:1-rxPiece.questions,facts,factAllowed:factAllowed&&!usedFact,saidSet:nextSaid,seed,turn,sensitive:false,receipt})
      record(linePiece)
    }
  }else if(move==='comment'){
    rxPiece=pickReaction({actIdx,toneIdx,beside:false,maxSent:1,maxQ:0,facts,factAllowed,saidSet:nextSaid,seed,turn,receipt})
    record(rxPiece)
    if(concreteTopic&&!SOCIAL.has(act)){
      linePiece=pickLine({topicIdx,toneIdx,maxSent:2-rxPiece.sentences,maxQ:1-rxPiece.questions,facts,factAllowed:factAllowed&&!usedFact,saidSet:nextSaid,seed,turn,sensitive:false,receipt})
      record(linePiece)
    }
    if(!linePiece){
      movePiece=pickMove({moveName:'comment',actIdx,toneIdx,topicIdx,fieldIdx:-1,maxSent:2-rxPiece.sentences,maxQ:1-rxPiece.questions,preferNoQ:true,facts,factAllowed:factAllowed&&!usedFact,saidSet:nextSaid,seed,turn,receipt})
      record(movePiece)
    }
  }else{
    // Reaction + Move (2 sentences max, 1 question max). Pick move first so we know its question budget.
    movePiece=pickMove({moveName:move,actIdx,toneIdx,topicIdx,fieldIdx,maxSent:1,maxQ:1,preferNoQ:questionStreak>=2,facts,factAllowed,saidSet:nextSaid,seed,turn,receipt})
    record(movePiece)
    const rxMaxSent=movePiece?2-movePiece.sentences:2
    const rxMaxQ=movePiece?1-movePiece.questions:1
    rxPiece=pickReaction({actIdx,toneIdx,beside:false,maxSent:rxMaxSent,maxQ:rxMaxQ,facts,factAllowed:factAllowed&&!usedFact,saidSet:nextSaid,seed,turn,receipt})
    record(rxPiece)
  }

  const spoken=[rxPiece,linePiece,movePiece].filter(Boolean).map(p=>({piece:p,filled:fillHoles(p.wording,p.needs,facts)}))
  const reply=spoken.map(x=>x.filled).join(' ')
  const askedEntry=spoken.find(x=>x.piece.questions>0)
  const lastQuestion=askedEntry?askedEntry.filled:null
  const nextQuestionStreak=lastQuestion?questionStreak+1:0

  return {
    reply,
    receipt,
    parts:{reaction:rxPiece?.id??null,line:linePiece?.id??null,move:movePiece?.id??null},
    choice:{act,topic,tone,move,field},
    state:{
      seed,
      turn:turn+1,
      said:[...nextSaid],
      lastQuestion,
      questionStreak:nextQuestionStreak,
      lastFactUse:usedFact?turn:lastFactUse,
      lastAct:act,
      lastMove:move,
      lastField:field,
      talk:talk+1
    }
  }
}

export const talkLabels=Object.freeze({
  acts:book.acts,
  tones:book.tones,
  topics:book.topics,
  moves:book.moves,
  fields:book.fields,
  sensitive:book.sensitive
})
