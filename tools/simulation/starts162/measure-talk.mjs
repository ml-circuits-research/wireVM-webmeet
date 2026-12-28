// measure-talk.mjs: evaluate a fitted smallTalk archive on a held-out labelled JSONL file.
// Reports act, topic, tone, move, field, fact accuracy, known-fact-asked rate, and writes
// a blind judge pairs file (message, reply of today, reply of smallTalk) in random order.
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {loadChunker} from '../../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {emptyWorld,view as worldView} from '../../../wireVMTools/profiling/facts.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {acknowledgement} from '../../../wireVMTools/misc/acknowledge.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {openSmallTalk,applyThresholds,directTalkActs,defaultThresholds,resolveTalkMenu} from '../../../models/textVSA/smalltalk.mjs'
import {vsaFactorPerplexity,evaluatePlausibility} from '../../../models/textVSA/plausibility.mjs'
import {unpack} from '../../../models/common/archive.mjs'
import {applyTurnBefore} from './talk-before.mjs'
import {loadCandidate} from '../load.mjs'

const args=process.argv.slice(2)
const opt=(flag,fallback)=>{const i=args.indexOf(flag);return i>=0?args[i+1]:fallback}
const root=resolve(import.meta.dirname,'../../..')
const archivePath=resolve(opt('--archive'))
const sharedPath=resolve(opt('--shared',resolve(root,'models/textVSA/weights/starts162.zip')))
const dataPath=resolve(opt('--data'))
const labelsPath=resolve(opt('--labels',resolve(root,'../sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json')))
const chunkerPath=resolve(opt('--chunker',resolve(root,'models/textVSA/weights/chunker-i8.sc.gz')))
const axesPath=resolve(opt('--axes',resolve(root,'../sop-llm-dataset/worlds/profiling/discovery/axes.json')))
const outMetrics=opt('--out-metrics')
const outPairs=opt('--out-pairs')
const todayArchive=opt('--today-archive')
const composerPath=opt('--composer',resolve(root,'wireVMTools/misc/talk.mjs'))
const seed=Number(opt('--seed','731'))
// --gold: the replies are composed from the labels of the data and not from the model's choice: the most that the written pieces can give.
const gold=args.includes('--gold')
// --rollout: advance conversation state from smallTalk's own predicted facts/state instead of gold labels.
const rollout=args.includes('--rollout')
// --gated: emit the reply smallTalk would actually show on the page (falling back to today's reply when unsure or generic without {about}).
const gated=args.includes('--gated')
// --full-session: run two real full model.run sessions (smallTalk off vs on), keeping only accepted live-chat effects and previous assistant replies in context.
const fullSession=args.includes('--full-session')
const sure=Number(opt('--sure',String(defaultThresholds.sure)))
const sureTopic=Number(opt('--sure-topic',String(defaultThresholds.sureTopic)))
const sureAbout=Number(opt('--sure-about',String(defaultThresholds.sureAbout)))

const labels=JSON.parse(readFileSync(labelsPath,'utf8'))
const axes=JSON.parse(readFileSync(axesPath,'utf8'))
const wasm=readFileSync(resolve(root,'models/common/assets/kernels.wasm'))
const chunker=await loadChunker(readFileSync(chunkerPath),{wasm})

const toBuf=p=>Uint8Array.from(readFileSync(p)).buffer
const sharedBuf=toBuf(sharedPath)
const archiveBuf=toBuf(archivePath)
const wasmBuf=Uint8Array.from(wasm).buffer

// Optional reply composer (wireVMTools/misc/talk.mjs).
let compose=null,composerName='fallback'
if(composerPath&&existsSync(composerPath)){
  const mod=await import(pathToFileURL(resolve(composerPath)).href)
  compose=mod.composeReply??mod.compose??mod.talkReply??mod.default??null
  if(typeof compose==='function')composerName=composerPath
}
const fallbackCompose=({say})=>{
  const parts=[`[${say.act}/${say.tone}]`,`(${say.topic})`]
  if(say.kind&&say.kind!=='none'&&say.about)parts.push(`<${say.kind}:${say.about}>`)
  if(say.move==='ask'&&say.field)parts.push(`ask:${say.field}`)
  else if(say.move!=='none')parts.push(say.move)
  return {text:parts.join(' ')}
}
const runCompose=compose??fallbackCompose

