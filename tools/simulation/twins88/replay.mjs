// Training only. Resolve pointers into a fresh reading of each author's message.
// The witness is used only to check postconditions, never as visitor input.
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
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {digest,file,literal} from '../backward31/core.mjs'
import {packet} from '../author38/submitted.mjs'
import {policy} from '../arms.mjs'
import {aligned,readReply,readerId,close} from '../contrasts74/reader.mjs'
import {checkOpening} from './proof.mjs'

const [out,first='0',stride='1',end='30']=process.argv.slice(2)
assert(out&&[first,stride,end].every(v=>Number.isSafeInteger(+v)))
assert(+first>=0&&+stride>0&&+end>=+first&&+end<=30)
const manifest=JSON.parse(readFileSync(file('../twins88/allocation.json')))
const data=gunzipSync(readFileSync(file('../twins88/plans.jsonl.gz'))).toString()
assert.equal(digest(data),manifest.sha256)
assert.deepEqual(readerId,manifest.reader)
const plans=data.trimEnd().split('\n').map(JSON.parse)
assert.equal(plans.length,manifest.count)
assert.equal(plans.length,3000)

const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true})
const bank=[...policyConfig.bank]
const active=exchangeProjection(await policy(runtime,'frozen',bank),'input4',readReply)
function bindQuery(tx,plan,calls){
  const expected=plan.proof.subject
  const find=calls[0].args
  assert.equal(find.query,literal(expected))
  const offered=tx.inputWires.filter(w=>w.type==='vm.value'&&w.id.startsWith('literal.'))
  const exact=offered.find(w=>w.id===find.query)
  if(exact)return {basis:'exact',selected:find.query}
  const goal=normalizeTerm(expected)
  let matches=offered.filter(w=>normalizeTerm(get(w,'text'))===goal)
  let basis='normalized'
  if(!matches.length){
    // Use only the same lemma source as the library. A unique correspondence
    // is provisional until the exact values, records and citations agree.
    const forms=value=>new Set([value,...runtime.lib.lemmatiseWord(value).map(normalizeTerm)])
    const desired=forms(goal)
    matches=offered.filter(w=>[...forms(normalizeTerm(get(w,'text')))].some(v=>desired.has(v)))
    basis='lemma'
  }
  if(matches.length!==1)throw Error(matches.length?'Ambiguous knowledge subject':'Missing knowledge subject')
  find.query=matches[0].id
  assert.equal(find.query,literal(get(matches[0],'text')))
  return {basis,selected:find.query,original:literal(expected)}
}

async function replay(plan,entry,say){
  if(typeof say!=='string'||!say.trim())throw Error('Missing author wording')
  if(say.includes('|||'))throw Error('Multiple turns in a single-message assignment')
  const {syntax,sourceOrder}=await aligned(say)
  const state=trainingSession(plan.scene,plan.focus)
  const axis=plan.openingAxis
  bank.splice(0,bank.length,...policyConfig.bank.filter(b=>b.id===axis),...policyConfig.bank.filter(b=>b.id!==axis))
  const tx=request(active,state,sentences(syntax,sourceOrder))
  verifyWorld(state,tx)
  assert.equal(tx.enc.context.history,0)
  const expectedStart=digest([tx.enc.features,tx.enc.handles])
  const calls=structuredClone(plan.calls)
  const fact=plan.category==='knowledge'
  assert.deepEqual(calls.map(c=>c.type),fact?['tool.knowledge-find','tool.knowledge-get']:['tool.profile-ask'])
  if(fact)entry.binding=bindQuery(tx,plan,calls)
  let step=0
  const typed=await tx.predict({begin:()=>enc=>{
    const next=calls[step++]??null
    wireTarget(active.lib.config,enc,next)
    return next
  }})
  if(typed.error||typed.partial||typed.cancelled||typed.interrupted)throw Error(typed.error||typed.interrupted||'Partial execution')
  assert.equal(typed.decisions,calls.length+1)
  const done=await active.remember(typed)
  const proof=checkOpening(active,{...plan,calls},done)
  if(fact){
    // A case change or inflection may alter the offered subject. Compare
    // everything returned by the executor, including each source record.
    assert.deepEqual({...proof,subject:plan.proof.subject},plan.proof)
  }else assert.deepEqual(proof,plan.proof)
  const replySyntax=[done.replySyntax,proof.syntax].filter(Boolean).join(' || ')
  const exchange=done.session.transcript.at(-1)
  assert(replySyntax&&exchange.request.length&&exchange.reply.length)
  assert.equal(done.session.transcript.length,1)
  const afterDigest=digest(done.session.scene)
  assert.equal(afterDigest,plan.trail[0].effect)
  assert.equal(done.session.focus,plan.trail[0].focus)
  entry.proof=proof
  entry.row={id:plan.id,parent:plan.family,split:'train',writer:entry.writer,category:plan.category,
    scene:state.scene,focus:state.focus,history:[],openingAxis:axis,expectedStart,say,syntax,sourceOrder,calls,
    reply:done.presentation.text,replySyntax,afterDigest,exchange:digest(exchange)}
  entry.accepted=true
}

async function run(i){
  const receipt=packet('twins88',i)
  if(!receipt)return
  const {items,edits,sourceHash,ids,campaign,writer,part}=receipt
  const slug='twins-'+i,stem=join(out,slug)
  const assigned=plans.slice(i*100,i*100+100)
  assert.equal(assigned.length,100)
  assert.deepEqual(assigned.map(p=>p.id),ids)
  assert(assigned.every(p=>p.split==='train'))
  if(existsSync(stem+'.json')){
    const prior=JSON.parse(readFileSync(stem+'.json'))
    assert.equal(prior.plans,manifest.sha256)
    assert.equal(prior.sourceHash,sourceHash)
    assert.deepEqual(prior.reader,readerId)
    const body=gunzipSync(readFileSync(stem+'.jsonl.gz')).toString()
    assert.equal(prior.raw,digest(body))
    assert.deepEqual(body.trimEnd().split('\n').map(s=>JSON.parse(s).id),ids)
    return
  }
  const rows=[],counts={},errors={}
  const lookup=new Map()
  for(const item of items){
    if(!Number.isSafeInteger(item.key)||item.key<0||item.key>=ids.length)continue
    lookup.set(item.key,lookup.has(item.key)?null:item.say)
  }
  for(const [key,p] of assigned.entries()){
    const say=lookup.get(key)
    const attempt={index:i*100+key,id:p.id,parent:p.family,category:p.category,writer,accepted:false}
    const c=counts[p.category]??={n:0,accepted:0}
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
  const body=rows.map(entry=>JSON.stringify(entry)+'\n').join('')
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
