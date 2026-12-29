import {withCourtesy} from '../../../wireVMTools/misc/acknowledgement.mjs'
// Offline replay. Each substituted object is tested on a fresh transaction.
// A legal pointer is a negative only if the executor commits a conflicting board.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {open} from 'node:fs/promises'
import {isDeepStrictEqual} from 'node:util'
import {createHash} from 'node:crypto'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {inputRoles, valueRoles} from '../../../models/common/binding.mjs'
import {constantFeatures} from '../../../models/common/encoder.mjs'
import {agreement} from '../match110/runtime.mjs'
import {editorExecution} from '../../../models/common/editor-execution.mjs'
import {execution,encoder as versionEncoder} from '../execution.mjs'
import {space} from '../../../models/common/space.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {recordExchange} from '../../../wireVMTools/common/state.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {encoder} from '../../context/encode.mjs'
import {policy} from '../arms.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {prepareGroundedContext} from '../../../wireVMTools/common/grounded-context/index.mjs'
import {spans} from '../../../models/textVSA/words.mjs'
import {closeReader} from '../exchanges/reader.mjs'

const [condition, path] = process.argv.slice(2)
assert.equal(condition,'input4')
// The acknowledgement is worded the same with the courtesies enabled; rows with ["reply",KIND] need them (starts162/build.mjs).
const {runtime} = await openModel('wireVSS',{weights:false,tools:process.env.WEBMEET_ACK==='1'?withCourtesy:undefined,observer:'typed'})
// These older training packs predate linked nominal values. Reproduce their exact inputs.
if(process.env.RELABEL54)runtime.host.valueProjection='nominal-v1'
// Experiments whose code left the tools on 27 December 2026. A pack that asks for one is refused, not made without it.
for(const name of ['WEBMEET_ENDPOINTS','WEBMEET_TARGETS','WEBMEET_SEGMENTS','WEBMEET_CIRCUIT_REPLAY','WEBMEET_QUANTITY_INPUT','WEBMEET_RELATION_INPUT'])
  if(process.env[name]==='1')throw Error(name+': this experiment is no longer in the tools')
if(process.env.WEBMEET_NOMINAL_SPANS==='1')runtime.host.nominalSpans=true
if(process.env.WEBMEET_STATES_MISSES==='1')runtime.host.statesMisses=true
if(process.env.WEBMEET_CHAT_RULES==='1')Object.assign(runtime.host,{reuseNodes:true,
  parameterRules:{name:true,arrow:true,pairs:true,property:true,size:true,lookup:true}})
// WEBMEET_EXECUTION: the rows are encoded for that version of execution, as the page will run it.
const run=process.env.WEBMEET_EXECUTION?execution(Number(process.env.WEBMEET_EXECUTION)):null
const useChunker=Boolean(process.env.WEBMEET_CHUNKER)
const useGrounded=process.env.WEBMEET_GROUNDED==='1'||process.env.GROUNDED==='1'
if(run)Object.assign(runtime.host,run.host)
if(useChunker)runtime.host.syntacticChunker=true
if(useGrounded){runtime.host.groundedContext=true;runtime.host.inferredSummary=true}
if(run?.extensions)runtime.host.extensions=true
if(run?.setTargets)runtime.host.setTargets=run.setTargets
const ordered=process.env.WEBMEET_ORDERED==='1'
const currentReader=ordered&&!useChunker?await import('../contrasts74/reader.mjs'):null
if(ordered){
  runtime.readReply=useChunker?async()=>'':currentReader.readReply
  Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true})
}
runtime.inputCondition = condition
const questionOrder = [...policyConfig.bank]
const active = await policy(runtime, 'frozen', questionOrder)
const cfg = active.lib.config
// What the encoder reads for the version of the rows: the words the policy is shown.
if(run)versionEncoder(run,cfg)
const codec = encoder(active)
const log = await open(path, 'wx')
const wordsLog = process.env.WEBMEET_WORDS ? await open(process.env.WEBMEET_WORDS, 'wx') : null
const sha = x => createHash('sha256').update(JSON.stringify(x)).digest('hex')
const board = scene => [scene.objects, scene.bars]
const base = constantFeatures(cfg)
const convert = space(cfg)
const baseline = base.map(convert)
const publicRoles = base.map(valueRoles)
const output = x => console.log(JSON.stringify(x))

function queryDigest(enc, end) {
  const input = baseline.concat(enc.features.slice(0,end).map(convert))
  const values = publicRoles.concat(enc.features.slice(0,end).map(valueRoles))
  return sha(inputRoles(values,input,base.length + enc.worldCount,base.length + end))
}

