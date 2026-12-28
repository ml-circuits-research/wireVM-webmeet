// Composition of smallTalk replies from written pieces and judged {about} templates
// (worlds/misc/editor/talk.json -> talk-book.mjs). Deterministic for a seed.
// Never searches the visitor's text for words; conditions live in the data.
import book from './talk-book.mjs'
import {hash,place} from './acknowledge.mjs'

const KNOWN_DIDS=['nothing','changed','answered','refused']
const QUESTION_MOVES=['ask','more','offer']
const PRONOUN_MAP={my:'your',our:'your',myself:'yourself',ourselves:'yourselves',mine:'yours',ours:'yours'}
const IAM_SOLO=new Set(["i'm",'im',"i've","we're"])
const IAM_PAIR=new Set(['i am','i was','i have','we are','we were'])
const LEAD_DET=new Set([
  'The','A','An','My','Our','Your','His','Her','Its','Their','This','That','These','Those',
  'Some','Any','Every','All','Both','Half','Most','Much','Many','Several','Few','No','Each',
  'One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten'
])

const idxMap=list=>new Map((list??[]).map((v,i)=>[v,i]))
const ACT_IDX=idxMap(book.acts),TONE_IDX=idxMap(book.tones),TOPIC_IDX=idxMap(book.topics)
const MOVE_IDX=idxMap(book.moves),FIELD_IDX=idxMap(book.fields),KIND_IDX=idxMap(book.kinds)
const SENSITIVE=new Set(book.sensitive),SOCIAL=new Set(book.socialActs),ABSTRACT=new Set(book.abstractTopics)
const POS_TONES=book.toneGroups.positive,HEAVY_TONES=book.toneGroups.heavy,FALLBACK=book.fallbacks
const NEUTRAL_IDX=TONE_IDX.get('neutral')

const stripPrefix=v=>typeof v==='string'&&v?(v.includes('.')?v.slice(v.indexOf('.')+1):v):null
const resolveSeed=raw=>typeof raw==='number'&&Number.isFinite(raw)?Math.abs(Math.trunc(raw))%1000003:typeof raw==='string'&&raw.length?hash(raw)%1000003:0
const capFirst=s=>s?s[0].toUpperCase()+s.slice(1):s
const needsMet=(needs,facts)=>needs.every(i=>Boolean(facts[book.fields[i]]))

function cleanFacts(state){
  const out={},known=state?.known&&typeof state.known==='object'?state.known:{}
  for(const f of book.fields){
    const raw=known[f]??state?.[f]
    out[f]=typeof raw==='string'&&raw.trim()?raw.trim():null
  }
  return out
}

export function formatAbout(raw,atStart=false){
  if(typeof raw!=='string')return null
  const words=raw.replaceAll('’',"'").replaceAll('‘',"'").trim().split(' ').filter(Boolean)
  if(!words.length)return null
  const low=words.map(w=>w.toLowerCase())
  if(low[0]==='i'&&words.length>1)return null
  for(let i=0;i<low.length;i++){
    if(IAM_SOLO.has(low[i]))return null
    if(i+1<low.length&&IAM_PAIR.has(low[i]+' '+low[i+1]))return null
  }
  const mapped=words.map((w,i)=>{
    const r=PRONOUN_MAP[low[i]]
    return r?(w[0]===w[0].toUpperCase()?capFirst(r):r):w
  })
  let s=mapped.join(' ')
  if(atStart)return capFirst(s)
  return LEAD_DET.has(mapped[0])?mapped[0].toLowerCase()+s.slice(mapped[0].length):s
}

const isSentenceStart=(wording,at)=>{const b=wording.slice(0,at).trimEnd();return !b||'.!?'.includes(b[b.length-1])}

function fillHoles(wording,needs,facts,about){
  let out=wording
  if(about&&out.includes('{about}')){
    const formatted=formatAbout(about,isSentenceStart(out,out.indexOf('{about}')))
    if(formatted)out=out.replace('{about}',formatted)
  }
  for(const idx of needs){
    const field=book.fields[idx],val=facts[field]
    if(!val)continue
    const hole='{'+field+'}',at=out.indexOf(hole)
    out=out.replaceAll(hole,isSentenceStart(out,at)||field==='name'?capFirst(val):val)
  }
  return out
}