// The scores of the last call: how far the chosen act, topic, move, kind and thing to take up stand before the next best.
let seen=null
const saySlots=()=>st.config.slots[st.config.ops.indexOf('tool.dialog-say')]
const ahead=()=>Object.fromEntries((seen?.scores??[]).map((v,k)=>[saySlots()[k],Object.values(v).sort((a,b)=>b-a)]).filter(([k])=>['act','topic','move','kind','about'].includes(k)).map(([k,s])=>[k,s.length>1?+(s[0]-s[1]).toFixed(3):null]))
const stArch=await unpack(archiveBuf.slice(0))
const stMenu=await resolveTalkMenu(labels,axes,stArch.get('manifest.json')?.dataset)
const st=await openSmallTalk({
  item:{name:'smallTalk',mode:'textVSA',variant:'twice'},
  menu:stMenu,
  sure,sureTopic,sureAbout,
  load:async name=>{
    if(name==='kernels.wasm')return wasmBuf
    if(name==='smallTalk.zip')return archiveBuf
    if(name.endsWith('.zip'))return sharedBuf
    throw Error('Unexpected asset '+name)
  },
  labels,axes,chunker,compose:runCompose,trace:x=>{seen=x}
})

// Optional full today-model reply runner (if --today-archive is given); otherwise uses today's acknowledgement().
// Runs with the exact page configuration (installCircuits, syntacticChunker, courtesy).
let todayRunner=null
if(todayArchive){
  todayRunner=await loadCandidate('textVSA',resolve(todayArchive),undefined,undefined,{reusePrefix:false,circuits:false,syntacticChunker:true})
  installCircuits(todayRunner.model)
}
if(fullSession&&!todayRunner){
  throw Error('--full-session requires --today-archive to run real two-session comparison')
}
let stRunner=null
if(fullSession){
  stRunner=await loadCandidate('textVSA',resolve(todayArchive),undefined,undefined,{reusePrefix:false,circuits:false,syntacticChunker:true})
  stRunner.runtime.host={...stRunner.runtime.host,smallTalk:true}
  stRunner.runtime.dialog=[st]
  installCircuits(stRunner.model)
}

const lower=s=>String(s??'').trim().toLowerCase()
const pct=(n,d)=>d?Number((100*n/d).toFixed(2)):0

// Seeded PRNG (mulberry32) for deterministic blind pair shuffling.
function rng(s){
  let a=s>>>0
  return ()=>{a=(a+0x6d2b79f5)>>>0;let t=Math.imul(a^(a>>>15),1|a);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296}
}
const rand=rng(seed)

function normalizeConv(row){
  if(Array.isArray(row.turns))return {id:String(row.id),turns:row.turns}
  const convertMsg=m=>{
    const segs=Array.isArray(m.segments)?m.segments:[]
    const say=m.say??m.text??segs.map(s=>s.text).join('')
    const facts=Array.isArray(m.facts)?m.facts:segs.flatMap(s=>(s.facts??[]).map(f=>Array.isArray(f)?f:[f.field,f.value]))
    const traits=Array.isArray(m.traits)?m.traits:segs.flatMap(s=>(s.traits??[]).map(t=>Array.isArray(t)?t:[t.axis,t.score]))
    const sketch=m.sketch!==undefined?m.sketch:(segs.find(s=>s.sketch)?.sketch??null)
    return {say,facts,traits,sketch,drawn:m.drawn??m.did??'nothing',act:m.act,topic:m.topic,tone:m.tone,move:m.move,field:m.field??null,kind:m.kind??null,about:m.about??null,known:m.known,talk:m.talk,before:m.before}
  }
  if(Array.isArray(row.messages))return {id:String(row.id??row.card),turns:row.messages.map(convertMsg)}
  return {id:String(row.id??''),turns:[convertMsg(row)]}
}

