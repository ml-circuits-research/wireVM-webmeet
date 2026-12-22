// Same input4 encoder with the fully recorded per-conversation tie order. Re-execute all turns.
import {createInterface} from 'node:readline'
import {open} from 'node:fs/promises'
import {encoder} from '../../context/encode.mjs'
import {load} from '../backward31/core.mjs'
import {assert,digest,hash} from '../profile31/common.mjs'
import {suite} from './run.mjs'
const [path]=process.argv.slice(2)
const log=await open(path,'wx')
const plans=new Map(load('../conversationPlans38/returns/requests.jsonl').map(item=>[item.id,item]))
const {run,active,close}=await suite(),codec=encoder(active)
async function encode({trainTurns,...doc}){
  assert(doc.accepted&&doc.split==='train'&&doc.kind==='returns'&&doc.bankOrder.length===54)
  const rows=[],memory=[],trace=[]
  const result=await run(plans.get(doc.id),{restoreInitial:doc.initial,turns:doc.turns,capture(enc,t){
    if(!trainTurns.includes(t.turn))return
    const last=t.targets.at(-2)
    rows.push({enc,targets:t.targets})
    memory.push(enc.worldCount)
    trace.push({id:doc.id+'#'+t.turn,doc:doc.id,parent:doc.parent,writer:'Claude Code Opus',
      turns:t.turn,input:digest(t.syntax),message:digest(t.say),before:t.before,after:hash(t.after),
      labels:hash(t.calls),context:enc.context,operation:last[1],step:last[0],prefix:t.calls.length-1,
      candidates:[],excluded:[]})
  }})
  assert.equal(hash(result),hash(doc))
  assert.equal(trainTurns.length,rows.length)
  await log.writeFile(trace.map(t=>JSON.stringify(t)).join('\n')+'\n')
  return {...codec.encode(rows),memory}
}
try{
  console.log(JSON.stringify(codec.header))
  for await(const line of createInterface({input:process.stdin})){
    const q=JSON.parse(line)
    console.log(JSON.stringify(q.seeds?codec.atoms(q.seeds):await encode(q)))
  }
}finally{await log.close();await close()}
