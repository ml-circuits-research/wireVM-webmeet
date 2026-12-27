// Reconstruct every action and STOP prefix from the recorded conversation.
// Regenerate the same group for each input condition. No expected wire is added early.
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {openModel} from '../../models/common/release.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {restore,dump} from '../../wireVMTools/common/state.mjs'
import {parseProgram} from '../../wireVMTools/common/vm.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../wireVMTools/common/policy-contract.mjs'
import {serialize} from '../../wireVMTools/common/wires.mjs'
import {sentences,pair,translator} from '../../models/common/training/translate.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {ask} from '../interview/observations.mjs'
import {digest} from '../interview/sol.mjs'
import {encoder} from '../context/encode.mjs'
import {home} from './record.mjs'
import {groups as tableGroups} from './tables/groups.mjs'
import {policy,observer,definitions,histories} from './arms.mjs'
import {detour} from './detour.mjs'
const [mode,arm,corpus='original',features]=process.argv.slice(2)
const {runtime}=await openModel(mode,{weights:false,observer:observer(arm)})
// These older training packs predate linked nominal values. Reproduce their exact inputs.
if(process.env.RELABEL54)throw Error('RELABEL54: the value projection nominal-v1 is no longer in the tools')
const experiment=process.argv[6]
if(experiment){
  assert(corpus==='interleaved'&&arm==='frozen')
  runtime.inputCondition=experiment
}
const events=[]
const base=await policy(runtime,arm)
const codec=encoder(base)
const convert=translator(runtime.lib)
const extension=({refit36:36,refit100:100})[corpus]
const interleaved=extension||['separate','interleaved'].includes(corpus)
const tableSize=extension||({separate:16,interleaved:16,tables8:8,tables36:36,tables100:100,pending8:8,repeated8:8})[corpus]
const definition=definitions.includes(arm)
if(definition)assert(mode==='wireVSS'&&corpus===arm)
const history=histories.includes(arm)
if(history)assert(corpus===arm)
const returning=corpus==='before'||corpus==='after'
const agreed=returning||history||definition||!!tableSize||['repeated','pending','agreed','target','complete'].includes(corpus)
const dir=join(home,agreed?'batches/consensus-v1':'batches/profile-v1')
const raw=gunzipSync(await readFile(join(dir,'records.jsonl.gz')))
const manifest=JSON.parse(await readFile(join(dir,'manifest.json')))
assert.equal(agreed?manifest.sha256:manifest.digest,digest(raw))
if(agreed){
  assert((history||definition||arm==='frozen')&&manifest.source==='consensus')
  assert.equal(manifest.labels,digest(await readFile(join(home,'annotations/profile-v1/consensus.jsonl'))))
}
const sessions=raw.toString().trim().split('\n').map(JSON.parse)
assert.equal(sessions.length,102)
const index=sessions.map((s,i)=>{
  assert(s.accepted&&s.split==='train'&&s.turns.length===5&&manifest.reports[i].hash===digest(JSON.stringify(s)))
  return s.turns.map(t=>t.steps.map(x=>x.call))
})
if(corpus==='mixed'){
  const mixed=join(home,'batches/live-v2')
  const bytes=await readFile(join(mixed,'records.jsonl.gz'))
  assert.equal(digest(bytes),'3050f50883d54840f9741e233a9c9d5f57ae7b2ad3e4f03f9fd0639405bd34b1')
  const data=gunzipSync(bytes)
  const m=JSON.parse(await readFile(join(mixed,'manifest.json')))
  assert.equal(digest(data),m.sha256)
  for(const [i,line] of data.toString().trim().split('\n').entries()){
    const r=JSON.parse(line)
    assert.equal(digest(line),m.reports[i].hash)
    if(!r.completed)continue
    const s=r.pack
    assert(s.accepted&&s.split==='train'&&s.turns.length===r.planned)
    sessions.push(s)
    index.push(s.turns.map(t=>t.steps.map(x=>x.call)))
  }
  assert.equal(sessions.length,107)
}
const scheduledCount=sessions.length
const tableShas={}
if(tableSize){
  const known=new Set()
  for(const {suffix,count} of tableGroups.filter(g=>g.end<=tableSize)){
    const dir=join(home,'batches','tables-v1-'+suffix)
    const m=JSON.parse(await readFile(join(dir,'manifest.json')))
    assert(m.source==='tables-v1'&&m.split==='train'&&m.policyDecisions===false&&m.arm==='frozen')
    assert.equal(m.roster,'46d56076307dee36feb6984dd84e0dc43ba8e9da25e3ecb4daaad657c5de5e6d')
    const original=await readFile(join(home,'tables/tables-v1','group-'+suffix,'verified.jsonl'))
    assert.equal(digest(original),m.input)
    const bytes=await readFile(join(dir,'records.jsonl.gz'))
    tableShas[suffix]=digest(bytes)
    const replay=gunzipSync(bytes)
    assert.equal(digest(replay),m.sha256)
    const lines=replay.toString().trimEnd().split('\n')
    assert.equal(lines.length,m.reports.length)
    for(const [i,line] of lines.entries()){
      const r=m.reports[i],s=JSON.parse(line)
      assert.equal(digest(line),r.hash)
      assert(r.accepted&&s.accepted&&s.split==='train'&&r.visitor===s.visitor&&s.turns.length===r.turns)
      for(const t of s.turns){
        const id=s.visitor+'/'+t.open.axis
        assert(!known.has(id),'Duplicate visitor answer in training')
        known.add(id)
      }
      sessions.push(s)
      index.push(s.turns.map(t=>t.steps.map(x=>x.call)))
    }
    assert.equal(m.summary.turns+m.summary.failed,count*54)
  }
  const ids=new Set(sessions.slice(scheduledCount).map(s=>s.visitor))
  assert.deepEqual(Array.from(ids).sort(),Array.from({length:tableSize},(_,i)=>'table-'+String(i+1).padStart(3,'0')))
}
const complete=sessions.flatMap(s=>s.turns.map(t=>agreed&&t.complete===true))
const askedAxes=corpus==='target'?sessions.flatMap(s=>s.turns.map(t=>'axis.'+t.open.axis)):undefined
const pairedReturn=returning?await (await import('./return.mjs')).returnTraining(runtime,sessions,index,complete,corpus):null
// Additional visitors retain their recorded worlds. The original 16 use
// the unchanged interruption assignments, and the matching 331 sessions.
const interruptEnd=extension?331:sessions.length
const reference=experiment?await (await import('./interleaved/replay.mjs'))
  .prepare({...runtime,inputCondition:null},sessions.slice(scheduledCount,interruptEnd),'interleaved'):null