const lines=readFileSync(dataPath,'utf8').split('\n').filter(Boolean).map(JSON.parse)
// Pragmatic act compatibility groups for open-ended dialogue evaluation (prevents over-optimizing 1-of-16 exact label identity).
const ACT_COMPAT_GROUP=Object.freeze({
  sympathy:'empathy',trouble:'empathy',
  'good-news':'celebrate',praise:'celebrate',encouragement:'celebrate',
  plain:'converse',musing:'converse',opinion:'converse',question:'converse',
  complaint:'repair',apology:'repair',
  greeting:'greeting',farewell:'farewell',thanks:'thanks',
  'about-assistant':'about-assistant','no-answer':'no-answer'
})
const NEG_ACTS=new Set(['sympathy','trouble','complaint','apology'])
const POS_ACTS=new Set(['good-news','praise','encouragement','thanks'])
const POS_TONES=new Set(['warm','cheerful','playful','bright','joking','upbeat','excited','happy'])
const NEG_TONES=new Set(['sad','sympathetic','heavy','grim','somber','sorry'])
const toneClash=(act,tone)=>Boolean((NEG_ACTS.has(act)&&POS_TONES.has(tone))||(POS_ACTS.has(act)&&NEG_TONES.has(tone)))
const actsCompatible=(predAct,goldAct,predTone)=>Boolean(predAct&&goldAct&&(predAct===goldAct||(ACT_COMPAT_GROUP[predAct]&&ACT_COMPAT_GROUP[predAct]===ACT_COMPAT_GROUP[goldAct]))&&!toneClash(goldAct,predTone))
const c={
  turns:0,dialogSay:0,spoken:0,spokenActOk:0,
  act:0,compatibleAct:0,toneClashCount:0,groundedSpecific:0,
  topic:0,tone:0,move:0,
  pplRightSum:0,pplRightN:0,pplWrongSum:0,pplWrongN:0,
  turnPplSum:0,turnCovSum:0,turnQSum:0,turnPlausN:0,
  kindRight:0,goldKind:0,
  aboutRight:0,goldAbout:0,aboutWhenBoth:0,bothAbout:0,
  fieldRight:0,goldAsk:0,fieldOnBothAsk:0,bothAsk:0,
  predAsk:0,knownFactAsked:0,
  factTurnExact:0,factGoldMatched:0,factGoldTotal:0,factPredTotal:0,
  turnsWithGoldFact:0,factTurnExactNonEmpty:0,
  traitGoldMatched:0,traitGoldTotal:0,traitPredTotal:0,
  sketchExact:0,sketchWhenDrawn:0
}
const pairs=[]