function toneCompat(pieceTones,toneIdx,mode){
  if(mode==='any'||pieceTones===null)return true
  if(mode==='exact')return pieceTones.includes(toneIdx)
  if(mode==='neutral')return pieceTones.includes(NEUTRAL_IDX)
  const name=book.tones[toneIdx]
  const group=POS_TONES.includes(name)?POS_TONES:HEAVY_TONES.includes(name)?HEAVY_TONES:['neutral']
  return pieceTones.some(t=>group.includes(book.tones[t]))
}

function pickFrom(table,indices,seed,step){
  if(!indices.length)return null
  const i=indices[place(indices.length,seed,step)]
  return {id:table.id[i],wording:table.wording[i],needs:table.needs[i],sentences:table.sentences[i],questions:table.questions[i]}
}

function pickTiered(table,tiers,seed,turn,receipt,part){
  if(!table?.id?.length)return null
  for(const [pred,salt,rule,reason] of tiers){
    const pool=[]
    for(let i=0;i<table.id.length;i++)if(pred(i))pool.push(i)
    const chosen=pickFrom(table,pool,seed+salt,turn)
    if(chosen){if(rule)receipt.push({rule,part,...(reason?{reason}:{})});return chosen}
  }
  return null
}

function pickTemplate({actIdx,moveIdx,kindIdx,toneIdx,topicIdx,fieldIdx,isAsk,isRecall,maxSent,maxQ,facts,factAllowed,saidSet,seed,turn,receipt}){
  const t=book.templates
  if(!t?.id?.length)return null
  const base=i=>t.act[i]===actIdx&&t.move[i]===moveIdx&&t.kind[i]===kindIdx&&(!isAsk||t.field[i]===fieldIdx)&&
    t.sentences[i]<=maxSent&&t.questions[i]<=maxQ&&!saidSet.has(t.id[i])&&
    (isRecall?(factAllowed&&t.needs[i].length>0&&needsMet(t.needs[i],facts)):(t.needs[i].length===0||(factAllowed&&needsMet(t.needs[i],facts))))
  return pickTiered(t,[
    [i=>base(i)&&toneCompat(t.tone[i],toneIdx,'exact')&&t.topic[i]!==null&&t.topic[i].includes(topicIdx),137,null],
    [i=>base(i)&&toneCompat(t.tone[i],toneIdx,'exact'),139,null],
    [i=>base(i)&&toneCompat(t.tone[i],toneIdx,'same-polarity'),149,'relax-tone','same-polarity'],
    [i=>base(i)&&toneCompat(t.tone[i],toneIdx,'neutral'),151,'relax-tone','neutral'],
    [i=>base(i),157,'relax-tone','any-tone']
  ],seed,turn,receipt,'template')
}

function pickReaction({actIdx,toneIdx,beside,maxSent,maxQ,facts,factAllowed,saidSet,seed,turn,receipt}){
  const r=book.reactions,plainIdx=ACT_IDX.get('plain')
  const ok=(i,a,tm,wb,reuse)=>(r.act[i]===null||r.act[i].includes(a))&&toneCompat(r.tone[i],toneIdx,tm)&&
    (!wb||r.beside[i]===1)&&r.sentences[i]<=maxSent&&r.questions[i]<=maxQ&&
    (r.needs[i].length===0||(factAllowed&&needsMet(r.needs[i],facts)))&&(reuse||!saidSet.has(r.id[i]))
  return pickTiered(r,[
    [i=>ok(i,actIdx,'exact',beside,false),11,null],
    [i=>ok(i,actIdx,'same-polarity',beside,false),17,'relax-tone','same-polarity'],
    [i=>ok(i,actIdx,'neutral',beside,false),23,'relax-tone','neutral'],
    [i=>ok(i,actIdx,'any',beside,false),29,'relax-tone','any-tone'],
    ...(beside?[[i=>ok(i,actIdx,'exact',false,false),31,'nearest-reaction','no-unused-beside'],[i=>ok(i,actIdx,'any',false,false),37,'nearest-reaction','no-unused-beside']]:[]),
    [i=>ok(i,actIdx,'exact',beside,true),41,'pool-exhausted','reused'],
    [i=>ok(i,actIdx,'any',beside,true),43,'pool-exhausted','reused'],
    [i=>ok(i,actIdx,'any',false,true),47,'pool-exhausted','reused'],
    [i=>ok(i,plainIdx,'any',beside,false),53,'fallback-plain','no-matching-reaction'],
    [i=>ok(i,plainIdx,'any',false,true),59,'fallback-plain','no-matching-reaction']
  ],seed,turn,receipt,'reaction')
}

