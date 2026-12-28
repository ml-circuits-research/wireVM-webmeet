#!/usr/bin/env node
// Compose N (default 300) replies for held-out lines from runs/v42/talk/program2/fit-holdout.jsonl
// with gold labels (including about and kind), plus M (default 100) whole conversations of >= 4 turns.
// Saves JSONL and readable text under runs/v42/talk/program2/ for manual scoring & audit.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {compose} from '../../wireVMTools/misc/talk.mjs'

const root=resolve(import.meta.dirname,'../..')
const programDir=resolve(root,'runs/v42/talk/program2')
const holdoutPath=resolve(programDir,'fit-holdout.jsonl')
const trainPath=resolve(programDir,'fit-train.jsonl')
const outReplies=resolve(programDir,'sample-300.jsonl')
const outReadable=resolve(programDir,'sample-300.txt')
const outConvs=resolve(programDir,'sample-100-convs.jsonl')
const outConvsTxt=resolve(programDir,'sample-100-convs.txt')

const count=Number(process.argv[2]??300)
const convCount=Number(process.argv[3]??100)
const seedBase=Number(process.argv[4]??2026)

const load=p=>{try{return readFileSync(p,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l))}catch{return []}}

const holdout=load(holdoutPath)
const train=load(trainPath)

// Build pool of held-out turns (preferring real talk turns with labels from holdout)
const holdoutTurns=[]
for(const r of holdout){
  for(let i=0;i<r.turns.length;i++){
    const t=r.turns[i]
    holdoutTurns.push({id:r.turns.length>1?`${r.id}-${i}`:r.id,source:r.id.startsWith('r')?'label':'write',turn:t})
  }
}

// Even stride across holdoutTurns (preferring did=nothing talk turns if pool is larger than count, while keeping a realistic mix)
const talkPool=holdoutTurns.filter(x=>x.turn.drawn==='nothing')
const drawPool=holdoutTurns.filter(x=>x.turn.drawn!=='nothing')
const wantDraw=Math.min(Math.round(count*0.1),drawPool.length)
const wantTalk=count-wantDraw
const stridePick=(arr,n)=>{
  if(arr.length<=n)return arr.slice()
  const out=[],step=arr.length/n
  for(let i=0;i<n;i++)out.push(arr[Math.floor(i*step)])
  return out
}
const picked=[...stridePick(talkPool,wantTalk),...stridePick(drawPool,wantDraw)]

const results=[]
let convState={seed:seedBase}
for(let i=0;i<picked.length;i++){
  if(i%5===0)convState={seed:seedBase+i*17}
  const {id,source,turn}=picked[i]
  const did=typeof turn.drawn==='string'?turn.drawn:(turn.drawn?'changed':'nothing')
  const res=compose(
    {act:turn.act,topic:turn.topic,tone:turn.tone,move:turn.move,field:turn.field,kind:turn.kind??'none',about:turn.about??null},
    {...convState,known:turn.known,talk:turn.talk,did}
  )
  convState=res.state
  results.push({
    idx:i+1,id,source,say:turn.say,before:turn.before,known:turn.known,talk:turn.talk,did,
    input:{act:turn.act,topic:turn.topic,tone:turn.tone,move:turn.move,field:turn.field,kind:turn.kind??null,about:turn.about??null},
    effective:res.choice,reply:res.reply,parts:res.parts,receipt:res.receipt
  })
}

mkdirSync(programDir,{recursive:true})
writeFileSync(outReplies,results.map(r=>JSON.stringify(r)).join('\n')+'\n')
writeFileSync(outReadable,results.map(r=>{
  const tag=r.parts.template?`TPL(${r.parts.template})`:`GEN(${[r.parts.reaction,r.parts.line,r.parts.move].filter(Boolean).join('+')})`
  const ab=r.input.about?` about="${r.input.about}"[${r.input.kind}]`:` [no-about]`
  return `#${String(r.idx).padStart(3,'0')} ${r.id} [${r.input.act}/${r.input.move}/${r.input.tone}/${r.input.topic}${r.input.field?'/'+r.input.field:''}]${ab} did=${r.did} ${tag}\n  V: ${r.say}\n  A: ${r.reply}`
}).join('\n')+'\n')

// 100 whole conversations of at least 4 turns (from holdout first, then train if < 100 in holdout)
const longHoldout=holdout.filter(r=>r.turns.length>=4)
const longTrain=train.filter(r=>r.turns.length>=4)
const convList=[...longHoldout,...stridePick(longTrain,Math.max(0,convCount-longHoldout.length))].slice(0,convCount)

const convResults=[]
let totalTurns=0,tplUsed=0,qRepeats=0,pieceRepeats=0,knownAsked=0
for(let ci=0;ci<convList.length;ci++){
  const r=convList[ci]
  let st={seed:seedBase+ci*97}
  const seenPieces=new Set(),questions=[]
  const turnsOut=[]
  for(let ti=0;ti<r.turns.length;ti++){
    const t=r.turns[ti]
    const did=typeof t.drawn==='string'?t.drawn:(t.drawn?'changed':'nothing')
    const res=compose(
      {act:t.act,topic:t.topic,tone:t.tone,move:t.move,field:t.field,kind:t.kind??'none',about:t.about??null},
      {...st,known:t.known,talk:t.talk,did}
    )
    st=res.state
    totalTurns++
    if(res.parts.template)tplUsed++
    for(const pid of Object.values(res.parts).filter(Boolean)){
      if(seenPieces.has(pid))pieceRepeats++
      seenPieces.add(pid)
    }
    if(res.choice.move==='ask'&&res.choice.field&&t.known?.[res.choice.field])knownAsked++
    if(res.state.lastQuestion){
      if(questions.includes(res.state.lastQuestion))qRepeats++
      questions.push(res.state.lastQuestion)
    }
    turnsOut.push({turn:ti,say:t.say,did,about:t.about??null,kind:t.kind??null,act:t.act,move:t.move,reply:res.reply,parts:res.parts,receipt:res.receipt})
  }
  convResults.push({idx:ci+1,id:r.id,split:ci<longHoldout.length?'holdout':'train',turns:turnsOut,distinctQuestions:new Set(questions).size,totalQuestions:questions.length})
}

writeFileSync(outConvs,convResults.map(c=>JSON.stringify(c)).join('\n')+'\n')
writeFileSync(outConvsTxt,convResults.map(c=>
  `=== CONV #${c.idx} ${c.id} (${c.split}, ${c.turns.length} turns, Q=${c.totalQuestions}/${c.distinctQuestions} unique) ===\n`+
  c.turns.map(t=>`  [t${t.turn} ${t.act}/${t.move} ${t.kind??'-'} ${t.parts.template?'TPL':'GEN'}] V: ${t.say}\n    A: ${t.reply}`).join('\n')
).join('\n\n')+'\n')

const withAbout300=results.filter(r=>r.input.about&&r.input.kind!=='none'&&r.did==='nothing')
const usedTpl300=results.filter(r=>r.parts.template)
console.log(JSON.stringify({
  replies300:results.length,
  withAboutEligible:withAbout300.length,
  usedAboutTemplate:usedTpl300.length,
  conversations:convResults.length,
  holdoutConvs:Math.min(longHoldout.length,convCount),
  convTurns:totalTurns,
  convTemplatesUsed:tplUsed,
  pieceRepeats,
  questionRepeats:qRepeats,
  knownAsked
},null,2))