let ackDiffFromReal=0
for(const raw of lines){
  const conv=normalizeConv(raw)
  let session={world:emptyWorld(),index:0,talk:{sinceDraw:0}}
  let todayStory={}
  let todayState=todayRunner?start(initial([])):null
  let stFullState=stRunner?start(initial([])):null
  let prevMessage='',prevToday='',prevSmallTalk=''
  for(const [ti,turn] of conv.turns.entries()){
    const id=conv.turns.length>1?`${conv.id}-${ti}`:conv.id
    if(turn.known){
      const j=[...session.world.journal]
      for(const [f,v] of Object.entries(turn.known)){
        if(v!=null&&String(v).trim())j.push({subject:'user',category:'person',field:f,value:String(v),turn:0,speaker:'user',positive:true})
      }
      session={...session,world:{...session.world,journal:j}}
      if(ti===0&&todayState){
        const bw0=todayState.world??emptyWorld()
        const j0=[...bw0.journal]
        for(const [f,v] of Object.entries(turn.known)){
          if(v!=null&&String(v).trim())j0.push({subject:'user',category:'person',field:f,value:String(v),turn:0,speaker:'user',positive:true})
        }
        todayState={...todayState,world:{...bw0,journal:j0}}
      }
      if(ti===0&&stFullState){
        const bw1=stFullState.world??emptyWorld()
        const j1=[...bw1.journal]
        for(const [f,v] of Object.entries(turn.known)){
          if(v!=null&&String(v).trim())j1.push({subject:'user',category:'person',field:f,value:String(v),turn:0,speaker:'user',positive:true})
        }
        stFullState={...stFullState,world:{...bw1,journal:j1}}
      }
    }
    if(turn.talk!==undefined)session={...session,talk:{...session.talk,sinceDraw:Number(turn.talk)|0}}
    if(!rollout||ti===0)session=applyTurnBefore(session,turn)
    const sayText=String(turn.say??'').trim()
    if(!sayText)continue
    const drawn=turn.drawn??'nothing'
    c.turns++

    const knownBefore=new Set(
      [...worldView(session.world).facts.values()].filter(f=>f.subject==='user'&&f.positive).map(f=>f.field)
    )
    const goldFacts=(turn.facts??[]).map(p=>Array.isArray(p)?[p[0],lower(p[1])]:[p.field,lower(p.value)])
    const knownWithCurrent=new Set([...knownBefore,...goldFacts.map(([f])=>f)])

    const pred=st.predict(session,sayText,drawn),margins=pred.margins??ahead()
    const wireText=new Map(pred.wires.filter(w=>w.type==='vm.value').map(w=>[w.id,get(w,'text')]))

    // dialog-say metrics
    const sayCall=pred.calls.find(x=>x.type==='tool.dialog-say')
    let sayObj=null
    if(sayCall){
      c.dialogSay++
      const predKind=sayCall.args.kind?sayCall.args.kind.slice(5):'none'
      const predAbout=predKind!=='none'&&sayCall.args.about?(wireText.get(sayCall.args.about)??null):null
      sayObj={
        act:sayCall.args.act.slice(4),
        topic:sayCall.args.topic.slice(6),
        tone:sayCall.args.tone.slice(5),
        move:sayCall.args.move.slice(5),
        field:sayCall.args.move==='move.ask'&&sayCall.args.field?sayCall.args.field.slice(6):null,
        kind:predAbout?predKind:'none',
        about:predAbout
      }
      if(sayObj.act===turn.act)c.act++
      if(actsCompatible(sayObj.act,turn.act,sayObj.tone))c.compatibleAct++
      if(toneClash(turn.act,sayObj.tone))c.toneClashCount++
      const actStat=vsaFactorPerplexity(seen?.scores?.[saySlots().indexOf('act')]??{})
      const topicStat=vsaFactorPerplexity(seen?.scores?.[saySlots().indexOf('topic')]??{})
      const aboutStat=vsaFactorPerplexity(seen?.scores?.[saySlots().indexOf('about')]??{},pred.wires)
      if(sayObj.act===turn.act){c.pplRightSum+=actStat.ppl;c.pplRightN++}
      else{c.pplWrongSum+=actStat.ppl;c.pplWrongN++}
      const pl=evaluatePlausibility({
        reading:pred.reading,calls:pred.calls,inputWires:pred.wires,
        factorStats:[actStat,topicStat,aboutStat],
        question:turn.move==='ask',answered:Boolean(sayObj.about||pred.calls.some(x=>x.type==='tool.frame-set')),
        changed:false,repeated:false,
        knownFactAsked:Boolean(sayObj.move==='ask'&&sayObj.field&&knownWithCurrent.has(sayObj.field)),
        toneClash:toneClash(turn.act,sayObj.tone)
      })
      c.turnPplSum+=pl.meanPpl;c.turnCovSum+=pl.coverage;c.turnQSum+=pl.q;c.turnPlausN++
      if(sayObj.topic===turn.topic)c.topic++
      if(sayObj.tone===turn.tone)c.tone++
      if(sayObj.move===turn.move)c.move++
      const msgLow=lower(sayText)
      const groundedAbout=Boolean(sayObj.about&&msgLow.includes(lower(sayObj.about)))
      if(groundedAbout||directTalkActs.has(sayObj.act)||pred.calls.some(x=>x.type==='tool.frame-set'))c.groundedSpecific++
      if(sayObj.move==='ask'){
        c.predAsk++
        if(sayObj.field&&knownWithCurrent.has(sayObj.field))c.knownFactAsked++
      }
    }
    if(turn.kind!=null){
      c.goldKind++
      if(sayObj?.kind===turn.kind)c.kindRight++
      if(turn.kind!=='none'&&turn.about){
        c.goldAbout++
        if(sayObj?.about){
          c.bothAbout++
          if(lower(sayObj.about)===lower(turn.about)){c.aboutRight++;c.aboutWhenBoth++}
        }
      }
    }
    if(turn.move==='ask'){
      c.goldAsk++
      if(sayObj?.move==='ask'){
        c.bothAsk++
        if(sayObj.field===turn.field){c.fieldRight++;c.fieldOnBothAsk++}
      }
    }

    // fact metrics
    const predFacts=pred.calls.filter(x=>x.type==='tool.frame-set').map(x=>[x.args.field.slice(6),lower(wireText.get(x.args.value)??'')])
    const keyOf=([f,v])=>f+'='+v
    const goldSet=new Set(goldFacts.map(keyOf)),predSet=new Set(predFacts.map(keyOf))
    const exactFacts=goldSet.size===predSet.size&&[...goldSet].every(k=>predSet.has(k))
    if(exactFacts)c.factTurnExact++
    if(goldSet.size){c.turnsWithGoldFact++;if(exactFacts)c.factTurnExactNonEmpty++}
    c.factGoldTotal+=goldSet.size;c.factPredTotal+=predSet.size
    for(const k of goldSet)if(predSet.has(k))c.factGoldMatched++

    // trait metrics
    const goldTraits=new Set((turn.traits??[]).map(p=>Array.isArray(p)?`${p[0]}=${p[1]}`:`${p.axis}=${p.score}`))
    const predTraits=new Set(pred.calls.filter(x=>x.type==='tool.profile-infer').map(x=>`${x.args.axis.slice(5)}=${x.args.score.slice(6)}`))
    c.traitGoldTotal+=goldTraits.size;c.traitPredTotal+=predTraits.size
    for(const k of goldTraits)if(predTraits.has(k))c.traitGoldMatched++

    // sketch metrics
    const sketchCall=pred.calls.find(x=>x.type==='tool.draw-sketch')
    const predSketch=sketchCall?lower(wireText.get(sketchCall.args.subject)??''):null
    if(sketchCall&&drawn!=='nothing')c.sketchWhenDrawn++
    if((turn.sketch?lower(turn.sketch):null)===predSketch)c.sketchExact++

    // Reply of smallTalk vs reply of today for blind judge
    let said=gold?{act:turn.act,topic:turn.topic,tone:turn.tone,move:turn.move,field:turn.field??null,kind:turn.kind??'none',about:turn.about??null}:sayObj
    let todayReply=''
    const ack=acknowledgement(todayStory,pred.reading)
    todayStory=ack.story
    if(todayRunner){
      const r=await todayRunner.model.run(todayRunner.runtime,todayState,pred.reading)
      if(!r.error&&!r.cancelled)todayState=r.session
      todayReply=r.presentation?.text??r.response??r.error??''
      if(todayReply.trim()!==ack.wording.trim())ackDiffFromReal++
    }else{
      todayReply=ack.wording
    }
    let composedRes=null,stReply=todayReply,stAccepted=false,stAction='pass'
    if(fullSession&&stRunner){
      const rOff=todayRunner.lastResult??null
      const rOn=await stRunner.model.run(stRunner.runtime,stFullState,pred.reading)
      const okOn=!rOn.error&&!rOn.cancelled&&!rOn.receipts?.some(x=>Boolean(x?.issue))
      if(okOn)stFullState=rOn.session
      stReply=rOn.presentation?.text??rOn.response??rOn.error??''
      stAccepted=Boolean(okOn&&(rOn.dialog?.some(d=>d.module==='smallTalk'&&d.action!=='pass')||rOn.smallTalk))
      stAction=rOn.dialog?.find(d=>d.module==='smallTalk')?.action??'pass'
      if(sayObj)said=sayObj
    }else if(gated&&!gold){
      const checked=applyThresholds(sayObj,margins,{sure,sureTopic,sureAbout})
      if(checked.sure){
        composedRes=await runCompose({session,say:checked.say,drawn,labels:st.config.labels,facts:worldView(session.world).facts})
        const cand=composedRes?.text??composedRes?.reply??''
        const isDirect=directTalkActs.has(checked.say.act)||st.config.labels.sensitive.has(checked.say.topic)
        if(cand&&(drawn!=='nothing'||isDirect||composedRes?.parts?.template)){
          stReply=cand
          said=checked.say
          c.spoken++
          if(checked.say.act===turn.act)c.spokenActOk++
        }
      }
    }else{
      composedRes=said?await runCompose({session,say:said,drawn,labels:st.config.labels,facts:worldView(session.world).facts}):null
      stReply=composedRes?.text??composedRes?.reply??''
    }
    const knownObj=Object.fromEntries([...worldView((fullSession&&stFullState?stFullState:session).world).facts.values()].filter(f=>f.subject==='user'&&f.positive).map(f=>[f.field,f.value]))
    pairs.push({
      id,message:sayText,today:todayReply,smallTalk:stReply,say:said,ahead:margins,
      ...(fullSession?{smallTalkAccepted:stAccepted,smallTalkAction:stAction}:{}),
      context:{prevMessage,prevAssistant:prevSmallTalk||prevToday,prevToday,prevSmallTalk,drawn,known:knownObj}
    })
    prevMessage=sayText;prevToday=todayReply;prevSmallTalk=stReply

    // Advance conversation session: either from smallTalk's own predicted calls (--rollout) or gold labels.
    const nextJournal=[...session.world.journal]
    const nextIndex=session.index+2
    const sinceDraw=drawn==='changed'?0:(session.talk.sinceDraw+1)
    if(rollout){
      for(const [f,v] of predFacts){
        if(f&&v)nextJournal.push({subject:'user',category:'person',field:f,value:String(v),turn:session.index,speaker:'user',positive:true})
      }
      const prevT=session.talk??{}
      const q=composedRes?.state?.lastQuestion??composedRes?.question??(sayObj?.move==='ask'?sayObj.field:null)
      const askedQ=Boolean((typeof q==='string'&&q.includes('?'))||sayObj?.move==='ask')
      session={
        index:nextIndex,
        world:{...session.world,journal:nextJournal},
        talk:sayObj?{
          topic:sayObj.topic,lastAct:sayObj.act,lastMove:sayObj.move,
          lastField:sayObj.move==='ask'?sayObj.field:null,
          lastQuestion:q,askedQuestion:askedQ,askedTurn:sayObj.move==='ask'&&sayObj.field&&askedQ?nextIndex:null,
          sinceDraw,
          said:composedRes?.state?.said??prevT.said??[],
          turn:composedRes?.state?.turn??((Number(prevT.turn??0)|0)+1),
          questionStreak:composedRes?.state?.questionStreak??prevT.questionStreak??0,
          lastFactUse:composedRes?.state?.lastFactUse!==undefined?composedRes.state.lastFactUse:(prevT.lastFactUse??null),
          seed:composedRes?.state?.seed??prevT.seed??0
        }:{...prevT,sinceDraw}
      }
    }else{
      for(const pair of (turn.facts??[])){
        const [f,v]=Array.isArray(pair)?pair:[pair.field,pair.value]
        if(f&&v)nextJournal.push({subject:'user',category:'person',field:f,value:String(v),turn:session.index,speaker:'user',positive:true})
      }
      const askedField=turn.move==='ask'?turn.field:null
      session={
        index:nextIndex,
        world:{...session.world,journal:nextJournal},
        talk:{topic:turn.topic,lastAct:turn.act,lastMove:turn.move,lastField:askedField,lastQuestion:askedField,
          askedQuestion:Boolean(askedField),askedTurn:askedField?nextIndex:null,sinceDraw}
      }
    }
  }
}

