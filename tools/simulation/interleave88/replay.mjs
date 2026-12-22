// Training data only. Replay each actual visitor message against the live reader,
// executor and prior exchange. Pre-author controls are never used as input.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync,gzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {normalizeTerm} from '../../../wireVMTools/common/knowledge-context.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {digest,file,literal} from '../backward31/core.mjs'
import {packet} from '../author38/submitted.mjs'
import {policy} from '../arms.mjs'
import {verifyWorld} from '../live55/world.mjs'
import {initialLength,prime} from '../connections86/context.mjs'
import {sameQuery,sameProperty} from '../contrasts74/equivalent.mjs'
import {aligned,readReply,readerId,close} from '../contrasts74/reader.mjs'
import {start,bindQuestion,verify} from './proof.mjs'

const manifest=JSON.parse(readFileSync(file('../interleave88/allocation.json')))
const data=gunzipSync(readFileSync(file('../interleave88/plans.jsonl.gz'))).toString()
assert.equal(digest(data),manifest.sha256)
const lines=data.trimEnd().split('\n')
assert.equal(lines.length,manifest.count)
assert.equal(lines.length%100,0)
const finalChecks=Object.values(manifest.ledger).at(-1)
assert.equal(finalChecks.reduce((n,s)=>n+s.verified,0),lines.length)
for(const s of finalChecks){
  assert.equal(s.source,manifest.candidates)
  assert.deepEqual(s.reader,readerId)
}
const [out,first='0',stride='1',end=String(lines.length/100)]=process.argv.slice(2)
assert(out&&[first,stride,end].every(v=>Number.isSafeInteger(+v)))
assert(+first>=0&&+stride>0&&+end>=+first&&+end<=lines.length/100)
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true,composeKnowledge:true})
const bank=[...policyConfig.bank]
const active=exchangeProjection(await policy(runtime,'frozen',bank),'input4',readReply)

function subject(values,entity){
  const exact=literal(entity)
  if(values.some(v=>v.id===exact))return {basis:'exact',selected:exact}
  const wanted=normalizeTerm(entity)
  let matches=values.filter(w=>normalizeTerm(get(w,'text'))===wanted)
  let basis='normalized'
  if(!matches.length){
    const forms=s=>[s,...runtime.lib.lemmatiseWord(s).map(normalizeTerm)]
    const candidates=new Set(forms(wanted))
    matches=values.filter(w=>forms(normalizeTerm(get(w,'text'))).some(t=>candidates.has(t)))
    basis='lemma'
  }
  if(matches.length!==1)throw Error(matches.length?'Ambiguous knowledge subject':'Missing knowledge subject')
  return {basis,selected:matches[0].id}
}
const factsOf=p=>p.order.filter(k=>k==='fact'||k==='fact2').map(k=>p[k])
function bind(tx,p,state,entry){
  const calls=bindQuestion(p,state)
  const values=tx.inputWires.filter(w=>w.type==='vm.value'&&w.id.startsWith('literal.'))
  const ids=new Set(values.map(w=>w.id))
  const hints=p.board?.trail[0].intents.flatMap(a=>a.hints)??[]
  const facts=factsOf(p)
  const changes=entry.bindings=[]
  for(const [i,c] of calls.entries()){
    const a=c.args
    if(c.type==='tool.knowledge-find'){
      const fact=facts.shift()
      assert.equal(a.source,fact.source)
      assert.equal(a.query,literal(fact.entity))
      const bound=subject(values,fact.entity)
      changes.push({position:i+1,type:c.type,original:a.query,...bound})
      a.query=bound.selected
    }else if(c.type==='tool.draw-find'){
      const hint=hints.shift()
      assert.equal(a.query,literal(hint.phrase))
      if(!ids.has(a.query)){
        const selected=sameQuery(tx,hint.phrase)
        if(!selected)throw Error('No offered query: '+hint.phrase)
        changes.push({position:i+1,type:c.type,original:a.query,selected})
        a.query=selected
      }
    }else if(c.type==='tool.draw-set'){
      const selected=sameProperty(tx,a.value)
      if(selected!==a.value)changes.push({position:i+1,type:c.type,original:a.value,selected})
      a.value=selected
    }
    for(const [k,v] of Object.entries(a)){
      if(v.startsWith('literal.')&&!ids.has(v))throw Error('Missing typed literal '+c.type+'.'+k+': '+v)
    }
  }
  assert(!hints.length&&!facts.length)
  return calls
}

// For an inverse question the stored plural may be the evidence even when
// the lookup also matched a lemma. The shared proof checks its exact source.
function knowledgeEvidence(plan,done){
  const batches=done.observations.filter(w=>w.type==='knowledge.batch')
  return factsOf(plan).map((f,i)=>{
    const b=batches[i],term=get(b,'term'),matched=get(b,'matched')
    assert.equal(get(b,'source'),f.source)
    const inverse=f.direction==='direction.in'
    const keys=(inverse?f.recordValues:[f.subject]).map(normalizeTerm)
    const direct=keys.includes(matched)
    assert(direct||inverse&&keys.includes(term),'Missing literal evidence for inverse lookup')
    return {batch:b.id,term,matched,literalFallback:!direct,record:f.citation.record}
  })
}

