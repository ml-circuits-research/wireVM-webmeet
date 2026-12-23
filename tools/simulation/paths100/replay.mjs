// Re-execute the preassigned typed programs with the actual authored readings.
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

const tools=Object.fromEntries(['tools/simulation/paths100/replay','tools/simulation/paths100/submitted',
  'tools/simulation/paths100/assign','tools/simulation/paths100/verify','tools/simulation/paths100/unsent',
  'tools/simulation/clauses99/transaction',
  'tools/simulation/author38/recover','tools/simulation/author38/result','tools/simulation/contrasts74/reader',
  'tools/simulation/contrasts74/equivalent','tools/simulation/live55/world','tools/simulation/pairs96/mentions',
  'tools/simulation/arms','models/common/release','models/common/exchanges','models/common/training/translate',
  ...['common/inference','common/policy-contract','common/vm','common/state','common/wires','common/tool-contract',
    'diagram/scene','diagram/draw','diagram/lookup','diagram/lookup-book','diagram/reference-book',
    'diagram/parameters/target','misc/acknowledgement','misc/reply'].map(name=>'wireVMTools/'+name)]
  .map(name=>[name+'.mjs',checksum(readFileSync(new URL('../../../'+name+'.mjs',import.meta.url)))]))

const [first=0,stride=1,stop=100,folder='replay']=process.argv.slice(2)
assert([+first,+stride,+stop].every(Number.isInteger)&&+first>=0&&+first<+stop&&+stride>=1&&+stop<=100)
assert(/^[a-z0-9-]+$/.test(folder))
const {receipt,entries,lock}=registry()
const raw=gunzipSync(readFileSync(file(top+'plans.jsonl.gz'))).toString()
assert.equal(digest(raw),lock.sha256)
const rows=raw.trimEnd().split('\n')
assert.equal(rows.length,entries.length)
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
const active=exchangeProjection(await policy(runtime,'frozen'),'input4',readReply)
mk(top+folder)
try{
  for(let i=+first;i<+stop;i+=+stride){
    const packet=receipt(i)
    if(!packet)continue
    const {items,...header}=packet
    const stem=file(top+folder+'/part-'+i)
    const path=stem+'.jsonl.gz'
    if(existsSync(stem+'.json')){
      const saved=JSON.parse(readFileSync(stem+'.json'))
      for(const [k,v] of Object.entries({...header,reader:readerId,tools}))assert.deepEqual(saved[k],v,k)
      assert.equal(saved.compressed,checksum(readFileSync(path)))
      continue
    }
    const results=[],errors={}
    const counts={whole:0,pieces:0,boundaries:0}
    for(let j=0;j<100;j++){
      const index=i*100+j
      const p=JSON.parse(rows[index])
      assert(p.split==='train'&&p.zone==='paths100')
      assert.deepEqual(entries[index],{id:p.id,key:p.key,family:p.family,campaign:packet.campaign,part:packet.writerPart})
      validatePlan(p)
      const say=items[j]?.say
      const row=p.context.kind==='remark'?await remark(active,p,say):await audit(active,aligned,p,say)
      for(const k of Object.keys(counts))counts[k]+=Number(row.verified[k])
      const error=row.error??row.whole.error??row.parts.find(v=>v.error)?.error
      if(error)errors[error]=(errors[error]??0)+1
      results.push(JSON.stringify(row))
    }
    const text=results.join('\n')+'\n',bytes=gzipSync(text)
    const summary={...header,tools,reader:readerId,raw:digest(text),compressed:checksum(bytes),
      records:results.length,counts,errors}
    if(existsSync(path))assert.equal(checksum(readFileSync(path)),summary.compressed)
    else writeFileSync(path,bytes,{flag:'wx'})
    writeFileSync(stem+'.json',JSON.stringify(summary,null,2)+'\n',{flag:'wx'})
    console.log(i,counts,errors)
  }
}finally{await runtime.lib.close();await close()}
