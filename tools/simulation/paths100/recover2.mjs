// Secondary stream only. The acknowledgement function matches the frozen
// primary stream byte for byte. Validate that fact before any transaction.
import {recovery} from './repair2.mjs'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {digest,file,mk} from '../backward31/core.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {aligned,readReply,readerId,close} from '../contrasts74/reader.mjs'
import {audit,messageParts} from '../clauses99/transaction.mjs'
import {checksum} from '../pairs96/verify.mjs'
import {top,registry} from './submitted.mjs'
import {validatePlan} from './verify.mjs'

// The control is always the original catalog acknowledgement. Only a
// preassigned remark is eligible. No interpretation of a message occurs here.
async function remark(active,p,say){
  const row={id:p.id,parent:p.family,program:p.program,goals:1,say,whole:{},parts:[],
    verified:{whole:false,pieces:false,boundaries:false}}
  const calls=p.trail[0].calls
  assert.deepEqual(calls,[{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}])
  assert.equal(p.goals.length,1)
  assert.equal(p.goals[0].kind,'remark')
  let message
  try{message=messageParts(p,say)}catch(e){row.error=e.message;return row}
  row.mentions=message.mentions
  if(row.mentions[0].absent.length){row.error='Missing required span';return row}
  const t=row.whole
  row.cuts=null
  try{
    const text=message.whole
    const reading=row.reading={say:text,...await aligned(text)}
    row.cuts=[]
    const state=trainingSession(p.scene,p.focus)
    const tx=request(active,state,sentences(reading.syntax,reading.sourceOrder))
    verifyWorld(state,tx)
    const expectedStart=digest([tx.enc.features,tx.enc.handles])
    const targets=[]
    Object.assign(t,{expectedStart,context:tx.enc.context,queries:[],calls,targets})
    const result=await tx.predict({begin:()=>enc=>{
      const cmd=calls[targets.length]??null
      targets.push(wireTarget(active.lib.config,enc,cmd))
      return cmd
    }})
    t.receipts=result.receipts
    assert(!result.error&&!result.changed&&!result.interrupted&&!result.partial&&!result.session.pending)
    assert.equal(result.decisions,2)
    assert.equal(targets.at(-1)[1],0)
    assert.deepEqual(result.calls,calls)
    assert.equal(result.receipts.length,1)
    assert(!result.receipts[0].issue&&!result.receipts[0].resolution)
    const done=await active.remember(result)
    const after=done.session
    assert.deepEqual(after.scene,p.scene)
    assert.equal(after.focus,p.focus)
    assert.equal(after.back.length,0)
    assert.equal(after.transcript.length,1)
    assert(!done.interviewQuestion&&done.presentation.text&&done.replySyntax)
    const afterDigest=digest(after.scene)
    assert.equal(afterDigest,p.trail[0].effect)
    const [exchange]=after.transcript
    assert(exchange.request.length&&exchange.reply.length)
    t.result={...reading,scene:state.scene,focus:p.focus,expectedStart,calls,reply:done.presentation.text,
      replySyntax:done.replySyntax,afterDigest,exchange:digest(exchange)}
    t.verified=true
    row.verified={whole:true,pieces:true,boundaries:true}
  }catch(e){t.error=String(e.message).split('\n')[0].slice(0,220)}
  return row
}


const [first=0,stride=1,stop=100]=process.argv.slice(2)
assert([+first,+stride,+stop].every(Number.isInteger)&&+first>=0&&+first<+stop&&+stride>=1&&+stop<=100)
const frozen=readFileSync(new URL('./replay.mjs',import.meta.url),'utf8')
assert(frozen.includes(remark.toString()))
const extraTools=Object.fromEntries(['repair','repair2','recover2'].map(k=>['tools/simulation/paths100/'+k+'.mjs',
  checksum(readFileSync(new URL('./'+k+'.mjs',import.meta.url)))]))
const {receipt,entries,lock}=registry()
const raw=gunzipSync(readFileSync(file(top+'plans.jsonl.gz'))).toString()
assert.equal(digest(raw),lock.sha256)
const rows=raw.trimEnd().split('\n')
assert.equal(rows.length,entries.length)
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
const active=exchangeProjection(await policy(runtime,'frozen'),'input4',readReply)
try{
  for(let i=+first;i<+stop;i+=+stride){
    const packet=receipt(i)
    const repaired=recovery(packet)
    if(!repaired||repaired.recovery.method!=='paths100-json-envelope-v2')continue
    const {items:empty,...metadata}=packet
    assert.equal(empty.length,0)
    const {items,tools}=repaired
    for(const [k,v] of Object.entries(tools))
      assert.equal(checksum(readFileSync(new URL('../../../'+k,import.meta.url))),v,k)
    const source=JSON.parse(readFileSync(file(top+'replay/part-'+i+'.json')))
    assert.deepEqual(readerId,source.reader)
    const header={...metadata,reader:readerId,tools,extraTools,recovery:repaired.recovery}
    const stem=file(top+'recovered/part-'+i),path=stem+'.jsonl.gz'
    if(existsSync(stem+'.json')){
      const previous=JSON.parse(readFileSync(stem+'.json'))
      for(const [k,v] of Object.entries(header))assert.deepEqual(previous[k],v,k)
      assert.equal(previous.compressed,checksum(readFileSync(path)))
      continue
    }
    const results=[],errors={},counts={whole:0,pieces:0,boundaries:0}
    for(const [j,{say,key}] of items.entries()){
      const index=i*100+j
      assert.equal(j,key)
      const plan=JSON.parse(rows[index])
      assert.deepEqual(entries[index],{id:plan.id,key:plan.key,family:plan.family,campaign:packet.campaign,part:packet.writerPart})
      assert(plan.split==='train'&&plan.zone==='paths100')
      validatePlan(plan)
      const row=plan.context.kind==='remark'?await remark(active,plan,say):await audit(active,aligned,plan,say)
      for(const key of Object.keys(counts))counts[key]+=Number(row.verified[key])
      const error=row.error??row.whole.error??row.parts.find(v=>v.error)?.error
      if(error)errors[error]=(errors[error]??0)+1
      results.push(JSON.stringify(row))
    }
    assert.equal(results.length,100)
    const text=results.join('\n')+'\n',bytes=gzipSync(text)
    const summary={...header,raw:digest(text),compressed:checksum(bytes),records:results.length,counts,errors}
    mk(top+'recovered')
    if(existsSync(path))assert.equal(checksum(readFileSync(path)),summary.compressed)
    else writeFileSync(path,bytes,{flag:'wx'})
    writeFileSync(stem+'.json',JSON.stringify(summary,null,2)+'\n',{flag:'wx'})
    console.log('Recovered',i,'preserved raw',header.recovery.original.header,counts,errors)
  }
}finally{await runtime.lib.close();await close()}
