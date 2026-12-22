// Replay the training split without weights. Inspect only markers actually passed to the joint encoder.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {openModel,dataset} from '../../models/common/release.mjs'
import {sentences,translator,pair} from '../../models/common/training/translate.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {parseProgram} from '../../wireVMTools/common/vm.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {policy} from './arms.mjs'
import {detour} from './detour.mjs'
import {prepare} from './interleaved/replay.mjs'
import {digest} from '../interview/sol.mjs'
const folder=new URL('../../tests/lineage/simulation/',import.meta.url)
const json=async loc=>JSON.parse(await readFile(new URL(loc,folder)))
const audit=await json('exposure22.json')
const lines=b=>b.toString().trimEnd().split('\n').map(JSON.parse)
const source=await readFile(new URL('../../runs/lexical-v1/rehearsal.jsonl',import.meta.url))
assert.equal(digest(source),audit.hashes['wireVM-webmeet/runs/lexical-v1/rehearsal.jsonl'])
const groups=lines(source),questions=await json('detour/question-order.json')
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const base=await policy(runtime,'frozen')
const convert=translator(runtime.lib)
const observations=[]
function trace(markers){
  const n=markers.filter(m=>m.type==='channel.turn'&&m.id.startsWith('past.')).length
  const answered=markers.filter(m=>m.type==='profile.exchange').length
  return {n,answered}
}
async function one(active,state,syntax,calls){
  const tx=request(active,state,sentences(syntax))
  const history=trace(tx.markers)
  for(const call of calls)await tx.step(call)
  return {enc:tx.enc,history,...tx.finish()}
}
function add(kind,t){
  observations.push({kind,n:t.n,answered:t.answered})
}
const records=async key=>{
  const src='sop-llm-dataset/datasets/common/simulation/batches/'+key+'/records.jsonl.gz'
  const raw=await readFile(join(dataset,'..',src))
  assert.equal(digest(raw),audit.hashes[src])
  return lines(gunzipSync(raw))
}
try{
  for(const s of await records('consensus-v1'))for(const t of s.turns){
    const markers=t.visible.markers.map(row=>{
      const [id,type]=row.split(' ')
      return {id:id.slice(1),type}
    })
    add('consensus',trace(markers))
  }
  const episodes=[...await records('tables-v1-008'),...await records('tables-v1-016')]
  const replay=await prepare(runtime,episodes,'interleaved')
  for(const [i,s] of episodes.entries()){
    const ledger=[]
    await replay.episode(i,async (active,state,syntax,calls)=>{
      const r=await one(active,state,syntax,calls)
      const role=calls.some(c=>c.type==='tool.profile-close')?'answers':'interruptions'
      ledger.push([role,r.history])
      return r
    })
    assert.equal(ledger.filter(([kind])=>kind==='answers').length,s.turns.length)
    for(const entry of ledger)add(...entry)
  }
  for(const [i,g] of groups.entries()){
    const q=g[0].module?{session:g}:{editor:g}
    if(q.editor){
      const steps=[]
      const check=pair(runtime.host,runtime.lib,convert,g,s=>{
        if(s.row.example!=='context')steps.push(s)
      })
      assert(!check.failed)
      for(const {current,row,translated} of steps)add('editor',(await one(base,current,row.syntax,translated)).history)
    }else{
      let state=start(initial([]))
      for(const t of g){
        const r=await one(base,state,t.syntax,parseProgram(t.calls))
        state=r.session
        add('session',r.history)
      }
    }
    for(const r of await detour(runtime,base,convert,{...q,question:questions[i],withQuestion:true},one))add('repeatedWithQuestion',r.history)
    if(i%512===0)console.log(i,observations.length)
  }
  assert.equal(observations.length,9822)
  const counts={}
  for(const o of observations)for(const k of [o.kind,'total',...(['consensus','answers'].includes(o.kind)?['interviews']:[])]){
    const c=counts[k]??={turns:0,previousMessages:0,previousAnswerPairs:0,byPriorMessages:{}}
    c.turns++
    c.previousMessages+=Number(o.n>0)
    c.previousAnswerPairs+=Number(o.answered>0)
    c.byPriorMessages[o.n]=(c.byPriorMessages[o.n]??0)+1
  }
  const raw=JSON.stringify({split:'train',dataset:base.lib.config.dataset,counts},null,2)+'\n'
  const output=new URL('history-exposure22.json',folder)
  if(process.argv.includes('--check'))assert.equal(await readFile(output,'utf8'),raw)
  else await writeFile(output,raw,{flag:'wx'})
  console.log(counts)
}finally{await runtime.lib.close()}