async function execute(state,definition,say,record,entry){
  const {syntax,sourceOrder}=await aligned(say)
  const tx=request(active,state,sentences(syntax,sourceOrder))
  verifyWorld(state,tx,initialLength(active,state))
  Object.assign(record,{say,syntax,sourceOrder,scene:state.scene,focus:state.focus,
    expectedStart:digest([tx.enc.features,tx.enc.handles])})
  const calls=record.calls=entry?bind(tx,definition,state,entry):structuredClone(definition.calls)
  let step=0
  const raw=await tx.predict({begin:()=>enc=>{
    const call=calls[step++]??null
    wireTarget(active.lib.config,enc,call)
    return call
  }})
  if(raw.error||raw.partial||raw.cancelled||raw.interrupted)throw Error(raw.error||raw.interrupted||'Partial execution')
  assert.equal(raw.decisions,calls.length+1)
  assert.deepEqual(raw.calls,calls)
  assert(!raw.session.pending)
  const done=await active.remember(raw)
  const exchange=done.session.transcript.at(-1)
  const q=done.interviewQuestion&&policyConfig.questions.readings.find(v=>v.prompt===done.interviewQuestion)
  if(done.interviewQuestion)assert(q)
  record.reply=done.presentation.text
  record.replySyntax=[done.replySyntax,q?.syntax].filter(Boolean).join(' || ')
  assert(record.replySyntax&&record.reply&&exchange.request.length&&exchange.reply.length)
  record.exchange=digest(exchange)
  record.afterDigest=digest(done.session.scene)
  if(entry){
    const proof=verify(definition,state,done)
    assert.deepEqual(proof,definition.proof)
    entry.proof=proof
    entry.knowledge=knowledgeEvidence(definition,done)
    if(entry.knowledge.length)assert(done.presentation.knowledge&&done.presentation.citations.length)
  }else{
    assert.equal(record.afterDigest,definition.effect)
    assert.deepEqual(done.session.scene,state.scene)
    assert.equal(done.session.focus,state.focus)
    record.after=done.session.scene
  }
  return done
}

async function replay(p,entry,say){
  if(typeof say!=='string'||!say.trim())throw Error('Missing author wording')
  if(say.includes('|||'))throw Error('Multiple turns in one visitor message')
  const prior={}
  const state=await prime(active,bank,prior,start(p,bank),p.context,execute)
  const {opening,openingAxis,initialQuestion,openingTurn}=prior
  assert.equal(!!openingTurn,opening==='visitor')
  assert.equal(!!initialQuestion,opening==='assistant')
  const row={id:p.id,parent:p.family,split:'train',writer:entry.writer,category:p.scope,
    composeKnowledge:true,opening,openingAxis,initialQuestion,history:openingTurn?[openingTurn]:[]}
  const done=await execute(state,p,say,row,entry)
  assert.equal(done.session.transcript.length,opening==='board'?1:2)
  entry.row=row
  entry.accepted=true
}

async function run(i){
  const receipt=packet('interleave88',i)
  if(!receipt)return
  const {items,edits,sourceHash,ids,campaign,writer,part}=receipt
  const slug='joint-'+i,stem=join(out,slug)
  const assigned=lines.slice(100*i,100*(i+1)).map(JSON.parse)
  assert.equal(assigned.length,100)
  assert.deepEqual(assigned.map(p=>p.id),ids)
  for(const p of assigned){
    assert(p.split==='train'&&p.verified&&p.proof)
    assert.equal(p.key,digest([p.scene,p.focus,p.context.kind,p.context.q?.id,p.calls]))
  }
  if(existsSync(stem+'.json')){
    const header=JSON.parse(readFileSync(stem+'.json'))
    assert.equal(header.plans,manifest.sha256)
    assert.equal(header.sourceHash,sourceHash)
    assert.deepEqual(header.reader,readerId)
    const body=gunzipSync(readFileSync(stem+'.jsonl.gz')).toString()
    assert.equal(header.raw,digest(body))
    assert.deepEqual(body.trimEnd().split('\n').map(s=>JSON.parse(s).id),ids)
    return
  }
  const lookup=new Map(),rows=[],counts={},errors={}
  for(const item of items){
    if(!Number.isSafeInteger(item.key)||item.key<0||item.key>=ids.length)continue
    lookup.set(item.key,lookup.has(item.key)?null:item.say)
  }
  for(const [key,p] of assigned.entries()){
    const say=lookup.get(key)
    const attempt={index:i*100+key,id:p.id,parent:p.family,category:p.scope,writer,accepted:false}
    const c=counts[p.scope]??={n:0,accepted:0}
    c.n++
    try{
      await replay(p,attempt,say)
      c.accepted++
    }catch(error){
      attempt.error=error.message.slice(0,300)
      if(typeof say==='string')attempt.say=say
      const reason=attempt.error.split(/[:\n]/)[0]
      errors[reason]=(errors[reason]??0)+1
      if(errors[reason]<=2)console.log('rejected',p.id,attempt.error)
    }
    rows.push(attempt)
  }
  const body=rows.map(r=>JSON.stringify(r)+'\n').join('')
  const header={slug,plans:manifest.sha256,sourceHash,reader:readerId,raw:digest(body),counts,errors,campaign,writer,part}
  if(edits)header.receiptCorrections=edits
  writeFileSync(stem+'.jsonl.gz',gzipSync(body),{flag:'wx'})
  writeFileSync(stem+'.json',JSON.stringify(header,null,2)+'\n',{flag:'wx'})
  console.log(slug,rows.filter(r=>r.accepted).length,'of',rows.length,errors)
}
mkdirSync(out,{recursive:true})
try{
  for(let i=+first;i<+end;i+=+stride)await run(i)
}finally{await runtime.lib.close();await close()}
