// pack-talk.mjs: encode smallTalk JSONL conversations into textVSA wire arrays + words.jsonl
// using syntacticChunker (no syntax reader). Driven by pack-talk.py.
import {readFileSync} from 'node:fs'
import {open} from 'node:fs/promises'
import {createInterface} from 'node:readline'
import {resolve} from 'node:path'
import {loadChunker} from '../../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {emptyWorld} from '../../../wireVMTools/profiling/facts.mjs'
import {
  drawnValues,talkMenu,encodeTalkTurn,findLiteralWire,talkCallWires,talkTarget,normalizeTalkCall
} from '../../../models/textVSA/smalltalk.mjs'
import {applyTurnBefore} from './talk-before.mjs'
import {encoder} from '../../context/encode.mjs'

const args=process.argv.slice(2)
const opt=(flag,fallback)=>{const i=args.indexOf(flag);return i>=0?args[i+1]:fallback}
const root=resolve(import.meta.dirname,'../../..')
const labelsPath=resolve(opt('--labels',resolve(root,'../sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json')))
const chunkerPath=resolve(opt('--chunker',resolve(root,'models/textVSA/weights/chunker-i8.sc.gz')))
const axesPath=resolve(opt('--axes',resolve(root,'../sop-llm-dataset/worlds/profiling/discovery/axes.json')))
const auditPath=resolve(opt('--audit'))
const wordsPath=resolve(opt('--words'))

const labels=JSON.parse(readFileSync(labelsPath,'utf8'))
const axes=JSON.parse(readFileSync(axesPath,'utf8'))
const wasm=readFileSync(resolve(root,'models/common/assets/kernels.wasm'))
const chunker=await loadChunker(readFileSync(chunkerPath),{wasm})
const config=await talkMenu(labels,axes)
const codec=encoder({lib:{config}})

const validActs=new Set(config.labels.act)
const validTopics=new Set(config.labels.topic)
const validTones=new Set(config.labels.tone)
const validMoves=new Set(config.labels.move)
const validFields=new Set(config.labels.field)
const validKinds=new Set(config.labels.kind)
const validAxes=new Set(config.axes.map(a=>a.id))
const validScores=new Set([1,2,3,4,5])

// Normalize either Goal 3 format {id, turns:[...]} or brief format {card, messages:[...]} / {id, segments:[...]}.
function normalizeConversation(row){
  if(row.skip)return {id:String(row.id??row.card??''),turns:[],skipped:true}
  if(Array.isArray(row.turns))return {id:String(row.id),turns:row.turns}
  const convertMsg=m=>{
    const segs=Array.isArray(m.segments)?m.segments:[]
    const say=m.say??m.text??segs.map(s=>s.text).join('')
    const facts=Array.isArray(m.facts)?m.facts:segs.flatMap(s=>(s.facts??[]).map(f=>Array.isArray(f)?f:[f.field,f.value]))
    const traits=Array.isArray(m.traits)?m.traits:segs.flatMap(s=>(s.traits??[]).map(t=>Array.isArray(t)?t:[t.axis,t.score]))
    const sketch=m.sketch!==undefined?m.sketch:(segs.find(s=>s.sketch)?.sketch??null)
    const drawn=m.drawn??m.did??'nothing'
    return {say,facts,traits,sketch,drawn,act:m.act,topic:m.topic,tone:m.tone,move:m.move,field:m.field??null,
      kind:m.kind??null,about:m.about??null,known:m.known,talk:m.talk,before:m.before}
  }
  if(Array.isArray(row.messages))return {id:String(row.id??row.card),turns:row.messages.map(convertMsg)}
  if(Array.isArray(row.segments)||typeof row.text==='string')return {id:String(row.id),turns:[convertMsg(row)]}
  return {id:String(row.id??''),turns:[]}
}

function seedKnown(session,known){
  if(!known||typeof known!=='object')return session
  const journal=[...session.world.journal]
  for(const [field,val] of Object.entries(known)){
    if(val==null||!String(val).trim()||!validFields.has(field))continue
    const exists=journal.some(f=>f.subject==='user'&&f.field===field&&f.positive&&f.value===String(val))
    if(!exists)journal.push({subject:'user',category:'person',field,value:String(val),turn:0,speaker:'user',positive:true})
  }
  return {...session,world:{...session.world,journal}}
}

function advanceSession(session,turn){
  const journal=[...session.world.journal]
  for(const pair of (turn.facts??[])){
    const [field,value]=Array.isArray(pair)?pair:[pair?.field,pair?.value]
    if(validFields.has(field)&&typeof value==='string'&&value.trim()){
      journal.push({subject:'user',category:'person',field,value:value.trim(),turn:session.index,speaker:'user',positive:true})
    }
  }
  const drawn=turn.drawn??'nothing'
  const prev=session.talk??{}
  const sinceDraw=drawn==='changed'?0:(Number(prev.sinceDraw??0)|0)+1
  const nextIndex=session.index+2
  const askedField=turn.move==='ask'&&validFields.has(turn.field)?turn.field:null
  return {
    ...session,
    index:nextIndex,
    world:{...session.world,journal},
    talk:{
      topic:validTopics.has(turn.topic)?turn.topic:(prev.topic??null),
      lastAct:validActs.has(turn.act)?turn.act:(prev.lastAct??null),
      lastMove:validMoves.has(turn.move)?turn.move:(prev.lastMove??null),
      lastField:askedField,
      lastQuestion:askedField,
      askedQuestion:Boolean(askedField),
      askedTurn:askedField?nextIndex:null,
      sinceDraw
    }
  }
}

