// Offline typed controls only. The pre-author proof cannot load a VSS policy,
// write examples, or supply any value in the later writer replay.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync,gzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {bindEditor} from '../../../wireVMTools/profiling/frames.mjs'
import {policy} from '../arms.mjs'
import {digest,literal} from '../backward31/core.mjs'
import {withValue} from '../drawPlans38/world.mjs'
import {withInitialQuestion} from '../connections86/context.mjs'
import {start,bindQuestion,verify} from './proof.mjs'
import {perception} from '../../../wireVMTools/common/wires.mjs'
import {aligned,readerId,close} from '../contrasts74/reader.mjs'
const [src,tag,a,b,prior]=process.argv.slice(2)
const first=+a,stride=+b
assert(first>=0&&first<stride&&Number.isInteger(first))
const dest=join(src,tag)
mkdirSync(dest,{recursive:true})
const pin=JSON.parse(readFileSync(join(src,'candidates.json')))
const body=gunzipSync(readFileSync(join(src,'candidates.jsonl.gz'))).toString()
assert.equal(digest(body),pin.sha256)
const lines=body.trimEnd().split('\n')
assert.equal(lines.length,pin.count)
const previous=prior?gunzipSync(readFileSync(join(src,prior,a+'.jsonl.gz'))).toString().trimEnd().split('\n').map(JSON.parse):null
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true,composeKnowledge:true})
const bank=[...policyConfig.bank],active=await policy(runtime,'frozen',bank)
const {host,lib,parse}=active
async function read(text){
  const {syntax,sourceOrder}=await aligned(text)
  return sentences(syntax,sourceOrder)
}
async function run(p){
  let state=start(p,bank)
  const {kind,q}=p.context
  if(kind==='visitor'){
    const tx=request(active,state,await read(q.opening.say))
    let i=0
    const result=await tx.predict({begin:()=>()=>q.opening.calls[i++]??null})
    assert(!result.error&&!result.partial)
    assert.equal(result.response,q.question)
    state=result.session
  }else if(kind==='assistant'){
    const {id,prompt,syntax}=policyConfig.questions.readings.find(v=>v.id===q.id)
    state=withInitialQuestion(active,state,{axis:id,prompt,syntax})
  }
  const calls=bindQuestion(p,state)
  const values=new Set(p.board?.trail[0].intents.flatMap(t=>[...t.hints.map(h=>h.phrase),t.intent.value].filter(Boolean))??[])
  // The library requires an actual syntax source. Read each catalog term
  // with the portable reader and keep its evidence attached to the query.
  const terms=[]
  for(const t of [p.fact,p.fact2])if(t){
    const id=literal(t.entity)
    let part=await read(t.entity)
    if(!perception(host,part,state.index).some(w=>w.id===id))part=await read(JSON.stringify(t.entity))
    assert(perception(host,part,state.index).some(w=>w.id===id),'Term not offered')
    terms.push(...part)
  }
  const ids=new Set(perception(host,terms,state.index).map(w=>w.id))
  const controls=[...values].map(withValue).filter(w=>!ids.has(w.id))
  controls.forEach(w=>ids.add(w.id))
  for(const t of calls)for(const id of Object.values(t.args))if(id.startsWith('literal.'))assert(ids.has(id),id)
  const editor=begin(host,parse,state,terms,controls)
  const tx=active.decorate(bindEditor(host,lib,state,editor),state)
  for(const cmd of calls)await tx.step(cmd)
  const result=tx.finish()
  const proof=verify(p,state,{...result,observations:tx.published})
  return {proof,calls:digest(calls),observations:digest(tx.published),reply:result.response}
}
const rows=[],errors={}
let inherited=0
try{
 for(let i=first;i<lines.length;i+=stride){
   const p=JSON.parse(lines[i])
   const prev=previous?.[rows.length]
   if(prev)assert.equal(prev.id,p.id)
   if(prev?.verified){rows.push(prev);inherited++;continue}
   const row={i,id:p.id,key:p.key,verified:false}
   try{Object.assign(row,await run(p));row.verified=true}
   catch(e){
     const label=e.message.split('\n')[0]
     errors[label]=(errors[label]??0)+1
     if(errors[label]<=2)console.log(p.id,e.stack.slice(0,390))
     row.error=e.message.slice(0,290)
   }
   rows.push(row)
   if(rows.length%200===0)console.log(first,rows.length,errors)
 }
}finally{await runtime.lib.close();await close()}
const raw=rows.map(row=>JSON.stringify(row)+'\n').join('')
const summary={first,stride,source:pin.sha256,reader:readerId,raw:digest(raw),count:rows.length,inherited,errors,verified:rows.filter(x=>x.verified).length}
writeFileSync(join(dest,a+'.jsonl.gz'),gzipSync(raw),{flag:'wx'})
writeFileSync(join(dest,a+'.json'),JSON.stringify(summary)+'\n',{flag:'wx'})
console.log(summary)
