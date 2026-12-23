// Re-execute frozen training programs with the writer's readings. This is
// teacher supervision, never a policy benchmark. All receipts are immutable.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {file,load,digest,mk} from '../backward31/core.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {policy} from '../arms.mjs'
import {recoverAnswer} from '../author38/recover.mjs'
import {aligned,readReply,readerId,close} from '../contrasts74/reader.mjs'
import {checksum} from '../pairs96/verify.mjs'
import {audit} from './transaction.mjs'
import {campaign} from './assign.mjs'

const [start=0,stride=1,stop=100,folder='replay']=process.argv.slice(2)
assert([+start,+stride,+stop].every(Number.isInteger)&&+start>=0&&+start<+stop&&+stride>=1&&+stop<=100)
assert(/^[a-z0-9-]+$/.test(folder))
const root='../clauses99/',dir='subscription/'+campaign+'/'
const [lock]=load(root+'allocation.json'),[registry]=load(dir+'allocation.json')
const entries=load(root+'assignments.jsonl'),order=load(root+'order.jsonl'),inputs=load(dir+'inputs.jsonl')
const body=gunzipSync(readFileSync(file(root+'plans.jsonl.gz'))).toString()
assert.equal(digest(body),lock.sha256)
assert.equal(registry.plans,lock.sha256)
assert.equal(registry.index,digest(entries))
assert.equal(registry.order,digest(order))
assert.equal(registry.inputs,digest(inputs))
assert.equal(registry.script,checksum(readFileSync(new URL('./assign.mjs',import.meta.url))))
assert.equal(lock.count,10000)
assert.equal(order.length,100)
assert.equal(inputs.length,order.length)
const plans=body.trimEnd().split('\n').map(JSON.parse)
assert.equal(plans.length,entries.length)
assert.equal(plans.length,lock.count)
const sources=['tools/simulation/clauses99/replay','tools/simulation/clauses99/transaction',
  'tools/simulation/clauses99/assign','tools/simulation/author38/recover','tools/simulation/author38/result',
  'tools/simulation/contrasts74/reader','tools/simulation/contrasts74/equivalent','tools/simulation/live55/world',
  'tools/simulation/pairs96/mentions','tools/simulation/arms','models/common/release','models/common/exchanges',
  'models/common/training/translate',...['common/inference','common/policy-contract','common/vm',
    'common/state','common/wires','common/tool-contract','diagram/scene','diagram/draw','diagram/lookup',
    'diagram/lookup-book','diagram/reference-book','diagram/parameters/target','misc/acknowledgement','misc/reply']
    .map(name=>'wireVMTools/'+name)]
const tools=Object.fromEntries(sources.map(s=>[s+'.mjs',checksum(readFileSync(new URL('../../../'+s+'.mjs',import.meta.url)))]))
function authored(part){
  const input=inputs[part],{request}=order[part]
  assert.equal(request,digest(input))
  assert.deepEqual(order[part],{campaign,part,request})
  const rows=plans.slice(100*part,100*(part+1))
  assert.deepEqual(input.ids,rows.map(r=>r.id))
  assert.deepEqual(entries.slice(100*part,100*(part+1)),rows.map(({id,key,family})=>({id,key,family,campaign,part})))
  const [claim]=load(dir+'sent-'+part+'.json')
  assert.deepEqual(claim,{campaign,group:part,i:part,packet:request,index:registry.index})
  const records=load(dir+'part-'+part+'.jsonl')
  assert.equal(records.length,1)
  const receipt=records[0]
  assert.equal(receipt.provider,'claude-code')
  assert.equal(receipt.args[receipt.args.indexOf('--model')+1],'opus')
  assert.equal(receipt.request,digest(input.body))
  assert.deepEqual(receipt.ids,input.ids)
  const ok=receipt.code===0&&receipt.num_turns===1&&receipt.model?.includes('opus')
  const {items,format,edits}=ok?recoverAnswer(receipt,input.ids):{items:[],format:'invalid'}
  assert(items.length===0||items.length===rows.length)
  return {rows,items,header:{sourceHash:digest(receipt),writer:receipt.model??campaign,
    request,part,plans:lock.sha256,reader:readerId,tools,campaign,format,edits}}
}
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true})
const active=exchangeProjection(await policy(runtime,'frozen',[...policyConfig.bank]),'input4',readReply)
mk(root+folder)
try{
  for(let i=+start;i<+stop;i+=+stride){
    if(!existsSync(file(dir+'part-'+i+'.jsonl')))continue
    const {rows,items,header}=authored(i)
    const path=file(root+folder+'/part-'+i)
    if(existsSync(path+'.json')){
      const saved=JSON.parse(readFileSync(path+'.json'))
      assert.equal(saved.sourceHash,header.sourceHash)
      assert.deepEqual(saved.tools,header.tools)
      assert.equal(saved.compressed,checksum(readFileSync(path+'.jsonl.gz')))
      continue
    }
    const results=[]
    for(const [j,plan] of rows.entries()){
      const record=await audit(active,aligned,plan,items[j]?.say)
      results.push(record)
    }
    const text=results.map(r=>JSON.stringify(r)).join('\n')+'\n'
    const bytes=gzipSync(text)
    const counts=Object.fromEntries(['whole','pieces','boundaries'].map(k=>[k,results.filter(r=>r.verified[k]).length]))
    const errors={}
    for(const r of results){
      const k=r.error??r.whole.error??r.parts.find(t=>t.error)?.error
      if(k)errors[k]=(errors[k]??0)+1
    }
    const report={...header,raw:digest(text),compressed:checksum(bytes),records:results.length,counts,errors}
    if(existsSync(path+'.jsonl.gz'))assert.equal(checksum(readFileSync(path+'.jsonl.gz')),report.compressed)
    else writeFileSync(path+'.jsonl.gz',bytes,{flag:'wx'})
    writeFileSync(path+'.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'})
    console.log(i,counts,errors)
  }
}finally{await runtime.lib.close();await close()}
