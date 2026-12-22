// Offline training-only teacher replay. No predicted calls and no inference scores.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {parseProgram} from '../../../wireVMTools/common/vm.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {digest} from '../backward31/core.mjs'
import {policy} from '../arms.mjs'
import {aligned,readReply,readerId,close} from '../contrasts74/reader.mjs'

const [first,stride,limit]=process.argv.slice(2).map(Number)
assert(Number.isInteger(first)&&first>=0&&first<stride)
const folder=new URL('../../../runs/openings86/',import.meta.url)
const source=readFileSync(new URL('inputs.jsonl',folder),'utf8')
const selection=JSON.parse(readFileSync(new URL('../../../tests/lineage/simulation/openings86/selection.json',import.meta.url)))
assert.equal(digest(source),selection.inputs)
const entries=source.trimEnd().split('\n').map(JSON.parse)
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true})
const order=[...policyConfig.bank]
const active=exchangeProjection(await policy(runtime,'frozen',order),'input4',readReply)
const results=[],counts={}
async function play(r,out){
  if(r.reserved)throw Error('Excluded '+r.reserved)
  const calls=r.calls??parseProgram(r.program)
  const fact=['knowledge','catalog'].includes(r.category)
  assert.deepEqual(calls.map(c=>c.type),fact?['tool.knowledge-find','tool.knowledge-get']:['tool.profile-ask'])
  const {syntax,sourceOrder}=await aligned(r.say)
  const axis=r.openingAxis
  order.splice(0,order.length,...policyConfig.bank.filter(b=>b.id===axis),...policyConfig.bank.filter(b=>b.id!==axis))
  const s=trainingSession()
  const tx=request(active,s,sentences(syntax,sourceOrder))
  verifyWorld(s,tx)
  const expectedStart=digest([tx.enc.features,tx.enc.handles])
  let i=0
  const raw=await tx.predict({begin:()=>enc=>{
    const next=calls[i++]??null
    wireTarget(active.lib.config,enc,next)
    return next
  }})
  if(raw.error||raw.partial||raw.interrupted)throw Error(raw.error||raw.interrupted||'Partial')
  assert.equal(raw.decisions,calls.length+1)
  assert.deepEqual(raw.session.scene,s.scene)
  assert(!raw.session.pending&&!raw.session.focus)
  const done=await active.remember(raw)
  const reply=done.presentation.text
  const q=done.interviewQuestion&&policyConfig.questions.readings.find(v=>v.prompt===done.interviewQuestion)
  const replySyntax=[done.replySyntax,q?.syntax].filter(Boolean).join(' || ')
  assert(reply&&replySyntax)
  if(fact){
    assert(done.presentation.citations.length&&done.presentation.knowledge)
    assert(!q&&!done.interviewQuestion)
    if(r.answer!==undefined)assert.equal(raw.response,r.answer)
  }else assert.equal(q.id,axis)
  if(r.reply!==undefined)assert.equal(reply,r.reply)
  out.row={id:r.id,parent:r.parent,say:r.say,category:r.category,split:'train',writer:r.writer,openingAxis:axis,
    scene:s.scene,focus:s.focus,expectedStart,history:[],calls,syntax,sourceOrder,reply,replySyntax,
    afterDigest:digest(done.session.scene),exchange:digest(done.session.transcript.at(-1))}
  out.replaces=r.replaces
  if(r.oldSyntax)out.changedSyntax=r.oldSyntax!==syntax
  out.accepted=true
}
try{
  for(let i=first;i<entries.length;i+=stride){
    const r=entries[i]
    if(limit&&results.filter(row=>row.category===r.category).length>=limit)continue
    const out={index:i,id:r.id,category:r.category,accepted:false}
    const k=counts[r.category]??={total:0,ok:0,changes:0}
    results.push(out)
    k.total++
    try{
      await play(r,out)
      k.ok++
      if(out.changedSyntax)k.changes++
    }catch(e){
      out.error=e.message.slice(0,260)
      if(k.total-k.ok<=2)console.log(out.id,out.error)
    }
    if(results.length%200===0)console.log(results.length,counts)
  }
}finally{await runtime.lib.close();await close()}
const body=results.map(q=>JSON.stringify(q)+'\n').join('')
const root=(limit?'sample-'+limit:'replay')+'-'+first+'-'+stride
writeFileSync(new URL(root+'.jsonl.gz',folder),gzipSync(body),{flag:'wx'})
writeFileSync(new URL(root+'.json',folder),JSON.stringify({counts,reader:readerId,source:selection.inputs,raw:digest(body)})+'\n',{flag:'wx'})
console.log(counts)
