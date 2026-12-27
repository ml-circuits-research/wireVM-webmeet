// Training-only bridge to the shared packer. Verify every scene, tool wire and reply again.
import {createInterface} from 'node:readline'
import {open} from 'node:fs/promises'
import {openModel} from '../../../models/common/release.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {dump} from '../../../wireVMTools/common/state.mjs'
import {start,initial} from '../../../wireVMTools/diagram/scene.mjs'
import {encoder} from '../../context/encode.mjs'
import {policy} from '../arms.mjs'
import {empty} from '../backward31/core.mjs'
import {assert,hash,digest} from '../profile31/common.mjs'
import {closeReader,readerHash} from '../exchanges/reader.mjs'
import {contract} from './run.mjs'
const [path]=process.argv.slice(2)
const log=await open(path,'wx')
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
// These older training packs predate linked nominal values. Reproduce their exact inputs.
if(process.env.RELABEL54)throw Error('RELABEL54: the value projection nominal-v1 is no longer in the tools')
runtime.inputCondition='input4'
const bank=[...policyConfig.bank]
const active=await policy(runtime,'frozen',bank)
const cfg=active.lib.config
assert.equal(cfg.dataset,contract.dataset)
const codec=encoder(active)
const original=new Set([...active.interview.initial].map(w=>w.id))
function verifyState(state,receipt){
  assert.deepEqual(receipt.scene,state.scene)
  assert.equal(receipt.focus,state.focus)
  assert.deepEqual(receipt.pending,state.pending)
  assert.equal(receipt.index,state.index)
  assert.equal(receipt.sessionSOP,dump(active.host,state))
  assert.deepEqual(receipt.profile,active.interview.snapshot(state.interview))
  const sop=[...(state.interview??active.interview.initial)].filter(w=>!original.has(w.id))
  assert.deepEqual(receipt.profileSOP,sop)
}
async function encode(doc){
  assert(doc.accepted&&doc.committed&&doc.reachable&&doc.spoken&&doc.split==='train')
  assert(!doc.policyUsed&&doc.contract===cfg.dataset&&doc.reader===readerHash)
  bank.splice(0,bank.length,...policyConfig.bank.filter(b=>b.id===doc.axisFirst),...policyConfig.bank.filter(b=>b.id!==doc.axisFirst))
  const rows=[],memory=[]
  let state=start(doc.initial.scene.layout?initial([]):empty()),before=doc.initial
  verifyState(state,before)
  for(const [i,t] of doc.turns.entries()){
    assert.equal(i,t.turn)
    assert.equal(hash(before),t.before)
    const tx=request(active,state,sentences(t.syntax))
    const {enc}=tx,targets=[]
    assert.equal(enc.context.condition,'input4')
    assert.equal(t.context.positionsBefore,enc.features.length)
    for(const c of t.calls){
      targets.push(wireTarget(cfg,enc,c))
      await tx.step(c)
    }
    targets.push(wireTarget(cfg,enc,null))
    assert.deepEqual(targets,t.targets)
    assert.equal(enc.features.length,t.context.positionsAfter)
    assert.deepEqual(tx.observations,t.published)
    const result=await active.remember({...tx.finish(),calls:t.calls,observations:tx.observations})
    assert.equal(result.presentation.text,t.reply)
    assert.deepEqual(result.session.transcript.at(-1),t.exchange)
    verifyState(result.session,t.after)
    let training={enc,targets}
    if(process.env.RELABEL54&&doc.trainTurns.includes(i)){
      const {relabel}=await import('../relabel54/plan.mjs')
      training=await relabel(active,state,sentences(t.syntax),t.calls,{...result,enc,targets})
    }
    state=result.session
    before=t.after
    if(!doc.trainTurns.includes(i))continue
    const last=targets.at(-2)
    const writer=doc.kind==='plans'?'Codex':'Claude Code Opus'
    const record={id:doc.id+'#'+i,doc:doc.id,parent:doc.parent,writer,turns:i,input:digest(t.syntax),message:digest(t.say),
      before:t.before,after:hash(t.after),labels:training.audit?.labels??hash(t.calls),relabel:training.audit,context:enc.context,
      operation:last[1],step:last[0],prefix:training.targets.length-2,candidates:[],excluded:[]}
    await log.writeFile(JSON.stringify(record)+'\n')
    memory.push(enc.worldCount)
    rows.push(training)
  }
  assert.equal(doc.trainTurns.length,rows.length)
  return {...codec.encode(rows),memory}
}
const output=x=>console.log(JSON.stringify(x))
try{
  output(codec.header)
  for await(const line of createInterface({input:process.stdin})){
    const item=JSON.parse(line)
    output(item.seeds?codec.atoms(item.seeds):await encode(item))
  }
}finally{await log.close();await closeReader();await runtime.lib.close()}
