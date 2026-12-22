// Offline training annotations. Only the writer supplies messages. No generation or inference score.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {file,load,digest,literal} from '../backward31/core.mjs'
import {answer} from '../author38/result.mjs'
import {policy} from '../arms.mjs'
import {aligned,readReply,readerId,close} from './reader.mjs'
const [source,out,first='0',stride='1',end='Infinity']=process.argv.slice(2)
const connections=['connections86','renames86'].includes(source)
const updated=source==='revision77'||connections
const mixed=!updated&&source!=='contrasts'
const prior=process.env.WEBMEET_ANNOTATIONS
const fix=(prior||updated)?await import('./equivalent.mjs'):null
import {repair} from './repair.mjs'
assert(mixed?['opus','sonnet','haiku','luna','terra','sol'].includes(source):true)
const top=connections?'../'+source+'/':mixed?'../mixed72/':updated?'../contrasts74/revision77/':'../contrasts74/'
const json=name=>JSON.parse(readFileSync(file(top+name+'.json')))
const readRows=(name,key)=>{
  const body=gunzipSync(readFileSync(file(top+name+'.jsonl.gz'))).toString()
  assert.equal(digest(body),key)
  return body.trimEnd().split('\n').map(JSON.parse)
}
const lock=json('allocation')
const plans=new Map(readRows('plans',lock.sha256).filter(p=>p.split==='train').map(p=>[p.id,p]))
const contexts=connections?await import('../connections86/context.mjs'):null
const starts=connections?contexts.allocate(plans,loadQuestions()):null
function loadQuestions(){
  return JSON.parse(readFileSync(file('../mixed72/allocation.json'))).questions
}
const changes=updated&&!connections?load(top+'revisions.jsonl'):[]
if(updated&&!connections)assert.equal(digest(changes),lock.changes)
const changed=new Set(changes.map(r=>r.id))
const bank=[...policyConfig.bank]
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true})
const active=exchangeProjection(await policy(runtime,'frozen',bank),'input4',readReply)
const cfg=active.lib.config
const clean=s=>s.toLowerCase().replace(/\s+/gu,' ').trim()
function query(turn,hint){
  const name=clean(hint.phrase)
  const options=[name,'the '+name,name+' one','the '+name+' one']
  // Match the preassigned value only. The actual lookup must still return the assigned object.
  const a=turn.inputWires.filter(w=>w.type==='vm.value'&&options.includes(clean(get(w,'text'))))
  if(!a.length&&fix){
    const id=fix.sameQuery(turn,hint.phrase)
    if(id)return id
  }
  if(!a.length)throw Error('No offered query: '+hint.phrase)
  return a.sort((x,y)=>get(y,'text').length-get(x,'text').length)[0].id
}
async function execute(state,definition,say,record){
  const {syntax,sourceOrder}=await aligned(say)
  Object.assign(record,{say,syntax,sourceOrder,focus:state.focus})
  const tx=request(active,state,sentences(syntax,sourceOrder))
  verifyWorld(state,tx,contexts?.initialLength(active,state))
  record.start=digest([tx.enc.features,tx.enc.handles])
  record.context=tx.enc.context
  const hints=definition.intents.flatMap(t=>t.hints)
  const expected=[]
  const calls=record.calls=definition.calls.map(c=>{
    const t=structuredClone(c)
    if(t.type==='tool.draw-find'){
      const h=hints.shift()
      assert.equal(t.args.query,literal(h.phrase))
      t.args.query=query(tx,h)
      expected.push(h)
    }
    if(fix&&t.type==='tool.draw-set')t.args.value=fix.sameProperty(tx,t.args.value)
    if(t.type==='tool.draw-count'){
      const kind=definition.intents.find(g=>g.intent.action==='count').intent.value
      assert.equal(t.args.kind,literal(kind))
      const entry=cfg.public.find(w=>w.type==='vm.value'&&w.id==='p.'+kind)
      assert.equal(get(entry,'text'),kind)
      t.args.kind=entry.id
    }
    if(t.args.question==='@question'){
      const open=active.interview.snapshot(state.interview).questions.find(q=>!q.status)
      assert(open)
      t.args.question=open.id
    }
    return t
  })
  assert(!hints.length)
  let i=0
  const typed=await tx.predict({begin:()=>enc=>{
    const call=calls[i++]??null
    wireTarget(cfg,enc,call)
    return call
  }})
  if(typed.error||typed.partial||typed.interrupted)throw Error(typed.error||typed.interrupted||'Rejected call')
  assert.equal(typed.decisions,calls.length+1)
  assert(!typed.session.pending)
  assert.equal(digest(typed.session.scene),definition.effect,'Different board effect')
  if(Object.hasOwn(definition,'focus'))assert.equal(typed.session.focus,definition.focus)
  const outcomes=typed.observations.filter(w=>w.type==='draw.outcome')
  assert.equal(outcomes.length,expected.length)
  for(const [j,w] of outcomes.entries()){
    assert.equal(get(w,'status'),expected[j].status)
    assert.deepEqual(all(w,'object'),expected[j].objects)
  }
  const done=await active.remember(typed)
  const exchange=done.session.transcript.at(-1)
  const q=done.interviewQuestion&&policyConfig.questions.readings.find(v=>v.prompt===done.interviewQuestion)
  if(done.interviewQuestion)assert(q)
  record.reply=done.presentation.text
  record.replySyntax=[done.replySyntax,q?.syntax].filter(Boolean).join(' || ')
  assert(exchange.reply.length&&record.reply&&record.replySyntax)
  record.exchange=digest(exchange)
  record.after=definition.effect
  record.nextFocus=done.session.focus
  record.verified=true
  return done
}
async function replay(row,say){
  const p=plans.get(row.id)
  assert(p)
  row.turns=[]
  row.zone=mixed?'A':p.zone
  row.parent=mixed?p.id:p.family
  let s=trainingSession(p.scene,connections?p.focus:'')
  if(!say?.trim())throw Error('Missing author wording')
  if(mixed){
    const {axis,method,score}=p.profile
    assert.equal(method,'infer')
    row.openingAxis=axis
    const q=lock.questions.find(item=>item.id===axis)
    bank.splice(0,bank.length,...policyConfig.bank.filter(b=>b.id===axis),...policyConfig.bank.filter(b=>b.id!==axis))
    const initial={}
    row.turns.push(initial)
    const first=await execute(s,{intents:[],calls:q.opening.calls,effect:digest(p.scene)},q.opening.say,initial)
    assert.equal(first.interviewQuestion,q.question)
    assert.equal(initial.reply,q.opening.reply)
    assert.equal(initial.replySyntax,q.opening.replySyntax)
    const pending=active.interview.snapshot(first.session.interview).questions.find(t=>!t.status)
    assert.equal(pending.axis,axis)
    const before=p.calls.filter(c=>['tool.profile-close','tool.profile-infer'].includes(c.type))
    const ask=p.calls.filter(c=>c.type==='tool.profile-ask')
    const calls=before.concat(p.intents.flatMap(g=>g.calls),ask)
    assert.equal(calls.length,p.calls.length)
    assert.equal(before.length,2)
    assert.equal(ask.length,1)
    row.reordered=digest(calls)!==digest(p.calls)
    const t={}
    row.turns.push(t)
    const done=await execute(first.session,{...p,calls},say,t)
    const profile=active.interview.snapshot(done.session.interview)
    assert.equal(profile.questions.find(x=>x.id===pending.id)?.status,'answered')
    const observation=profile.observations.find(o=>o.axis===axis&&o.turn===2)
    assert.equal(observation?.score,score)
    assert.equal(observation.basis,'inferred')
    assert.equal(get(done.session.interview.get(observation.answer),'question'),pending.id)
    assert(done.interviewQuestion&&profile.questions.find(q=>!q.status))
    row.observation=observation
  }else{
    const lines=say.split('|||').map(line=>line.trim())
    if(lines.length!==p.trail.length||lines.some(t=>!t))throw Error('Conversation length mismatch')
    if(connections)s=await contexts.prime(active,bank,row,s,starts.get(p.id),execute)
    const pending=connections?active.interview.snapshot(s.interview):null
    for(const [i,def] of p.trail.entries()){
      const t={}
      row.turns.push(t)
      s=(await execute(s,def,lines[i],t)).session
      if(connections){
        assert.deepEqual(active.interview.snapshot(s.interview),pending)
        if(pending.questions.length)assert(t.context.turns.includes('assistant'))
      }
    }
  }
  row.accepted=true
}
// A writer attached a literal numeric correction to a quoted JSON field.
// Keep its receipt verbatim. No writer output is ever evaluated as code.
export function recoverAnswer(receipt,ids){
  const direct=answer(receipt,ids)
  if(direct.items.length||!receipt.raw||receipt.subtype!=='success')return direct
  // Repair a JSON delimiter only when the parser identifies this exact
  // location outside the quoted value. Keep the original receipt immutable.
  let draft=receipt.raw
  const delimiters=[]
  while(delimiters.length<ids.length){
    try{JSON.parse(draft);break}catch(e){
      const offset=Number(e.message.match(/position (\d+)/)?.[1])
      if(draft.slice(offset-5,offset+1)!=='"say">')break
      const to=draft[offset+1]==='"'?':':':"'
      draft=draft.slice(0,offset)+to+draft.slice(offset+1)
      delimiters.push({offset,from:'>',to})
    }
  }
  if(delimiters.length){
    const fixed=answer({...receipt,raw:draft},ids)
    if(fixed.items.length)return {...fixed,edits:delimiters}
  }
  const edits=[]
  const raw=receipt.raw.replace(/"say":("(?:[^"\\]|\\.)*")\.replace\("(\d+)","(\d+)"\)/g,
    (source,quoted,from,to)=>{
      const value=JSON.parse(quoted)
      if(value.split(from).length!==2)return source
      edits.push({from,to})
      return '"say":'+JSON.stringify(value.replace(from,to))
    })
  if(!edits.length)return direct
  const fixed=answer({...receipt,raw},ids)
  return fixed.items.length?{...fixed,edits}:direct
}
async function processGroup(slug,sourceHash,items,inherit=true,edits){
  const path=join(out,slug)
  let previous,old
  if(prior&&inherit){
    assert(prior!==out)
    previous=JSON.parse(readFileSync(join(prior,slug+'.json')))
    assert.equal(previous.sourceHash,sourceHash)
    assert.equal(previous.plans,updated?lock.source:lock.sha256)
    assert.deepEqual(previous.reader,readerId)
    const body=gunzipSync(readFileSync(join(prior,slug+'.jsonl.gz'))).toString()
    assert.equal(digest(body),previous.raw)
    old=body.trimEnd().split('\n').map(JSON.parse)
    assert.deepEqual(old.map(r=>r.id),items.map(r=>r.id))
  }
  if(existsSync(path+'.json')){
    const saved=JSON.parse(readFileSync(path+'.json'))
    assert.equal(saved.sourceHash,sourceHash)
    assert.equal(saved.prior,previous?.raw)
    assert.equal(saved.plans,lock.sha256)
    assert.deepEqual(saved.reader,readerId)
    return
  }
  const rows=[],counts={},errors={}
  for(const {id,writer,say} of items){
    const before=old?.[rows.length]
    let r={id,writer,accepted:false}
    const revised=mixed&&say?repair(say):say
    if(revised!==say)r.removedPrefix=say.slice(0,say.length-revised.length)
    try{
      if(before?.accepted&&!changed.has(id))r=before
      else{
        await replay(r,revised)
        if(before&&!before.accepted)r.repaired=before.error
      }
    }catch(e){
      r.error=e.message.slice(0,200)
      const key=r.error.split(/[:\n]/)[0]
      errors[key]=(errors[key]??0)+1
      if(!r.turns.length||rows.length<=2)console.log(r.id,r.error)
    }
    rows.push(r)
    const z=counts[r.zone]??={n:0,accepted:0}
    z.n++
    if(r.accepted)z.accepted++
  }
  const body=rows.map(r=>JSON.stringify(r)+'\n').join('')
  const report={slug,plans:lock.sha256,sourceHash,reader:readerId,raw:digest(body),counts,errors}
  if(edits)report.receiptCorrections=edits
  if(previous){
    report.prior=previous.raw
    report.repaired=rows.filter(r=>r.repaired).length
  }
  writeFileSync(path+'.jsonl.gz',gzipSync(body),{flag:'wx'})
  writeFileSync(path+'.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log(slug,rows.filter(r=>r.accepted).length,'of',rows.length,errors)
}
mkdirSync(out,{recursive:true})
try{
  if(mixed){
    const name='train/'+source,meta=json(name)
    const rows=readRows(name,meta.raw).filter(r=>plans.get(r.parent).profile.method==='infer')
    for(let i=+first;100*i<rows.length&&i<Number(end);i+=Number(stride)){
      await processGroup(source+'-'+i,meta.raw,rows.slice(100*i,100*(i+1)).map(r=>({id:r.parent,writer:r.writer,say:r.say})))
    }
  }else if(updated){
    const order=load(top+'order.jsonl')
    const packs=new Map()
    for(let i=+first;i<order.length&&i<Number(end);i+=Number(stride)){
      const {campaign,part,request:proof}=order[i]
      const dir='subscription/'+campaign+'/'
      const output=dir+'part-'+part+'.jsonl'
      if(!existsSync(file(output)))continue
      if(!packs.has(campaign)){
        const [a]=load(dir+'allocation.json')
        const batch=load(dir+'inputs.jsonl')
        assert.equal(digest(batch),a.inputs)
        assert.equal(a.plans,i<lock.fixed?lock.source:lock.sha256)
        if(i>=lock.fixed)assert.equal(a.order,digest(order))
        packs.set(campaign,batch)
      }
      const packet=packs.get(campaign)[part],[receipt]=load(output)
      const [claim]=load(dir+'sent-'+part+'.json')
      assert.equal(claim.packet,digest(packet))
      assert.equal(proof,claim.packet)
      assert.equal(receipt.request,digest(packet.body))
      assert.deepEqual(receipt.ids,packet.ids)
      if(i<lock.fixed)assert.equal(digest(receipt),lock.receipts[i])
      else assert.equal(claim.group,i)
      const valid=receipt.code===0&&receipt.num_turns===1&&receipt.model?.includes(campaign.split(source==='renames86'?'rename':'contrast')[0])
      const {items,edits}=valid?recoverAnswer(receipt,packet.ids):{items:[]}
      await processGroup('contrast-'+i,digest(receipt),packet.ids.map((id,j)=>({
        id,writer:receipt.model??campaign,say:items[j]?.say})),i<lock.fixed,edits)
    }
  }else{
    const dir='subscription/opuscontrast74/'
    const [a]=load(dir+'allocation.json'),packets=load(dir+'inputs.jsonl')
    assert.equal(a.plans,lock.sha256)
    assert.equal(a.inputs,digest(packets))
    for(let i=+first;i<packets.length&&i<Number(end);i+=Number(stride)){
      if(!existsSync(file(dir+'part-'+i+'.jsonl')))continue
      const packet=packets[i],[receipt]=load(dir+'part-'+i+'.jsonl')
      const [claim]=load(dir+'sent-'+i+'.json')
      assert.equal(claim.packet,digest(packet))
      assert.equal(receipt.request,digest(packet.body))
      assert.deepEqual(receipt.ids,packet.ids)
      assert(receipt.code===0&&receipt.num_turns===1&&receipt.model?.includes('opus'))
      const {items}=answer(receipt,packet.ids)
      await processGroup('contrast-'+i,digest(receipt),packet.ids.map((id,j)=>({id,writer:receipt.model,say:items[j]?.say})))
    }
  }
}finally{await runtime.lib.close();await close()}
