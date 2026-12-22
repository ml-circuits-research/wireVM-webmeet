// Offline training labels only. Run inside a pworker task. No predictions or hand-written language logic.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync,linkSync} from 'node:fs'
import {join} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {isDeepStrictEqual} from 'node:util'
import {setTimeout as pause} from 'node:timers/promises'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {policy} from '../arms.mjs'
import {readReply,readerHash,closeReader} from '../exchanges/reader.mjs'
import {digest,file,load} from '../backward31/core.mjs'
import {answer} from '../author38/result.mjs'
const hash=x=>createHash('sha256').update(x).digest('hex')
const campaign='pairsauthor39'
const path='subscription/'+campaign+'/'
const [allocation]=load(path+'allocation.json')
const dir='/dev/shm/pairs39-'+allocation.inputs.slice(0,12)
const proof=JSON.parse(readFileSync(join(dir,'witness.json')))
const packets=load(path+'inputs.jsonl')
assert.equal(digest(packets),allocation.inputs)
packets.sort((a,b)=>a.i%4-b.i%4||a.i-b.i)
const [lane,count]=process.argv.slice(2).map(Number)
assert(lane>=0&&lane<count&&Number.isInteger(count))
const part=process.argv.includes('--tail')?'shards':process.argv.includes('--balance')?'balance':''
const correction=process.argv.includes('--revisions')?new Map(JSON.parse(readFileSync(
  new URL('../../../tests/lineage/simulation/pairs39/revision-audit.json',import.meta.url),'utf8'))
  .changes.map(row=>[row.id,row])):null
if(correction)assert(!part&&count===1)
const shards=part?JSON.parse(readFileSync(
  new URL('../../../tests/lineage/simulation/pairs39/'+part+'.json',import.meta.url),'utf8')):null
if(shards)assert.equal(count,shards.length)
const owns=p=>correction?p.ids.some(id=>correction.has(id)):
  shards?shards[lane].includes(p.i):(Math.floor(p.i/4)+p.i%4)%count===lane
const outputFor=i=>join(dir,(correction?'corrected-':'packet-')+i+'.jsonl.gz',...(shards?['receipt.gz']:[]))
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const cfg=active.lib.config
async function replay(w,record,packet,items,key,sha){
  const receipt={campaign,index:packet.i,key}
  const item=items[key]
  const log={id:w.id,parent:w.parent,split:'train',writer:'opus',writerModel:record.model,receipt,
    source:sha,reader:readerHash,menu:cfg.dataset,group:w.form,targets:[],stage:'author',status:'failed'}
  try{
    if(typeof item?.say!=='string'||!item.say.trim())throw Error(item?.error??record.error??'no writer message')
    if(item.prior?.length)throw Error('Unexpected history in independent request')
    const say=item.say.trim()
    log.say=say
    log.stage='reading'
    const syntax=await readReply(say)
    log.syntax=syntax
    log.stage='transaction'
    const state={...start(w.scene),focus:w.focus}
    const tx=request(active,state,sentences(syntax))
    for(const call of w.calls){
      log.stage='pointer'
      log.targets.push(wireTarget(cfg,tx.enc,call))
      log.stage='step'
      await tx.step(call)
    }
    log.targets.push(wireTarget(cfg,tx.enc,null))
    log.stage='finish'
    const result={...tx.finish(),observations:tx.observations,calls:w.calls}
    const {scene,focus,pending}=result.session
    if(!isDeepStrictEqual(w.after,scene)||w.afterFocus!==focus||!isDeepStrictEqual(pending,w.pending))
      throw Error('End state differs from typed witness')
    if(result.response!==w.reply)throw Error('Reply differs from typed witness')
    Object.assign(log,{focus:w.focus,pending:null,history:[],scene:w.scene,calls:w.calls,after:scene,afterFocus:focus,
      afterPending:pending,reply:result.response})
    log.stage='reply'
    const remembered=await active.remember(result)
    if(remembered.presentation.text!==log.reply||!remembered.replySyntax)throw Error('Missing or different committed response')
    log.replySyntax=remembered.replySyntax
    log.status='accepted'
    log.stage='complete'
  }catch(e){
    if(log.stage==='reply')log.status='action-only'
    log.error=String(e.message)
  }
  return log
}
let done=0
let idle=0
try{
  for(;;){
    const remaining=packets.filter(p=>owns(p)&&!existsSync(outputFor(p.i)))
    const next=remaining.find(p=>existsSync(file(path+'part-'+p.i+'.jsonl')))
    if(!next){
      if(!remaining.length||idle>=3)break
      idle++
      await pause(3000)
      continue
    }
    idle=0
    const {i}=next
    const response=readFileSync(file(path+'part-'+i+'.jsonl'))
    if(response.at(-1)!==10)break
    const sha=hash(response)
    const record=JSON.parse(response)
    assert.equal(record.request,digest(next.body))
    assert.deepEqual(record.ids,next.ids)
    const {items}=answer(record,next.ids)
    const raw=readFileSync(join(dir,'witness-'+i+'.jsonl.gz'))
    assert.equal(hash(raw),proof[i])
    const worlds=gunzipSync(raw).toString().trimEnd().split('\n').map(JSON.parse)
    assert.deepEqual(worlds.map(w=>w.id),next.ids)
    const logs=[]
    for(const [k,w] of worlds.entries()){
      if(correction){
        const proof=correction.get(w.id)
        if(!proof)continue
        assert.equal(digest(w),proof.original)
        w.calls=proof.calls
        assert.equal(digest(w),proof.replayed)
        logs.push({...await replay(w,record,next,items,k,sha),correction:proof.replayed,original:proof.original})
      }else logs.push(await replay(w,record,next,items,k,sha))
    }
    const packed=gzipSync(logs.map(t=>JSON.stringify(t)).join('\n')+'\n',{level:5})
    const output=outputFor(i)
    const temp=output+'.'+process.pid
    writeFileSync(temp,packed,{flag:'wx'})
    linkSync(temp,output)
    console.log(i,logs.length,logs.filter(t=>t.status==='accepted').length,logs.filter(t=>t.status==='action-only').length,
                logs.find(t=>t.error)?.error?.slice(0,160))
    done++
  }
  console.log({lane,done})
}finally{
  await closeReader()
  await runtime.lib.close()
}