const summary={
  archive:archivePath,shared:sharedPath,data:dataPath,composer:composerName,
  mode:fullSession?'full-session':rollout?'rollout':'gold-state',
  gated,
  todayMode:todayArchive?'textVSA':'acknowledgement',
  ...(todayArchive?{ackDiffFromReal}:{}),
  turns:c.turns,
  answeredShare:[c.spoken,c.turns,pct(c.spoken,c.turns)],
  precisionWhenAnswering:[c.spokenActOk,c.spoken,pct(c.spokenActOk,c.spoken)],
  dialogSay:[c.dialogSay,c.turns,pct(c.dialogSay,c.turns)],
  act:[c.act,c.turns,pct(c.act,c.turns)],
  compatibleAct:[c.compatibleAct,c.turns,pct(c.compatibleAct,c.turns)],
  toneClash:c.toneClashCount,
  groundedSpecificShare:[c.groundedSpecific,c.turns,pct(c.groundedSpecific,c.turns)],
  topic:[c.topic,c.turns,pct(c.topic,c.turns)],
  tone:[c.tone,c.turns,pct(c.tone,c.turns)],
  move:[c.move,c.turns,pct(c.move,c.turns)],
  kind:[c.kindRight,c.goldKind,pct(c.kindRight,c.goldKind)],
  about:[c.aboutRight,c.goldAbout,pct(c.aboutRight,c.goldAbout)],
  aboutWhenBoth:[c.aboutWhenBoth,c.bothAbout,pct(c.aboutWhenBoth,c.bothAbout)],
  field:[c.fieldRight,c.goldAsk,pct(c.fieldRight,c.goldAsk)],
  fieldWhenBothAsk:[c.fieldOnBothAsk,c.bothAsk,pct(c.fieldOnBothAsk,c.bothAsk)],
  fact:{
    turnExact:[c.factTurnExact,c.turns,pct(c.factTurnExact,c.turns)],
    turnExactOnFactTurns:[c.factTurnExactNonEmpty,c.turnsWithGoldFact,pct(c.factTurnExactNonEmpty,c.turnsWithGoldFact)],
    recall:[c.factGoldMatched,c.factGoldTotal,pct(c.factGoldMatched,c.factGoldTotal)],
    precision:[c.factGoldMatched,c.factPredTotal,pct(c.factGoldMatched,c.factPredTotal)]
  },
  knownFactAsked:{
    ofPredictedAsk:[c.knownFactAsked,c.predAsk,pct(c.knownFactAsked,c.predAsk)],
    ofAllTurns:[c.knownFactAsked,c.turns,pct(c.knownFactAsked,c.turns)]
  },
  trait:{
    recall:[c.traitGoldMatched,c.traitGoldTotal,pct(c.traitGoldMatched,c.traitGoldTotal)],
    precision:[c.traitGoldMatched,c.traitPredTotal,pct(c.traitGoldMatched,c.traitPredTotal)]
  },
  sketch:{exact:[c.sketchExact,c.turns,pct(c.sketchExact,c.turns)],whenDrawn:c.sketchWhenDrawn},
  plausibility:{
    meanActPplWhenRight:c.pplRightN?+(c.pplRightSum/c.pplRightN).toFixed(3):null,
    meanActPplWhenWrong:c.pplWrongN?+(c.pplWrongSum/c.pplWrongN).toFixed(3):null,
    meanTurnPpl:c.turnPlausN?+(c.turnPplSum/c.turnPlausN).toFixed(3):null,
    meanCoverage:c.turnPlausN?+(c.turnCovSum/c.turnPlausN).toFixed(3):null,
    meanPlausibilityQ:c.turnPlausN?+(c.turnQSum/c.turnPlausN).toFixed(3):null
  }
}