async function execute(state, reading, calls, expectedStart, expectedInput, wordRow, skipGrounded=false) {
  if(useGrounded&&!skipGrounded){
    active.host.groundedContext=true;active.host.inferredSummary=true
    await prepareGroundedContext(active,state,reading)
  }
  const tx = request(active,state,reading)
  if(expectedStart)assert.equal(sha([tx.enc.features,tx.enc.handles]),expectedStart)
  // What the policy was shown when the row was built, in its conversation, is what it is shown here.
  if(expectedInput)assert.equal(sha([tx.enc.features]),expectedInput)
  let wordsEntry
  if(wordRow){
    const known=tx.enc.handles.length-tx.enc.features.length
    const at=new Map(tx.enc.handles.map((h,i)=>[h,i-known]).filter(([,i])=>i>=0))
    const wanted=t=>t==='vm.value'||t==='vm.evidence'||t.startsWith('syntax.')
    const wires=[]
    const msg=tx.enc.message
    const saidWords=msg.words,quotedFlags=msg.quoted,quotedWords=msg.quotedWords
    const quotedCells=[]
    for(const w of tx.inputWires)if(at.has(w.id)&&wanted(w.type)){
      const cell=at.get(w.id)
      const refs=w.slots.filter(s=>s[1]==='ref'&&at.has(s[2])).map(s=>at.get(s[2]))
      const valText=w.type==='vm.value'?String(w.slots.find(s=>s[0]==='text')?.[2]??''):''
      wires.push([cell,w.type,valText,refs])
      if(w.type==='vm.value'&&quotedWords?.has(valText)){
        const found=spans(saidWords,valText)
        const allQuoted=Array.isArray(quotedFlags)&&quotedFlags.length===saidWords.length&&found.length>0&&found.every(([from,to])=>{
          for(let k=from;k<=to;k++)if(!quotedFlags[k])return false
          return true
        })
        if(Array.isArray(quotedFlags)&&quotedFlags.length===saidWords.length?allQuoted:true)quotedCells.push(cell)
      }
    }
    if(useChunker)for(const w of tx.markers)if(w.type==='profile.live-source'&&at.has(w.id)){
      const refs=w.slots.filter(s=>s[1]==='ref'&&at.has(s[2])).map(s=>at.get(s[2]))
      wires.push([at.get(w.id),w.type,'',refs])
    }
    const words=[]
    for(const [s,rows] of reading.entries())for(const [k,o] of (rows.sourceOrder??[]).entries()){
      words.push([o.value,(o.wires??[]).map(x=>at.get('u'+s+'.'+x)??-1),+(!k||!!o.boundary),+(o?.literal==='quote')])
    }
    if(useGrounded&&Array.isArray(tx.inferredSummary))for(const w of tx.inferredSummary)if(at.has(w.id))wires.push([at.get(w.id),w.type,'',[]])
    wires.sort((a,b)=>a[0]-b[0])
    wordsEntry={id:wordRow.id,cells:tx.enc.features.length,world:tx.enc.worldCount,say:wordRow.say,...(useChunker?{noLiveSource:true}:{}),...(useGrounded?{inferredSummary:true}:{}),...(quotedCells.length?{quotedCells}:{}),words,wires}
  }
  const targets = []
  for (const call of calls) {
    targets.push(wireTarget(cfg,tx.enc,call))
    await tx.step(call)
  }
  targets.push(wireTarget(cfg,tx.enc,null))
  return {enc:tx.enc, targets, ...tx.finish(), observations:tx.observations, calls, wordsEntry}
}

function diffHistoryScene(beforeScene,afterScene){
  const beforeObjs=Array.isArray(beforeScene?.objects)?beforeScene.objects:[]
  const afterObjs=Array.isArray(afterScene?.objects)?afterScene.objects:[]
  const beforeById=new Map(beforeObjs.filter(o=>o?.id).map(o=>[o.id,o]))
  const afterById=new Map(afterObjs.filter(o=>o?.id).map(o=>[o.id,o]))
  const renames=[]
  const outcomes=[]
  for(const [id,oldObj] of beforeById.entries()){
    const newObj=afterById.get(id)
    if(!newObj){
      outcomes.push({op:'delete',id,kind:oldObj.kind??'node',label:String(oldObj.label??id)})
    }else if(String(oldObj.label??'')!==String(newObj.label??'')){
      renames.push({id,kind:newObj.kind??oldObj.kind??'node',from:String(oldObj.label??''),to:String(newObj.label??'')})
    }
  }
  for(const [id,newObj] of afterById.entries()){
    if(!beforeById.has(id)){
      outcomes.push({op:'add',id,kind:newObj.kind??'node',label:String(newObj.label??id)})
    }
  }
  return {renames,outcomes}
}

