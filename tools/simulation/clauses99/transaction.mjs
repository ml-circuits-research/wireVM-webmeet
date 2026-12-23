// Teacher-forced supervision only. All tool choices and their order predate
// the writing. Check the typed operands, the actual board and the next turn.
import assert from 'node:assert/strict'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {digest,literal} from '../backward31/core.mjs'
import {sameQuery,sameProperty} from '../contrasts74/equivalent.mjs'
import {compareSpans} from '../pairs96/mentions.mjs'

const key=s=>s.normalize('NFC').toLowerCase().trim().replace(/\s+/gu,' ')
const values=tx=>tx.inputWires.filter(w=>w.type==='vm.value')
const observed=(tx,phrase)=>values(tx).find(w=>get(w,'text')===phrase)??
  values(tx).find(w=>key(get(w,'text'))===key(phrase))

function alignCalls(tx,definition){
  const hints=definition.intents.flatMap(t=>t.hints)
  assert.deepEqual(definition.calls,definition.intents.flatMap(t=>t.calls))
  const queries=[]
  const calls=structuredClone(definition.calls)
  for(const c of calls){
    assert(c.type.startsWith('tool.draw-'))
    if(c.type==='tool.draw-find'){
      const h=hints.shift()
      assert.equal(c.args.query,literal(h.phrase))
      const exact=observed(tx,h.phrase)
      const actual=exact?.id??sameQuery(tx,h.phrase)
      if(!actual)throw Error('Missing subject pointer')
      queries.push({expected:h,chosen:actual,via:exact?'phrase':'equivalent'})
      c.args.query=actual
    }
    if(c.type==='tool.draw-set')c.args.value=sameProperty(tx,c.args.value)
  }
  assert.equal(hints.length,0)
  return {calls,queries}
}

export async function teach(active,before,definition,input,archive){
  const {say,syntax,sourceOrder}=input
  const tx=request(active,before,sentences(syntax,sourceOrder))
  verifyWorld(before,tx)
  const {calls,queries}=alignCalls(tx,definition)
  const expectedStart=digest([tx.enc.features,tx.enc.handles])
  archive.calls=calls
  archive.queries=queries
  archive.expectedStart=expectedStart
  archive.context=tx.enc.context
  const targets=archive.targets=[]
  let i=0
  const result=await tx.predict({begin:()=>enc=>{
    const call=calls[i++]??null
    targets.push(wireTarget(active.lib.config,enc,call))
    return call
  }})
  archive.receipts=result.receipts
  if(result.error||result.partial||result.interrupted)throw Error(result.error||result.interrupted||'Partial edit')
  assert.equal(result.decisions,calls.length+1)
  assert.deepEqual(result.calls,calls)
  assert.equal(targets.at(-1)[1],0)
  assert.equal(result.receipts.length,calls.length)
  assert(result.receipts.every(r=>!r.issue&&!r.resolution),'Unexpected symbolic correction during teaching')
  assert(!result.session.pending)
  const lookups=result.observations.filter(w=>w.type==='draw.outcome')
  assert.equal(lookups.length,queries.length)
  for(const [j,w] of lookups.entries()){
    const {expected}=queries[j]
    assert.equal(get(w,'status'),expected.status)
    assert.deepEqual(all(w,'object'),expected.objects,'Wrong object')
    assert(!get(w,'guessed')&&!all(w,'skipped').length,'Incomplete lookup')
  }
  const afterDigest=digest(result.session.scene)
  assert.equal(afterDigest,definition.effect,'Different final drawing')
  assert.equal(result.session.focus,definition.focus,'Different focus')
  assert.equal(result.session.scene.revision-before.scene.revision,definition.intents.length,'Unexpected number of changes')
  const done=await active.remember(result)
  const after=done.session
  const exchange=after.transcript.at(-1)
  assert(!done.interviewQuestion&&exchange.request.length&&exchange.reply.length)
  assert.equal(after.transcript.length,(before.transcript?.length??0)+1)
  assert.equal(digest(after.scene),afterDigest)
  assert(done.presentation.text&&done.replySyntax)
  const row={say,syntax,sourceOrder,scene:before.scene,focus:before.focus,expectedStart,calls,
    reply:done.presentation.text,replySyntax:done.replySyntax,afterDigest,exchange:digest(exchange)}
  archive.result=row
  archive.verified=true
  return {row,after}
}

export function messageParts(plan,say){
  if(!say||typeof say!=='string')throw Error('Missing authored message')
  const parts=say.split('|||').map(s=>s.trim())
  if(parts.length!==plan.goals.length||parts.some(s=>!s||s.includes('||')))throw Error('Wrong goal count')
  const mentions=parts.map((s,i)=>compareSpans(s,plan.goals[i].spans))
  return {parts,mentions,whole:parts.join(' ')}
}

// Supervise only unambiguous boundaries on a single, delimiter-free SOP
// reading. No author-written indices are passed to the policy or the reader.
export function alignParts(whole,pieces){
  const original=whole.sourceOrder.map(p=>p.value)
  const flat=pieces.flatMap(t=>t.sourceOrder.map(p=>p.value))
  if(original.length!==flat.length||original.some((v,i)=>v!==flat[i]))return null
  let pos=0
  return pieces.slice(0,-1).map(t=>pos+=t.sourceOrder.length)
}

const reason=e=>String(e.message).split('\n')[0].slice(0,220)
export async function audit(active,read,plan,say){
  assert.equal(plan.split,'train')
  const record={id:plan.id,parent:plan.family,program:plan.key,say,goals:plan.goals.length,
    whole:{},parts:[],verified:{whole:false,pieces:false,boundaries:false}}
  assert.equal(plan.steps.length,plan.goals.length)
  assert.equal(plan.trail.length,1)
  assert.equal(plan.trail[0].effect,plan.steps.at(-1).effect)
  assert.equal(plan.trail[0].focus,plan.steps.at(-1).focus)
  let message
  try{message=messageParts(plan,say)}catch(e){record.error=reason(e);return record}
  record.mentions=message.mentions
  if(message.mentions.some(m=>m.absent.length)){
    record.error='Missing required span'
    return record
  }
  const start=()=>trainingSession(plan.scene,plan.focus)
  const input=async text=>({say:text,...await read(text)})
  let whole
  try{
    whole=await input(message.whole)
    record.reading=whole
    await teach(active,start(),plan.trail[0],whole,record.whole)
    record.verified.whole=true
  }catch(e){record.whole.error=reason(e)}
  if(plan.steps.length===1){
    assert.deepEqual(plan.steps[0].calls,plan.trail[0].calls)
    record.verified.pieces=record.verified.whole
    record.cuts=whole?[]:null
  }else{
    let state=start()
    for(const [i,text] of message.parts.entries()){
      const step={index:i}
      record.parts.push(step)
      try{
        const next=await input(text)
        step.reading=next
        const {after}=await teach(active,state,plan.steps[i],next,step)
        state=after
      }catch(e){
        step.error=reason(e)
        break
      }
    }
    record.verified.pieces=record.parts.length===plan.steps.length&&record.parts.every(t=>t.verified)
    if(record.verified.pieces){
      assert.equal(digest(state.scene),plan.trail[0].effect)
      assert.equal(state.focus,plan.trail[0].focus)
      record.cuts=whole?alignParts(whole,record.parts.map(t=>t.reading)):null
    }
  }
  record.verified.boundaries=record.verified.pieces&&Array.isArray(record.cuts)
  return record
}