if(outMetrics)writeFileSync(resolve(outMetrics),JSON.stringify(summary,null,2)+'\n')
if(outPairs){
  // Fisher-Yates shuffle + per-item coin flip for blind judging
  const shuffled=pairs.slice()
  for(let i=shuffled.length-1;i>0;i--){
    const j=Math.floor(rand()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]
  }
  const blindLines=[],keyLines=[]
  for(const item of shuffled){
    const flip=rand()<0.5
    const blindCtx={
      prevMessage:item.context.prevMessage,
      prevA:flip?item.context.prevSmallTalk:item.context.prevToday,
      prevB:flip?item.context.prevToday:item.context.prevSmallTalk,
      drawn:item.context.drawn,
      known:item.context.known
    }
    blindLines.push(JSON.stringify({id:item.id,message:item.message,context:blindCtx,a:flip?item.smallTalk:item.today,b:flip?item.today:item.smallTalk}))
    keyLines.push(JSON.stringify({id:item.id,a:flip?'smallTalk':'today',b:flip?'today':'smallTalk',say:item.say,ahead:item.ahead}))
  }
  const outP=resolve(outPairs)
  writeFileSync(outP,blindLines.join('\n')+'\n')
  writeFileSync(outP.replace(/\.jsonl$/,'')+'.key.jsonl',keyLines.join('\n')+'\n')
}
console.log(JSON.stringify(summary,null,2))
await todayRunner?.model?.close?.()
await todayRunner?.runtime?.lib?.close?.()