const recorded1=run?editorExecution():null
function asRecorded(on){
  for(const host of new Set([runtime.host,active.host])){
    for(const key of Object.keys(run.host))delete host[key]
    Object.assign(host,structuredClone(on?recorded1:run.host))
    if(useChunker){
      host.syntacticChunker=!on
      if(on)host.inputView={world:'rest',requests:false,replies:false}
    }
    if(on&&process.env.WEBMEET_STATES_MISSES==='1')host.statesMisses=true
  }
  if(on)delete cfg.words
  else versionEncoder(run,cfg)
}
async function prepare(row) {
  assert.equal(row.split, 'train')
  assert(Array.isArray(row.history) && row.id && row.calls.length)
  if(ordered){
    // Old labels that cannot be reached from the refreshed reading keep their
    // recorded input as an explicit training stratum. No switch at inference.
    assert(!!row.sourceOrder!==!!row.legacyReceipt)
    if(row.legacyReceipt)assert(!row.history.length&&!row.expectedStart)
    active.host.sourceOrder=!!row.sourceOrder
    active.host.discussionFocus=!!row.sourceOrder
    active.host.composeKnowledge=!!row.composeKnowledge
    if(row.composeKnowledge)assert(row.sourceOrder&&process.env.WEBMEET_COMPOSE_KNOWLEDGE==='1')
  }
  // Only the previous turn selects the question order. All questions stay available.
  const first=row.openingAxis
  if(first)assert(policyConfig.bank.some(b=>b.id===first))
  // A row may carry the whole order of the questions of its conversation, where a table fixed it.
  if(row.bankOrder){
    assert(row.bankOrder.length===policyConfig.bank.length&&row.bankOrder[0]===first)
    questionOrder.splice(0,questionOrder.length,...row.bankOrder.map(id=>policyConfig.bank.find(b=>b.id===id)))
    assert(questionOrder.every(Boolean))
  }else questionOrder.splice(0,questionOrder.length,...policyConfig.bank.filter(b=>b.id===first),
    ...policyConfig.bank.filter(b=>b.id!==first))
  const initial = row.history[0] ?? row
  // The register of the conversation, where the row records it, is part of the state the row starts from.
  let state = {...start(initial.scene), focus:initial.focus ?? '', ...(initial.mentions?{mentions:initial.mentions}:{}), ...(initial.namedGroups?{namedGroups:initial.namedGroups}:{}), ...(initial.story?{story:initial.story}:{}), ...(initial.last?{last:initial.last}:{}), ...(initial.knowledgeFocus?{knowledgeFocus:initial.knowledgeFocus,index:initial.knowledgeFocus.turn+2}:{}), ...(initial.lastSet?{lastSet:initial.lastSet}:{}), ...(initial.lastEdit?{lastEdit:initial.lastEdit}:{}), ...(initial.back?{back:initial.back,forward:initial.forward}:{}),
    // What the visitor told of themselves before, and the drawing a reset goes back to (starts162/build.mjs).
    ...(initial.memory??{}),...(initial.initial?{initial:initial.initial}:{})}
  if(row.initialQuestion){
    assert(ordered&&row.opening==='assistant'&&row.initialQuestion.axis===first)
    const {withInitialQuestion}=await import('../connections86/context.mjs')
    state=withInitialQuestion(active,state,row.initialQuestion)
  }
  // The profile calls of the earlier messages of the conversation, where the row records them.
  if(row.interviewLog){
    assert(ordered&&!row.history.length)
    const {withInterviewLog}=await import('../connections86/context.mjs')
    state=withInterviewLog(active,state,row.interviewLog)
  }
  // The turns before a row are replayed as they were recorded: the view, the words and the tool options of 23 December.
  // Turns explicitly encoded under execution>=20 + syntacticChunker + groundedContext carry groundedHistory===true
  // and replay under the current execution while recording renames, additions and deletions into state.history.
  const groundedHistory=row.history.length>0&&row.history.every(p=>p.groundedHistory===true)
  if(run&&row.history.length&&!groundedHistory)asRecorded(true)
  for (const past of row.history) {
    if(run&&!groundedHistory){
      // A turn recorded without a note of the parameter rules was run without those rules.
      const rules=past.receipts&&!past.receipts.some(r=>r.resolution)?{}:recorded1.parameterRules
      for(const host of new Set([runtime.host,active.host]))host.parameterRules=structuredClone(rules)
    }
    assert.deepEqual(past.scene,state.scene)
    assert.equal(past.focus ?? '',state.focus)
    const pastReading=sentences(past.syntax,past.sourceOrder,past.chunks,past.say)
    // A recorded multi-edit reply includes the committed summaries of all
    // operations. The legacy path kept only the last return from finish().
    // Turns recorded with their committed replies carry an id and the hash of their input; earlier batches
    // recorded the last reply only.
    const result = !useChunker&&process.env.WEBMEET_COMMITTED_HISTORY==='1'&&(past.id&&past.expectedStart||!run)
      ? await (await import('../paths100/recorded.mjs')).recorded(active,state,past)
      : await active.remember(await execute(state,pastReading,past.calls,useChunker?undefined:past.expectedStart,undefined,null,!groundedHistory))
    assert.deepEqual(past.after,result.session.scene)
    if(ordered&&past.afterDigest)assert.equal(sha(result.session.scene),past.afterDigest)
    if(!useChunker)assert(past.reply === result.presentation.text || past.reply === result.response)
    let nextState = result.session
    if(groundedHistory){
      const prevSeq=Number.isInteger(state?.exchangeSeq)?state.exchangeSeq:(Array.isArray(state?.history)?state.history.length:0)
      const nextSeq=prevSeq+1
      const {renames,outcomes}=diffHistoryScene(state.scene,nextState.scene)
      const reply=String(result.presentation?.text??result.response??past.reply??'')
      const history=recordExchange(state?.history,{
        seq:nextSeq,
        turn:nextState?.index??((state?.index??0)+2),
        reading:pastReading,
        answered:Boolean(!result.error&&(result.changed||reply)),
        outcomes,
        renames,
        reply
      },prevSeq)
      const prevReadings=Array.isArray(state?.talk?.historyReadings)?state.talk.historyReadings:[]
      nextState={
        ...nextState,
        history,
        exchangeSeq:nextSeq,
        talk:{...(nextState.talk??{}),historyReadings:[...prevReadings,pastReading].slice(-12)}
      }
    }
    state = nextState
  }
  if(run&&row.history.length&&!groundedHistory)asRecorded(false)
  if(row.history.length&&!groundedHistory){
    const histReadings=row.history.slice(-12).map(p=>sentences(p.syntax,p.sourceOrder,p.chunks,p.say))
    state={...state,talk:{...(state.talk??{}),historyReadings:histReadings}}
  }
  if(useGrounded){
    active.host.groundedContext=true
    active.host.inferredSummary=true
  }
  assert.deepEqual(state.scene,row.scene)
  assert.equal(state.focus,row.focus ?? '')
  const snapshot = sha(state.scene)
  if(useChunker)assert(row.chunks,'Chunker mode requires row.chunks')
  const syntax = sentences(row.syntax,row.sourceOrder,row.chunks,row.say)
  // The recorded hash of the input is that of 23 December; a row built for a later version carries its own.
  // A row whose taught calls a correcting rule of the tool would change is carried out without those rules: build.mjs.
  const rules=active.host.parameterRules
  if(row.rulesOff)active.host.parameterRules={...rules,...Object.fromEntries(row.rulesOff.map(k=>[k,false]))}
  let r = await execute(state,syntax,row.calls,run?undefined:row.expectedStart,row.expectedInput,wordsLog?row:null)
  active.host.parameterRules=rules
  if(process.env.RELABEL54){
    const {relabel}=await import('../relabel54/plan.mjs')
    r=await relabel(active,state,syntax,row.calls,r)
  }
  if(row.afterDigest&&ordered)assert.equal(sha(r.session.scene),row.afterDigest)
  else assert.deepEqual(r.session.scene,row.after)
  const {enc, targets} = r
  const action = targets.at(-2)
  const last = row.calls.at(-1)
  assert.equal(cfg.ops[action[1]],last.type)
  const audit = {
    id:row.id, parent:row.parent, writer:row.writer, turns:row.history.length,
    input:sha(row.syntax), before:snapshot, after:sha(r.session.scene),
    labels:r.audit?.labels??sha(row.calls), relabel:r.audit, query:queryDigest(enc,targets[0][0]), context:enc.context,
    step:action[0], operation:action[1], prefix:row.calls.length-1,
    candidates:[], excluded:[]
  }
  // Joint supervision needs only the actual complete transaction. A prefix
  // such as a frame lookup cannot validly commit without its following report.
  if (process.argv[4]==='joint') {
    assert.equal(sha(state.scene),audit.before)
    if(run){
      // The links between a name of the request and a node of the drawing, from the same code as the page.
      const first=(enc.linkFeatures??enc.features).slice(0,targets[0][0]),items=first.map(convert)
      audit.links=agreement(first,enc.worldCount,i=>items[i].edges,base.length)
    }
    await log.writeFile(JSON.stringify(audit)+'\n')
    if(wordsLog&&r.wordsEntry)await wordsLog.writeFile(JSON.stringify(r.wordsEntry)+'\n')
    return r
  }
  const prefix = row.calls.slice(0,-1)
  const before = prefix.length ? (await execute(state,syntax,prefix)).session.scene : state.scene
  if (isDeepStrictEqual(board(before),board(row.after))) {
    audit.excluded.push({reason:'no changed board in last step'})
  } else {
    for (const [slot,key] of cfg.slots[action[1]].entries()) {
      const good = action[2+slot]
      const id = enc.handles[good]
      assert.equal(last.args[key],id)
      const target = state.scene.objects.find(o => o.id === id)
      if (!target) {
        audit.excluded.push({slot,reason:'not a pre-existing object'})
        continue
      }
      const others = []
      for (const obj of state.scene.objects) {
        if (obj.id === id || obj.kind !== target.kind) continue
        const bad = enc.handles.indexOf(obj.id)
        if (bad < 0 || bad >= base.length + action[0] || !cfg.domain[action[1]][slot][enc.types[bad]]) {
          audit.excluded.push({slot,id:obj.id,reason:'outside argument domain'})
          continue
        }
        const call = {type:last.type,args:{...last.args,[key]:obj.id}}
        let alt
        try {
          alt = (await execute(state,syntax,[...prefix,call])).session
        } catch(err) {
          audit.excluded.push({slot,id:obj.id,reason:'rejected',detail:err.message})
          continue
        }
        const reason = alt.pending ? 'pending question' :
          isDeepStrictEqual(board(alt.scene),board(row.after)) ? 'equivalent board' :
          isDeepStrictEqual(board(alt.scene),board(before)) ? 'no change' : null
        if (reason) audit.excluded.push({slot,id:obj.id,reason})
        else others.push({bad,id:obj.id,after:sha(alt.scene)})
      }
      if (others.length) audit.candidates.push({slot,good,id,others})
      else audit.excluded.push({slot,reason:'no valid alternative'})
    }
  }
  assert.equal(sha(state.scene),audit.before)
  await log.writeFile(JSON.stringify(audit)+'\n')
  if(wordsLog&&r.wordsEntry)await wordsLog.writeFile(JSON.stringify(r.wordsEntry)+'\n')
  return r
}

