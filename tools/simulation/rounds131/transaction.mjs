// Supervised replay only. The original opening supplies a real session.
// Each follow-up has its own visitor reading and one committed transaction.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {space} from '../../../models/common/space.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {digest} from '../backward31/core.mjs'
import {trainingSession} from '../live55/world.mjs'
import {recorded} from '../paths100/recorded.mjs'
import {teach} from '../clauses99/transaction.mjs'

const reason=e=>String(e.message).split('\n')[0].slice(0,240)||'Unspecified replay failure'

// Exact linked symbols as packed by tools/context/encode.mjs. Only the
// causal prefix before the first decision is hashed. No teacher target,
// endpoint ID string, reply to the current turn or future scene enters it.
const transforms=new WeakMap()
function integers(values){
  const b=Buffer.allocUnsafe(values.length*4)
  for(const [i,value] of values.entries())b.writeUInt32LE(value,i*4)
  return b
}
export function fingerprint(config,enc,length=enc.features.length-1){
  assert(length>0&&length<enc.features.length&&enc.worldCount<=length)
  if(!transforms.has(config))transforms.set(config,space(config))
  const transform=transforms.get(config)
  const sha=createHash('sha256').update(integers([enc.worldCount,length]))
  for(let i=0;i<length;i++){
    const {linked,edges}=transform(enc.features[i])
    const wire=[enc.types[config.public.length+i],linked.length,edges.length,...linked.flat(),...edges.flat()]
    sha.update(createHash('sha256').update(integers(wire)).digest())
  }
  return {world:enc.worldCount,length,sha256:sha.digest('hex')}
}

export function messages(say){
  if(typeof say!=='string'||!say.trim())throw Error('Missing writer message')
  const parts=say.split('|||')
  if(parts.length!==2||parts[0].endsWith('|')||parts[1].startsWith('|'))
    throw Error('Expected one separator between two visitor turns')
  return parts.map(s=>s.trim())
}

export function original(p,raw){
  const o=p.opening,t=raw.whole,r=t.result
  assert.equal(p.zone,'rounds131')
  assert.equal(p.split,'train')
  assert.equal(p.trail.length,2)
  assert(raw.verified.whole&&raw.verified.names&&t.verified&&!raw.error)
  assert.equal(raw.id,o.id)
  assert.equal(raw.program,o.program)
  assert.equal(raw.fold,p.fold)
  assert.equal(raw.parent,p.family)
  assert.equal(digest(raw),o.record)
  assert.equal(digest(r.scene),o.before)
  assert.equal(digest(p.scene),o.after)
  assert.equal(r.afterDigest,o.after)
  assert.equal(o.focus,p.focus)
  assert.equal(r.say,raw.say)
  assert.equal(r.syntax,raw.reading.syntax)
  assert.deepEqual(r.sourceOrder,raw.reading.sourceOrder)
  assert.equal(r.expectedStart,t.expectedStart)
  assert.deepEqual(r.calls,t.calls)
  assert(t.receipts.length===r.calls.length&&t.targets.length===r.calls.length+1)
  assert(r.reply&&r.replySyntax&&r.exchange)
  return {...r,id:o.id+'-whole-0',after:p.scene,afterFocus:p.focus,receipts:t.receipts,targets:t.targets}
}

function start(session){
  return {scene:digest(session.scene),focus:session.focus,exchanges:session.transcript.map(t=>digest(t))}
}
export function measures(r){
  const [a,b]=r.steps
  const {first,second}=r.verified
  return {attempts:1,openings:1,requested:2,readFirst:Number(!!a?.reading),readSecond:Number(!!b?.reading),
    first:Number(first),second:Number(second),followups:Number(first)+Number(second),
    firstOnly:Number(first&&!second),secondBlocked:Number(!first)}
}

export async function audit(active,read,p,say,raw){
  const opening=original(p,raw)
  // A divergence on an existing, verified opening invalidates the experiment.
  // It cannot be counted as an author error or replaced by a fresh board.
  const previous=await recorded(active,trainingSession(opening.scene,opening.focus),opening)
  let state=previous.session
  assert.deepEqual(start(state),{scene:p.opening.after,focus:p.focus,exchanges:[opening.exchange]})
  const r={id:p.id,program:p.program,parent:p.family,fold:p.fold,opening:p.opening,
    openingInput:fingerprint(active.lib.config,previous.enc,previous.targets[0][0]),
    say,steps:[],verified:{first:false,second:false}}
  let parts
  try{parts=messages(say)}catch(e){
    r.phase='envelope'
    r.error=reason(e)
    return r
  }
  for(const [index,text] of parts.entries()){
    const turn=index+1,role=index?'second':'first'
    const step={turn,before:start(state),say:text}
    r.steps.push(step)
    assert.equal(step.before.exchanges.length,turn)
    let phase='message'
    try{
      if(!text||text.includes('||'))throw Error('Missing or malformed visitor turn')
      phase='reading'
      const reading=step.reading={say:text,...await read(text)}
      assert(reading.syntax&&reading.sourceOrder.length)
      phase='input'
      const {enc}=request(active,state,sentences(reading.syntax,reading.sourceOrder))
      phase='fingerprint'
      step.input=fingerprint(active.lib.config,enc)
      const initial=digest([enc.features,enc.handles])
      phase='execution'
      // teach aligns literal lookups using sameQuery where needed. Exact
      // objects, effects, focus, uncorrected receipts and STOP are mandatory.
      const {after}=await teach(active,state,p.trail[index],reading,step)
      assert.equal(initial,step.expectedStart)
      assert.deepEqual(start(state),step.before)
      assert.deepEqual(after.transcript.slice(0,-1),state.transcript)
      assert.deepEqual(step.context.turns,Array(turn).fill(['user','assistant']).flat())
      assert.equal(after.transcript.length,turn+1)
      assert.equal(digest(after.transcript.at(-1)),step.result.exchange)
      assert.equal(digest(after.scene),p.trail[index].effect)
      assert.equal(after.focus,p.trail[index].focus)
      step.after=after.scene
      step.afterFocus=after.focus
      r.verified[role]=true
      state=after
    }catch(e){
      if(step.verified||phase==='fingerprint')throw e
      step.phase=phase
      step.error=r.error=reason(e)
      r.phase=role+'-'+phase
      break
    }
  }
  assert(!r.verified.second||r.verified.first)
  return r
}