function pickLine({topicIdx,toneIdx,maxSent,maxQ,facts,factAllowed,saidSet,seed,turn,sensitive,receipt}){
  const l=book.lines
  const ok=(i,tm,reuse)=>l.topic[i]!==null&&l.topic[i].includes(topicIdx)&&toneCompat(l.tone[i],toneIdx,tm)&&
    l.sentences[i]<=maxSent&&l.questions[i]<=maxQ&&(l.needs[i].length===0||(factAllowed&&needsMet(l.needs[i],facts)))&&(reuse||!saidSet.has(l.id[i]))
  return pickTiered(l,[
    [i=>ok(i,'exact',false),71,null],
    [i=>ok(i,'same-polarity',false),73,'relax-tone','same-polarity'],
    [i=>ok(i,'neutral',false),79,'relax-tone','neutral'],
    ...(sensitive?[[i=>ok(i,'exact',true),83,'pool-exhausted','sensitive-reused'],[i=>ok(i,'same-polarity',true),89,'pool-exhausted','sensitive-reused'],[i=>ok(i,'neutral',true),97,'pool-exhausted','sensitive-reused']]:[])
  ],seed,turn,receipt,'line')
}

function pickMove({moveName,actIdx,toneIdx,topicIdx,fieldIdx,maxSent,maxQ,preferNoQ,facts,factAllowed,saidSet,seed,turn,receipt}){
  const m=book.movePieces,moveIdx=MOVE_IDX.get(moveName)
  if(moveIdx===undefined||moveName==='none')return null
  const isAsk=moveName==='ask',isRecall=moveName==='recall'
  const ok=(i,topM,actM,tm,reuse,qc)=>m.move[i]===moveIdx&&(!isAsk||m.field[i]===fieldIdx)&&
    m.sentences[i]<=maxSent&&m.questions[i]<=qc&&(reuse||!saidSet.has(m.id[i]))&&
    (isRecall?(factAllowed&&m.needs[i].length>0&&needsMet(m.needs[i],facts)):(m.needs[i].length===0||(factAllowed&&needsMet(m.needs[i],facts))))&&
    (topM==='generic'?m.topic[i]===null:(m.topic[i]===null||m.topic[i].includes(topicIdx)))&&
    (actM==='any'||m.act[i]===null||m.act[i].includes(actIdx))&&toneCompat(m.tone[i],toneIdx,tm)
  const tiers=[]
  for(const qc of (preferNoQ&&maxQ>0?[0,maxQ]:[maxQ])){
    tiers.push([i=>ok(i,'match','match','exact',false,qc),103,null],
      [i=>ok(i,'match','any','exact',false,qc),107,'relax-act',moveName],
      [i=>ok(i,'generic','any','neutral',false,qc),109,'relax-tone',moveName],
      [i=>ok(i,'match','any','any',false,qc),113,'relax-tone',moveName])
  }
  tiers.push([i=>ok(i,'match','match','exact',true,maxQ),127,'pool-exhausted',moveName],
    [i=>ok(i,'match','any','any',true,maxQ),131,'pool-exhausted',moveName])
  return pickTiered(m,tiers,seed,turn,receipt,'move')
}