try {
  // The header also says what the version of execution shows of the conversation, for the checks of the packer.
  output({...codec.header,view:run?.host.inputView??null})
  for await (const line of createInterface({input:process.stdin})) {
    const q = JSON.parse(line)
    if (q.seeds) output(codec.atoms(q.seeds))
    else if(process.env.WEBMEET_CHECK==='1'){
      // Tell which rows can be packed for this version, and why not, without packing.
      try{await prepare(q);output({id:q.id,ok:true})}
      catch(e){
        if(run&&q.history?.length)asRecorded(false)
        // Where two recorded structures first differ, for the list of rows set aside.
        const differ=(a,b,path='')=>{
          if(isDeepStrictEqual(a,b))return ''
          if(a&&b&&typeof a==='object'&&typeof b==='object')
            for(const k of new Set([...Object.keys(a),...Object.keys(b)])){const d=differ(a[k],b[k],path+'/'+k);if(d)return d}
          return path+' '+JSON.stringify(a)?.slice(0,60)+' | '+JSON.stringify(b)?.slice(0,60)
        }
        output({id:q.id,ok:false,why:String(e.message).split('\n')[0].slice(0,80),
          at:String(e.stack).split('\n').filter(l=>l.includes('file://')).slice(0,2).map(l=>l.trim().split('/').slice(-2).join('/')).join(' < '),
          ...(e.actual!==undefined&&typeof e.actual==='object'?{differs:differ(e.actual,e.expected)}:{})})
      }
    }
    else {
      let result
      try{result=await prepare(q)}
      catch(e){
        // WEBMEET_SKIP: a row of an earlier day that is not carried out as recorded is told and left out (repack.sh).
        if(process.env.WEBMEET_SKIP!=='1')throw e
        if(run&&q.history?.length)asRecorded(false)
        output({skipped:q.id,why:String(e.message).split('\n')[0].slice(0,80)})
        continue
      }
      output({...codec.encode([result]),memory:[result.enc.worldCount]})
    }
  }
} finally {
  await log.close()
  if(wordsLog)await wordsLog.close()
  await closeReader()
  if(currentReader)await currentReader.close()
  await runtime.lib.close()
}
