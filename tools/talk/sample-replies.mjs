#!/usr/bin/env node
// Compose N (default 300) replies over real labelled lines from fit-train.jsonl / fit-holdout.jsonl
// (preferring real labelled lines r*, falling back to written conversations if needed) using talk.mjs.
// Saves JSONL to runs/v42/talk/program/sample-300.jsonl for manual reading & quality audit.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {compose} from '../../wireVMTools/misc/talk.mjs'

const root=resolve(import.meta.dirname,'../..')
const programDir=resolve(root,'runs/v42/talk/program')
const trainPath=resolve(programDir,'fit-train.jsonl')
const holdoutPath=resolve(programDir,'fit-holdout.jsonl')
const outPath=resolve(programDir,'sample-300.jsonl')

const count=Number(process.argv[2]??300)
const seedBase=Number(process.argv[3]??2026)

function load(p){
  try{
    return readFileSync(p,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l))
  }catch{return []}
}

const all=[...load(trainPath),...load(holdoutPath)]
const realLines=all.filter(r=>r.id.startsWith('r'))
const convs=all.filter(r=>!r.id.startsWith('r'))

// Deterministic stride sampling across all available real labelled lines (and conversations if < count)
const pool=[]
for(const r of realLines){
  const t=r.turns[0]
  pool.push({id:r.id,source:'label',turn:t})
}
if(pool.length<count){
  for(const r of convs){
    for(let i=0;i<r.turns.length;i++){
      pool.push({id:`${r.id}#${i}`,source:'write',turn:r.turns[i]})
    }
  }
}

if(!pool.length){
  console.error('No records available in fit-train.jsonl / fit-holdout.jsonl yet.')
  process.exit(1)
}

// Pick `count` items spread evenly across pool (deterministic)
const picked=[]
if(pool.length<=count){
  picked.push(...pool)
}else{
  const step=pool.length/count
  for(let i=0;i<count;i++)picked.push(pool[Math.floor(i*step)])
}

// Simulate small 3-5 turn conversation sessions so state rules (said, cooldown, streaks) are also exercised,
// while using each line's own known/talk/drawn/before metadata.
const results=[]
let convState={seed:seedBase}
for(let i=0;i<picked.length;i++){
  if(i%5===0)convState={seed:seedBase+i*17}
  const {id,source,turn}=picked[i]
  const did=turn.drawn?'changed':'nothing'
  const res=compose(
    {act:turn.act,topic:turn.topic,tone:turn.tone,move:turn.move,field:turn.field},
    {
      ...convState,
      known:turn.known,
      talk:turn.talk,
      did
    }
  )
  convState=res.state
  results.push({
    idx:i+1,
    id,
    source,
    say:turn.say,
    before:turn.before,
    known:turn.known,
    talk:turn.talk,
    did,
    input:{act:turn.act,topic:turn.topic,tone:turn.tone,move:turn.move,field:turn.field},
    effective:res.choice,
    reply:res.reply,
    parts:res.parts,
    receipt:res.receipt
  })
}

mkdirSync(dirname(outPath),{recursive:true})
writeFileSync(outPath,results.map(r=>JSON.stringify(r)).join('\n')+'\n')
console.log(`Composed ${results.length} replies (${results.filter(r=>r.source==='label').length} from label-*, ${results.filter(r=>r.source==='write').length} from write-*) -> ${outPath}`)
