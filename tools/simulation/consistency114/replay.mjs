// Training diagnostics. A real rVSS reading, fixed author label and a forced
// transaction for each independent request. No wireVSS policy is loaded.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {digest} from '../backward31/core.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {aligned,readReply,readerId,close} from '../contrasts74/reader.mjs'
import {audit} from '../rectangle108/transaction.mjs'
import {fold} from '../rectangle108/design.mjs'
import {align,capture,coordinates} from './alignment.mjs'

const root=resolve(import.meta.dirname,'../../..')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const checksum=path=>sha(readFileSync(path))
const read=path=>JSON.parse(readFileSync(path))
const verified=(path,token)=>{
  const bytes=readFileSync(path)
  assert.equal(sha(bytes),token,path)
  return bytes
}
const save=(path,bytes)=>{
  if(existsSync(path))assert.deepEqual(readFileSync(path),bytes)
  else writeFileSync(path,bytes,{flag:'wx'})
}

async function replay(active,row,expected){
  const before=trainingSession(row.scene,row.focus)
  const tx=request(active,before,sentences(row.syntax,row.sourceOrder))
  verifyWorld(before,tx)
  assert.deepEqual(tx.enc.context,row.context)
  assert.equal(row.expectedStart,digest([tx.enc.features,tx.enc.handles]))
  const steps=[]
  const result=await tx.predict({begin:()=>enc=>{
    const call=row.calls[steps.length]??null
    steps.push(capture(active.lib.config,enc,call))
    return call
  }})
  assert(!result.error&&!result.interrupted&&!result.partial&&!result.session.pending)
  assert.equal(result.decisions,row.calls.length+1)
  assert.deepEqual(steps.map(d=>d.target),row.targets)
  assert.deepEqual(result.calls,row.calls)
  assert(result.receipts.every(r=>!r.issue&&!r.resolution))
  assert.equal(result.session.focus,expected.focus)
  assert.equal(digest(result.session.scene),expected.effect)
  return {tx,steps,order:row.sourceOrder,receipts:result.receipts}
}

async function pair(active,item){
  const {meta,body,plan,full}=item
  assert.equal(meta.purpose,'pair')
  assert.equal(fold(meta.parent),'train')
  assert.equal(full.split,'train')
  assert.equal(plan.fold,'train')
  assert.equal(plan.family,meta.parent)
  assert.equal(plan.key,meta.program)
  assert.equal(full.id,meta.id)
  assert(full.say.endsWith(' '+body)&&!body.includes('|||'))
  const record=await audit(active,aligned,plan,body)
  const output={meta}
  if(!record.verified.whole){
    return {...output,status:'body-'+record.phase,error:record.error}
  }
  const short=record.whole
  const bare={...full,...short.result,id:meta.id+'-bare',context:short.context,targets:short.targets}
  assert.deepEqual(bare.scene,full.scene)
  assert.equal(bare.focus,full.focus)
  assert.deepEqual(bare.context,full.context)
  assert.equal(bare.say,body)
  assert.equal(bare.afterDigest,full.afterDigest)
  assert.deepEqual(bare.calls.map(c=>c.type),full.calls.map(c=>c.type))
  if(bare.reply!==full.reply||bare.replySyntax!==full.replySyntax)
    return {...output,status:'different-reply'}
  const span=coordinates(full.sourceOrder,bare.sourceOrder)
  if(!span)return {...output,status:'different-source-coordinates'}
  const fixed=plan.trail[0]
  const original=await replay(active,full,fixed)
  const alternative=await replay(active,bare,fixed)
  assert.deepEqual(alternative.receipts,short.receipts)
  const matching=align(active.lib.config,original,alternative,span)
  if(matching.error)return {...output,status:matching.error,step:matching.step,slot:matching.slot}
  assert.deepEqual(bare.calls,full.calls)
  return {...output,status:'paired',bare,span,decisions:matching.decisions,
    fullReceipt:digest(original.receipts),bareReceipt:digest(alternative.receipts)}
}

const [tag,from='0',stride='1',until='120']=process.argv.slice(2)
assert(/^[a-zA-Z0-9]+$/.test(tag??'')&&[+from,+stride,+until].every(Number.isInteger))
assert(+from>=0&&+from<+until&&+until<=120&&+stride>0)
const home=join(root,'runs/consistency114',tag)
const inputPath=join(home,'input.json')
const info=read(inputPath)
assert(info.trainingOnly&&!info.policyInference&&info.stage==='consistency114')
assert.equal(info.control,'217927c4f22ba67781259da372d7c3aa8d3da9a558811240bd052d5d6e1afc08')
assert.equal(checksum(join(root,'tests/lineage/simulation/repair112/schedule.json')),info.control)
assert.equal(info.exclusions,checksum(join(home,'../exclusions.json')))
assert.equal(info.method,checksum(join(import.meta.dirname,'prepare.py')))
assert.deepEqual(info.reader,readerId)
const origin=JSON.parse(verified(join(root,'tests/lineage/simulation/rectangle108/collection.json'),info.collection))
const files=[...Object.keys(origin.tools),'tools/simulation/consistency114/alignment.mjs',
  'tools/simulation/consistency114/replay.mjs','wireVMTools/common/policy-contract.mjs']
const pins=()=>Object.fromEntries(files.map(k=>[k,checksum(join(root,k))]))
const methods=pins()
const output=join(home,'replay')
mkdirSync(output,{recursive:true})
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
try{
  Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
  Object.assign(runtime,{inputCondition:'input4',readReply})
  const active=await policy(runtime,'frozen')
  const menu=active.lib.config.dataset
  assert.equal(menu,read(join(root,'runs/mass38/rectangle108-0/input4.json')).menu.dataset)
  const header={input:checksum(inputPath),reader:readerId,menu,methods,trainingOnly:true,policyInference:false,forced:true}
  for(let i=+from;i<+until;i+=+stride){
    const spec=info.packets[i]
    assert.equal(spec.part,i)
    const path=join(output,'part-'+i)
    const raw=gunzipSync(verified(join(home,spec.file),spec.sha256)).toString('utf8').trimEnd()
    const rows=raw?raw.split('\n').map(JSON.parse):[]
    assert.equal(rows.length,spec.pairs)
    const common={...header,part:i,rows:rows.length,source:spec.sha256}
    if(existsSync(path+'.json')){
      const saved=read(path+'.json')
      for(const [k,v] of Object.entries(common))assert.deepEqual(saved[k],v,k)
      assert.equal(sha(gunzipSync(verified(path+'.jsonl.gz',saved.compressed))),saved.raw)
      continue
    }
    const results=[],counts={}
    for(const row of rows){
      assert.equal(row.meta.packet,i)
      const rec=await pair(active,row)
      results.push(JSON.stringify(rec)+'\n')
      counts[rec.status]=(counts[rec.status]??0)+1
    }
    assert.deepEqual(pins(),methods)
    const text=results.join(''),bytes=gzipSync(text)
    const receipt={...common,counts,compressed:sha(bytes),raw:sha(text)}
    save(path+'.jsonl.gz',bytes)
    save(path+'.json',Buffer.from(JSON.stringify(receipt,null,2)+'\n'))
    console.log(i,rows.length,counts)
  }
}finally{
  await runtime.lib.close()
  await close()
}