const auditFile=await open(auditPath,'wx')
const wordsFile=await open(wordsPath,'wx')
const output=x=>console.log(JSON.stringify(x))

try{
  output({...codec.header,config:{...codec.header.config,talk:true}})
  for await(const line of createInterface({input:process.stdin})){
    const req=JSON.parse(line)
    if(req.seeds){output(codec.atoms(req.seeds));continue}
    const conv=normalizeConversation(req)
    const dropped={emptyMessage:0,invalidDrawn:0,invalidLabel:0,missingAskField:0,sketchWhenDrawn:0,invalidTrait:0,missingText:0,unreachableAbout:0}
    const kept=[],memories=[]
    let session={world:emptyWorld(),index:0,talk:{sinceDraw:0}}
    for(const [ti,turn] of conv.turns.entries()){
      const rowId=conv.turns.length>1?`${conv.id}-${ti}`:conv.id
      if(turn.known)session=seedKnown(session,turn.known)
      if(turn.talk!==undefined)session={...session,talk:{...session.talk,sinceDraw:Number(turn.talk)|0}}
      session=applyTurnBefore(session,turn)
      const say=String(turn.say??'').trim()
      const drawn=turn.drawn??'nothing'
      let dropReason=null
      if(!say)dropReason='emptyMessage'
      else if(!drawnValues.includes(drawn))dropReason='invalidDrawn'
      else if(!validActs.has(turn.act)||!validTopics.has(turn.topic)||!validTones.has(turn.tone)||!validMoves.has(turn.move))dropReason='invalidLabel'
      else if(turn.kind!=null&&!validKinds.has(turn.kind))dropReason='invalidLabel'
      else if(turn.move==='ask'&&!validFields.has(turn.field))dropReason='missingAskField'
      else if(drawn!=='nothing'&&turn.sketch)dropReason='sketchWhenDrawn'
      if(dropReason){dropped[dropReason]++;session=advanceSession(session,turn);continue}

      const encoded=encodeTalkTurn(config,session,say,drawn,chunker)
      const calls=[]
      for(const pair of (turn.facts??[])){
        const [field,value]=Array.isArray(pair)?pair:[pair?.field,pair?.value]
        if(!validFields.has(field)){dropReason='invalidLabel';break}
        const lit=findLiteralWire(encoded.wires,value)
        if(!lit){dropReason='missingText';break}
        calls.push({type:'tool.frame-set',args:{subject:'party.user',field:'field.'+field,value:lit.id}})
      }
      if(!dropReason){
        for(const pair of (turn.traits??[])){
          const [axis,score]=Array.isArray(pair)?pair:[pair?.axis,pair?.score]
          if(!validAxes.has(axis)||!validScores.has(Number(score))){dropReason='invalidTrait';break}
          calls.push({type:'tool.profile-infer',args:{axis:'axis.'+axis,score:'score.'+Number(score)}})
        }
      }
      if(!dropReason&&turn.sketch){
        const lit=findLiteralWire(encoded.wires,turn.sketch)
        if(!lit)dropReason='missingText'
        else calls.push({type:'tool.draw-sketch',args:{subject:lit.id}})
      }
      if(dropReason){dropped[dropReason]++;session=advanceSession(session,turn);continue}

      const sayArgs={act:'act.'+turn.act,topic:'topic.'+turn.topic,tone:'tone.'+turn.tone,move:'move.'+turn.move}
      if(turn.move==='ask')sayArgs.field='field.'+turn.field
      if(turn.kind!=null){
        sayArgs.kind='kind.'+turn.kind
        if(turn.kind!=='none'){
          const lit=findLiteralWire(encoded.wires,turn.about)
          if(!lit){dropped.unreachableAbout++;session=advanceSession(session,turn);continue}
          sayArgs.about=lit.id
        }
      }
      calls.push({type:'tool.dialog-say',args:sayArgs})

      const targets=[]
      for(const [ci,call] of calls.entries()){
        targets.push(talkTarget(config,encoded.enc,call))
        encoded.enc.add(talkCallWires(ci+1,call))
      }
      targets.push(talkTarget(config,encoded.enc,null))

      const knownCount=encoded.enc.handles.length-encoded.enc.features.length
      const at=new Map(encoded.enc.handles.map((h,i)=>[h,i-knownCount]).filter(([,i])=>i>=0))
      const wires=[]
      for(const w of encoded.wires){
        if(!at.has(w.id)||w.type!=='vm.value')continue
        const refs=w.slots.filter(s=>s[1]==='ref'&&at.has(s[2])).map(s=>at.get(s[2]))
        wires.push([at.get(w.id),w.type,String(w.slots.find(s=>s[0]==='text')?.[2]??''),refs])
      }
      const wordsEntry={
        id:rowId,cells:encoded.enc.features.length,world:encoded.enc.worldCount,say,
        words:encoded.words.map((w,k)=>[w,[],encoded.pauses[k]?1:0]),
        wires
      }
      await wordsFile.writeFile(JSON.stringify(wordsEntry)+'\n')
      await auditFile.writeFile(JSON.stringify({
        id:rowId,parent:conv.id,turn:ti,say,drawn,
        calls:calls.map(normalizeTalkCall)
      })+'\n')
      kept.push({enc:encoded.enc,targets})
      memories.push(encoded.enc.worldCount)
      session=advanceSession(session,turn)
    }
    if(kept.length){
      output({...codec.encode(kept),memory:memories,dropped,turns:conv.turns.length})
    }else{
      output({empty:true,dropped,turns:conv.turns.length})
    }
  }
}finally{
  await auditFile.close()
  await wordsFile.close()
}