const interrupted=interleaved?await (await import('./interleaved/replay.mjs'))
  .prepare(runtime,sessions.slice(scheduledCount,interruptEnd),extension?'interleaved':corpus,!experiment):null
console.log(JSON.stringify({...codec.header,index,complete,tableShas,askedAxes,
  interruptDigest:reference?.digest??interrupted?.digest,interruptionCount:interrupted?.count,returnDigest:pairedReturn?.checksum,definitionRoles:base.definitionRoles?.(),historyRoles:base.historyRoles,openType:base.lib.config.classes.indexOf('profile.open-reading')}))
async function one(active,state,syntax,calls,stored){
  const tx=request(active,state,sentences(syntax)),targets=[]
  const config=active.lib.config
  const exact=stored&&mode==='wireVSS'&&(['full','lexical'].includes(arm)||agreed)
  // Definitions occupy a read-only prefix after the original board state.
  // Only the step number and references after that boundary move by its length.
  function expected(label){
    const n=tx.enc.definitionCount
    if(!n)return label
    return label.map((x,i)=>(i===0||(i>=2&&x>=config.public.length+tx.stateWires.length))?x+n:x)
  }
  if(exact){
    assert.deepEqual(tx.stateWires.map(serialize),stored.visible.state)
    assert.deepEqual(tx.inputWires.map(serialize),stored.visible.input)
    assert.deepEqual(tx.markers.map(serialize),stored.visible.markers)
  }
  for(const [i,call] of calls.entries()){
    const target=wireTarget(config,tx.enc,call)
    if(exact&&!experiment)assert.deepEqual(target,expected(stored.steps[i].target))
    targets.push(target)
    const at=tx.observations.length
    await tx.step(call)
    if(exact)assert.deepEqual(tx.observations.slice(at).map(serialize),stored.steps[i].outputs)
  }
  targets.push(wireTarget(config,tx.enc,null))
  if(exact&&!experiment)assert.deepEqual(targets.at(-1),expected(stored.stop))
  const done={enc:tx.enc,targets,...tx.finish()}
  if(!experiment)return done
  let result=await active.remember({...done,observations:tx.observations,calls})
  const previous=state.transcript??[]
  const expectedHistory=previous.flatMap(t=>[
    ...(experiment!=='input1'?t.request:[]),
    ...(['input3','input4'].includes(experiment)?t.reply:[])
  ])
  if(state.transcript)assert.equal(tx.enc.context.history,expectedHistory.length)
  const thisTurn=result.session.transcript.at(-1)
  tx.enc.audit={...tx.enc.context,syntax:digest(syntax),labels:digest(JSON.stringify(calls)),
    output:result.presentation.text,body:result.presentation.body,replySyntax:result.replySyntax,
    previous:previous.length,request:thisTurn.request.length,reply:thisTurn.reply.length}
  if(process.env.RELABEL54){
    const {relabel}=await import('./relabel54/plan.mjs')
    result=await relabel(active,state,sentences(syntax),calls,result)
    result.enc.audit={...tx.enc.audit,labels:result.audit.labels??tx.enc.audit.labels,relabel:result.audit}
    if(process.env.TRAIN58){
      const {exchange}=await import('./relabel57/exchange.mjs')
      result=await exchange(active,state,syntax,calls,result)
    }
    if(process.env.FIT_SAMPLE70&&calls.some(c=>c.type.startsWith('tool.draw-'))){
      // The exchange pack is built from earlier visitor turns and interruptions.
      // Save the input before the labelled turn, never its successor, for free decoding.
      const original=new Set([...active.interview.initial].map(w=>w.id))
      const {current,interview,interviewView,...snapshot}=state
      result.enc.audit.fit70={state:snapshot,syntax,calls,profile:[...interview??[]].filter(w=>!original.has(w.id))}
    }
    // Offline trace for the independent training audit. Never passed to the encoder.
    if(process.env.AUDIT57)result.enc.audit.source57={scene:state.scene,focus:state.focus,syntax,calls,
      values:tx.inputWires.filter(w=>w.type==='vm.value').map(w=>[w.id,w.slots.find(s=>s[0]==='text')[2]])}
  }
  return result
}
try{
  for await(const line of createInterface({input:process.stdin})){
    const q=JSON.parse(line)
    if(q.seeds){console.log(JSON.stringify(codec.atoms(q.seeds)));continue}
    const rows=[]
    if(pairedReturn&&q.visitor>=sessions.length){
      rows.push(...await pairedReturn.answers(q.visitor-sessions.length,one))
    }else if(pairedReturn&&q.drawingGroup!==undefined){
      rows.push(...pairedReturn.controls(q.drawingGroup))
    }else if(interrupted&&q.visitor>=scheduledCount&&q.visitor<interruptEnd){
      const i=q.visitor-scheduledCount
      const checked=await reference?.episode(i)
      const result=await interrupted.episode(i,one)
      if(checked){
        const strip=e=>e.events.map(({positions,wires,...rest})=>rest)
        assert.deepEqual(strip(result.evidence),strip(checked.evidence))
      }
      rows.push(...result.rows)
    }else if(interrupted&&q.interruptionGroup!==undefined){
      rows.push(...interrupted.extra[q.interruptionGroup])
    }else if(q.visitor!==undefined){
      const s=sessions[q.visitor]
      const scheduled=agreed&&q.visitor<scheduledCount
      const available=scheduled?[policyConfig.bank.find(a=>a.question===s.turns[0].open.prompt)]:
        s.seed.map(id=>policyConfig.bank.find(a=>a.id===id))
      const active=await policy(runtime,arm,available)
      const tools=active.interview
      const {world}=tools.execute(tools.initial,0,[],[ask])
      let state={...start(initial([])),interview:world,interviewView:tools.snapshot(world)}
      for(const t of s.turns){
        assert.equal(state.interviewView.questions.at(-1).prompt,t.open.prompt)
        if(scheduled){
          assert.equal(typeof t.complete,'boolean')
          available.splice(0,available.length,policyConfig.bank.find(a=>a.question===t.response))
        }
        const r=await one(active,state,t.syntax,t.steps.map(s=>s.call),t)
        assert.equal(r.response,t.response)
        rows.push(r)
        state=r.session
      }
      assert.equal(state.interview.toSOP(),s.final.profile)
    }else if(q.question!==undefined){
      assert((interleaved||['repeated','pending','repeated8','pending8'].includes(corpus))&&
        q.withQuestion===(interleaved||corpus.startsWith('pending')))
      rows.push(...await detour(runtime,base,convert,q,one))
    }else if(experiment&&q.editor){
      rows.push(...await detour(runtime,base,convert,{...q,question:0,withQuestion:false},one))
    }else if(q.editor){
      const steps=[]
      const checked=pair(runtime.host,runtime.lib,convert,q.editor,({row,current,candidate,translated})=>{
        assert.equal(row.split,'train')
        if(row.example!=='context')steps.push({row,current,translated,expected:candidate})
      })
      if(checked.failed)throw Error(JSON.stringify(checked.failed))
      for(const {row,current,translated} of steps){
        const result=await one(base,current,row.syntax,translated)
        rows.push(result)
      }
    }else if(q.before){
      const r=await one(base,restore(base.host,q.before),q.syntax,q.calls)
      assert.equal(dump(base.host,r.session),q.after)
      rows.push(r)
    }else{
      let state=start(initial([]))
      for(const t of q.session){
        assert.equal(t.split,'train')
        const r=await one(base,state,t.syntax,parseProgram(t.calls))
        assert.equal(r.response,t.expected)
        rows.push(r)
        state=r.session
      }
    }
    if(experiment)events.push(...rows.map(r=>r.enc.audit))
    const values=features==='values'?{currentValues:rows.map(r=>r.enc.currentValues)}:{}
    console.log(JSON.stringify({...codec.encode(rows),memory:rows.map(r=>r.enc.worldCount),...values}))
  }
  if(experiment){
    assert.equal(events.length,9822)
    const {closeReader}=await import('./exchanges/reader.mjs')
    await closeReader()
    const {writeFile}=await import('node:fs/promises')
    await writeFile(process.argv[7],events.map(t=>JSON.stringify(t)+'\n').join(''),{flag:'wx'})
  }
}finally{await runtime.lib.close()}