const hasRecall=(facts,saidSet,allowReuse)=>{
  const m=book.movePieces,ri=MOVE_IDX.get('recall')
  return m.id.some((id,i)=>m.move[i]===ri&&(allowReuse||!saidSet.has(id))&&m.needs[i].length&&needsMet(m.needs[i],facts))
}
const hasOffer=saidSet=>{const m=book.movePieces,oi=MOVE_IDX.get('offer');return m.id.some((id,i)=>m.move[i]===oi&&!saidSet.has(id))}

export function compose(choice={},state={}){
  const receipt=[],seed=resolveSeed(state.seed)
  const turn=Number.isInteger(state.turn)?state.turn:0,talk=Number.isInteger(state.talk)?state.talk:0
  const lastFactUse=Number.isInteger(state.lastFactUse)?state.lastFactUse:null
  const questionStreak=Number.isInteger(state.questionStreak)?state.questionStreak:(state.lastQuestion?1:0)
  const lastMove=stripPrefix(state.lastMove),saidSet=new Set(state.said??[]),facts=cleanFacts(state)

  let did=stripPrefix(state.did)??'nothing'
  if(!KNOWN_DIDS.includes(did)){receipt.push({rule:'default-did',from:did,to:'nothing'});did='nothing'}
  const norm=(raw,map,def,rule)=>{const v=stripPrefix(raw);if(map.has(v))return v;receipt.push({rule,from:v,to:def});return def}
  let act=norm(choice.act,ACT_IDX,'plain','default-act')
  let topic=norm(choice.topic,TOPIC_IDX,'other','default-topic')
  let tone=norm(choice.tone,TONE_IDX,'neutral','default-tone')
  let move=norm(choice.move,MOVE_IDX,'none','default-move')
  let field=stripPrefix(choice.field)
  if(field!==null&&!FIELD_IDX.has(field)){receipt.push({rule:'default-field',from:field,to:null});field=null}
  if(move!=='ask'&&field!==null){receipt.push({rule:'field-only-with-ask',from:field,to:null});field=null}
  let kind=stripPrefix(choice.kind)??'none'
  if(!KIND_IDX.has(kind))kind='none'
  const about=kind!=='none'&&typeof choice.about==='string'&&formatAbout(choice.about,false)?choice.about.trim():null
  if(!about)kind='none'
  const factAllowed=lastFactUse===null||(turn-lastFactUse)>=4

  // Beside a drawing change, answer or refusal: one short clause only.
  if(did!=='nothing'){
    if(move!=='none'){receipt.push({rule:'beside-drawing',did,from:move,to:'none'});move='none';field=null}
    const rx=pickReaction({actIdx:ACT_IDX.get(act),toneIdx:TONE_IDX.get(tone),beside:true,maxSent:1,maxQ:0,facts,factAllowed,saidSet,seed,turn,receipt})
    const reply=fillHoles(rx.wording,rx.needs,facts)
    return {
      reply,receipt,parts:{template:null,reaction:rx.id,line:null,move:null},
      choice:{act,topic,tone,move:'none',field:null,kind:'none',about:null},
      state:{seed,turn:turn+1,said:[...saidSet,rx.id],lastQuestion:null,questionStreak:0,lastFactUse:rx.needs.length?turn:lastFactUse,lastAct:act,lastMove:'none',lastField:null,talk:0}
    }
  }

  const isSensitive=SENSITIVE.has(topic),allowed=book.movesAfterAct[act]??['none']
  const canOffer=!state.sketched&&hasOffer(saidSet)
  const canUse=m=>allowed.includes(m)&&m!=='ask'&&(m!=='offer'||(!isSensitive&&canOffer))&&(m!=='recall'||(factAllowed&&hasRecall(facts,saidSet,false)))
  const nearest=order=>order.find(canUse)??(allowed.includes('none')?'none':allowed[0]??'none')
  const switchMove=(rule,order,extra={})=>{const next=nearest(order);receipt.push({rule,...extra,from:move,to:next});move=next;field=null}

  if(state.sketched&&move==='offer')switchMove('already-sketched',FALLBACK.streak)
  if(isSensitive){
    if(tone==='playful'){receipt.push({rule:'sensitive-tone',topic,from:tone,to:'neutral'});tone='neutral'}
    if(move==='offer')switchMove('sensitive-no-offer',FALLBACK.streak,{topic})
    if((topic==='grief'||topic==='harm')&&move==='ask')switchMove('sensitive-no-ask',FALLBACK.streak,{topic})
  }
  if(move==='ask'&&!field)switchMove('ask-without-field',FALLBACK.ask)
  else if(move==='ask'&&facts[field])switchMove('known-fact-not-asked',FALLBACK.ask,{field})
  if(move==='recall'&&!factAllowed)switchMove('fact-cooldown',FALLBACK.recall,{lastFactUse,turn})
  else if(move==='recall'&&!hasRecall(facts,saidSet,true))switchMove('no-known-fact-for-recall',FALLBACK.recall)
  if(talk>=3&&!isSensitive&&!HEAVY_TONES.includes(tone)&&tone!=='playful'&&act!=='sympathy'&&!ABSTRACT.has(topic)&&
     allowed.includes('offer')&&move!=='offer'&&move!=='close'&&lastMove!=='offer'&&canOffer){
    receipt.push({rule:'talk-streak-offer',talk,from:move,to:'offer'});move='offer';field=null
  }
  if(!allowed.includes(move))switchMove('move-not-allowed-for-act',allowed,{act})
  if(questionStreak>=2&&QUESTION_MOVES.includes(move))switchMove('question-streak',FALLBACK.streak,{questionStreak})

  const actIdx=ACT_IDX.get(act),toneIdx=TONE_IDX.get(tone),topicIdx=TOPIC_IDX.get(topic)
  const moveIdx=MOVE_IDX.get(move),fieldIdx=field!==null?FIELD_IDX.get(field):-1,kindIdx=KIND_IDX.get(kind)
  const nextSaid=new Set(saidSet)
  let tplPiece=null,rxPiece=null,linePiece=null,movePiece=null,usedFact=false
  const rec=p=>{if(!p)return;nextSaid.add(p.id);if(p.needs.length)usedFact=true}

  // Prefer a judged {about} template when about is chosen (outside sensitive fixed lines).
  if(about&&!isSensitive){
    tplPiece=pickTemplate({actIdx,moveIdx,kindIdx,toneIdx,topicIdx,fieldIdx,isAsk:move==='ask',isRecall:move==='recall',
      maxSent:2,maxQ:questionStreak>=2?0:1,facts,factAllowed,saidSet:nextSaid,seed,turn,receipt})
    rec(tplPiece)
  }

  if(!tplPiece){
    const concrete=topic!=='other'&&topic!=='drawing'&&topic!=='assistant',reserve=move==='recall'
    const getRx=(ms,mq,fa=factAllowed)=>pickReaction({actIdx,toneIdx,beside:false,maxSent:ms,maxQ:mq,facts,factAllowed:fa,saidSet:nextSaid,seed,turn,receipt})
    const getLn=(ms,mq,sens=false,fa=factAllowed&&!usedFact)=>pickLine({topicIdx,toneIdx,maxSent:ms,maxQ:mq,facts,factAllowed:fa,saidSet:nextSaid,seed,turn,sensitive:sens,receipt})
    const getMv=(ms,mq,noQ=questionStreak>=2,fa=factAllowed&&!usedFact)=>pickMove({moveName:move,actIdx,toneIdx,topicIdx,fieldIdx,maxSent:ms,maxQ:mq,preferNoQ:noQ,facts,factAllowed:fa,saidSet:nextSaid,seed,turn,receipt})

    if(isSensitive){
      if(act==='no-answer'){
        rec(rxPiece=getRx(1,0));rec(linePiece=getLn(1,0,true))
        if(move!=='none'&&move!=='comment'){receipt.push({rule:'sensitive-fixed-line',topic,dropped:move});move='none';field=null}
      }else if(SOCIAL.has(act)){
        rec(rxPiece=getRx(move==='none'?2:1,move==='none'?1:0,factAllowed&&!reserve))
        if(move!=='none')rec(movePiece=getMv(2-rxPiece.sentences,1-rxPiece.questions))
      }else if(act==='agreement'){
        rec(linePiece=getLn(2,0,true,factAllowed));receipt.push({rule:'sensitive-fixed-line',topic})
        if(move!=='none'&&move!=='comment')rec(movePiece=getMv(linePiece?2-linePiece.sentences:1,1))
      }else if(move==='none'||move==='comment'){
        rec(rxPiece=getRx(1,0));rec(linePiece=getLn(2-rxPiece.sentences,1-rxPiece.questions,true))
        if(move==='comment'&&linePiece)receipt.push({rule:'sensitive-line-as-comment',topic})
      }else{
        rec(linePiece=getLn(1,0,true,factAllowed&&!reserve))
        rec(movePiece=getMv(linePiece?2-linePiece.sentences:1,1))
        if(!linePiece)rec(rxPiece=getRx(movePiece?2-movePiece.sentences:2,movePiece?1-movePiece.questions:1,factAllowed&&!usedFact))
      }
    }else if(move==='none'||move==='comment'){
      const wantLine=concrete&&!SOCIAL.has(act)
      rec(rxPiece=getRx(move==='none'&&!wantLine?2:1,move==='none'?1:0))
      if(wantLine&&rxPiece.sentences<2)rec(linePiece=getLn(2-rxPiece.sentences,1-rxPiece.questions))
      if(move==='comment'&&!linePiece)rec(movePiece=getMv(2-rxPiece.sentences,1-rxPiece.questions,true))
    }else{
      rec(movePiece=getMv(1,1,questionStreak>=2,factAllowed))
      rec(rxPiece=getRx(movePiece?2-movePiece.sentences:2,movePiece?1-movePiece.questions:1,factAllowed&&!usedFact))
    }
  }

  const spoken=(tplPiece?[tplPiece]:[rxPiece,linePiece,movePiece]).filter(Boolean)
    .map(p=>({piece:p,filled:fillHoles(p.wording,p.needs,facts,tplPiece?about:null)}))
  const reply=spoken.map(x=>x.filled).join(' ')
  const askedEntry=spoken.find(x=>x.piece.questions>0)
  const lastQuestion=askedEntry?askedEntry.filled:null
  return {
    reply,receipt,
    parts:{template:tplPiece?.id??null,reaction:rxPiece?.id??null,line:linePiece?.id??null,move:movePiece?.id??null},
    choice:{act,topic,tone,move,field,kind:tplPiece?kind:'none',about:tplPiece?about:null},
    state:{seed,turn:turn+1,said:[...nextSaid],lastQuestion,questionStreak:lastQuestion?questionStreak+1:0,
      lastFactUse:usedFact?turn:lastFactUse,lastAct:act,lastMove:move,lastField:field,talk:talk+1}
  }
}

export function composeReply({session,say,drawn='nothing',facts,seed,sketched=false}={}){
  const known={}
  if(facts instanceof Map){
    for(const f of facts.values())if(f?.subject==='user'&&f.positive&&f.value)known[f.field]=f.value
  }else if(facts&&typeof facts==='object'){
    Object.assign(known,facts)
  }
  const t=session?.talk??{}
  const resolvedSeed=t.seed??seed??0
  const res=compose(say,{
    seed:resolvedSeed,turn:t.turn??0,talk:t.sinceDraw??0,did:drawn,known,sketched:Boolean(sketched),
    said:t.said??[],lastQuestion:t.lastQuestion??null,questionStreak:t.questionStreak??0,
    lastFactUse:t.lastFactUse??null,lastMove:t.lastMove??null
  })
  return {...res,text:res.reply,question:res.state.lastQuestion}
}

export const talkLabels=Object.freeze({
  acts:book.acts,tones:book.tones,topics:book.topics,moves:book.moves,
  fields:book.fields,kinds:book.kinds,sensitive:book.sensitive
})
